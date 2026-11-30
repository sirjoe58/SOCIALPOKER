// Server Texas Hold'em tra amici — tavoli privati su invito
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { Table } = require('./engine');

const PORT = process.env.PORT || 3000;
const TURN_SECONDS = +process.env.TEST_TURN_S || 30;   // solo i collaudi lo accorciano
const FAST = !!process.env.FAST_TEST;          // solo per i collaudi automatici
const MAX_SEATS = 9;
// livelli dei bui (small blind; il big è il doppio): 10/20, 15/30, 25/50, 50/100, 75/150, 100/200…
const SB_LEVELS = [5, 10, 15, 25, 50, 75, 100, 150, 200, 300, 400, 500, 750, 1000, 1500, 2000, 3000, 4000, 5000, 7500, 10000];
const MINUTE_MS = +process.env.TEST_MINUTE_MS || 60000;   // solo i collaudi accorciano il minuto
const AVATARS = 120;
const IDLE_HANDS = 3;              // chi resta fermo (senza sit-out) per più di 3 mani va fuori dal tavolo
// funzioni che l'organizzatore può affidare per un po' a un altro giocatore
const PERMS = { start: 'Inizia la partita', newGame: 'Nuova partita', kick: 'Allontana giocatori', closeTable: 'Chiudi il tavolo', resetRanking: 'Azzera la classifica generale', look: 'Aspetto del tavolo per tutti' };
const store = require('./store');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' }, maxHttpBufferSize: 3e6 });   // foto per il tavolo fino a ~2 MB

// ---------- classifica persistente ----------
let stats = {};                    // chiave: nome in minuscolo
let customAvatars = {};            // foto caricate: id -> data URL JPEG/PNG
let statsReady = store.load().then(d => {
  stats = Object.assign((d && d.stats) || {}, stats);
  customAvatars = Object.assign((d && d.avatars) || {}, customAvatars);
});
let statsDirty = false, avatarsDirty = false;
setInterval(() => {
  if (!statsDirty && !avatarsDirty) return;
  const av = avatarsDirty;
  statsDirty = false; avatarsDirty = false;
  store.save(stats, customAvatars, av).then(ok => { if (!ok) { statsDirty = true; if (av) avatarsDirty = true; } });
}, 8000);
const MAX_CUSTOM = 150, MAX_AV_BYTES = 60000;
function addCustomAvatar(dataUrl) {
  if (typeof dataUrl !== 'string' || dataUrl.length > MAX_AV_BYTES) return null;
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) return null;
  const id = crypto.createHash('sha1').update(dataUrl).digest('hex').slice(0, 12);
  if (!customAvatars[id]) {
    customAvatars[id] = dataUrl;
    const keys = Object.keys(customAvatars);
    if (keys.length > MAX_CUSTOM) {            // tiene solo le foto ancora usate da qualcuno, poi le più recenti
      const used = new Set(Object.values(stats).map(s => String(s.avatar)));
      for (const k of keys) if (Object.keys(customAvatars).length > MAX_CUSTOM && !used.has('c' + k) && k !== id) delete customAvatars[k];
    }
    avatarsDirty = true;
  }
  return 'c' + id;
}
function leaderboard() {
  return Object.values(stats).filter(s => s.mani > 0)
    .sort((a, b) => b.saldo - a.saldo || b.vinte - a.vinte)
    .map(s => ({ name: s.name, avatar: s.avatar || 1, mani: s.mani, vinte: s.vinte, saldo: s.saldo, serate: s.serate || 0 }));
}
function knownPlayers() {
  return Object.values(stats).sort((a, b) => (b.ultimo || 0) - (a.ultimo || 0)).slice(0, 60)
    .map(s => ({ name: s.name, avatar: s.avatar || 1 }));
}
function touchPlayer(name, avatar) {
  const k = name.toLowerCase();
  const s = stats[k] || (stats[k] = { name, mani: 0, vinte: 0, saldo: 0, serate: 0 });
  s.name = name; s.avatar = avatar;
  if (!s.ultimo || Date.now() - s.ultimo > 6 * 3600e3) s.serate = (s.serate || 0) + 1;   // una nuova serata
  s.ultimo = Date.now();
  statsDirty = true;
}
const cleanAvatar = a => (typeof a === 'string' && /^c[0-9a-f]{12}$/.test(a) && customAvatars[a.slice(1)]) ? a : clampInt(a, 1, AVATARS, 1);

// server di appoggio per la videochat (STUN gratuiti; TURN opzionale: variabili TURN_URL, TURN_USER, TURN_PASS su Render)
app.get('/ice', (req, res) => {
  res.set('Access-Control-Allow-Origin', '*'); res.set('Cache-Control', 'no-store');
  const list = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
  if (process.env.TURN_URL) {
    list.push({ urls: process.env.TURN_URL.split(',').map(x => x.trim()).filter(Boolean), username: process.env.TURN_USER || '', credential: process.env.TURN_PASS || '' });
  } else {
    // servizio pubblico gratuito (può essere lento o non sempre disponibile): meglio un proprio TURN, vedi il manuale
    list.push({ urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' });
  }
  res.json({ iceServers: list, turn: !!process.env.TURN_URL });
});
app.use(express.static(path.join(__dirname, '..', 'client')));
app.get('/health', (_, res) => res.send('ok'));
app.get('/api/classifica', async (_, res) => { await statsReady; res.json(leaderboard()); });
app.get('/api/giocatori', async (_, res) => { await statsReady; res.json(knownPlayers()); });
// immagini scelte dall'organizzatore per il panno o lo sfondo di un tavolo (solo in memoria, finché servono)
const themeImgs = new Map();
function addThemeImg(dataUrl) {
  if (typeof dataUrl !== 'string' || dataUrl.length > 2.8e6) return null;
  const m = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return null;
  const id = crypto.createHash('sha1').update(dataUrl).digest('hex').slice(0, 16);
  themeImgs.delete(id); themeImgs.set(id, { mime: m[1], buf: Buffer.from(m[2], 'base64') });
  while (themeImgs.size > 40) themeImgs.delete(themeImgs.keys().next().value);
  return '/sfondo/' + id;
}
app.get('/sfondo/:id', (req, res) => {
  const d = themeImgs.get(String(req.params.id));
  if (!d) return res.status(404).end();
  res.set('Content-Type', d.mime).set('Cache-Control', 'public, max-age=86400').set('Access-Control-Allow-Origin', '*');
  res.send(d.buf);
});
app.get('/avatar/:id', (req, res) => {
  const d = customAvatars[String(req.params.id).replace(/\.\w+$/, '')];
  if (!d) return res.status(404).end();
  const [, mime, b64] = d.match(/^data:([^;]+);base64,(.*)$/);
  res.set('Content-Type', mime).set('Cache-Control', 'public, max-age=31536000, immutable').set('Access-Control-Allow-Origin', '*');
  res.send(Buffer.from(b64, 'base64'));
});

// ---------- oggetti da lanciare ----------
const THROW_ITEMS = new Set(['bomba', 'mitra', 'dinamite', 'pomodoro', 'uovo', 'torta', 'banana', 'cacca', 'scarpa', 'pugno', 'pizza', 'birra', 'rosa', 'bacio', 'spaghetti', 'gelato', 'anguria', 'martello', 'padella', 'ciabatta', 'neve', 'cuore', 'caffe', 'razzo', 'ragno', 'sveglia', 'fazzoletti', 'ferro', 'ghiaccio', 'fuochi', 'bastone', 'mattone', 'secchio', 'ferrocavallo', 'crostata', 'pesce', 'spazzatura', 'maialino', 'gallina']);

// ---------- tavoli ----------
const rooms = new Map();
function newCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c;
  do { c = Array.from({ length: 6 }, () => A[crypto.randomInt(A.length)]).join(''); } while (rooms.has(c));
  return c;
}
const clampInt = (v, lo, hi, d) => { v = Math.floor(Number(v)); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
const cleanName = n => String(n || '').replace(/[<>]/g, '').trim().slice(0, 16) || 'Giocatore';

function createRoom(hostToken, settings) {
  const code = newCode();
  const bb = clampInt(settings.bb, 2, 100000, 20);
  const fast = settings.mode === 'fast';
  // timer dei bui: da 5 a 15 minuti (0 = bui fissi)
  let minutes = clampInt(settings.levelMinutes, 0, 15, 15); if (minutes > 0 && minutes < 5) minutes = 5;
  // registrazione tardiva fino ai bui scelti (0 = sempre, -1 = nessuna dopo l'inizio)
  let closeBB = settings.closeBB === undefined ? 100 : ([-1, 0, 50, 100, 200].includes(+settings.closeBB) ? +settings.closeBB : 100);
  // rientro di chi finisce le fiches (con metà delle fiches iniziali) fino ai bui scelti: 25/50 o 50/100 (0 = nessun rientro)
  let rebuyBB = settings.rebuyBB !== undefined ? +settings.rebuyBB : (settings.rebuy === false ? 0 : 100);
  if (![0, 50, 100].includes(rebuyBB)) rebuyBB = 100;
  let rebuy = rebuyBB > 0;
  let maxSeats = clampInt(settings.maxSeats, 2, MAX_SEATS, MAX_SEATS);
  // livelli: normali (10/20, 15/30, 25/50, 50/100…) oppure, al tavolo veloce, bui che raddoppiano
  let levels = SB_LEVELS;
  let lateMinutes = 0;
  if (fast) {
    minutes = 5; closeBB = -1; rebuy = false; rebuyBB = 0; maxSeats = Math.min(maxSeats, 6);
    const sb0 = Math.max(1, Math.floor(bb / 2)); levels = Array.from({ length: 16 }, (_, k) => sb0 * 2 ** k);
    // registrazione tardiva a scelta anche al tavolo veloce: per i primi N livelli (5 minuti ciascuno), 0 = nessuna
    const n = clampInt(settings.closeLevels, 0, 4, 0);
    if (n > 0) { closeBB = sb0 * 2 * 2 ** (n - 1); lateMinutes = n * minutes; }
  }
  let base = levels.indexOf(Math.floor(bb / 2)); if (base < 0) base = 0;
  const room = {
    code, hostToken, deputy: null, started: false, chat: [], timers: {}, deadline: 0, recordedHand: 0,
    blinds: { minutes, closeBB, base, startedAt: 0, applied: base, levels, rebuy, rebuyBB, fast, lateMinutes },
    players: new Map(),                    // token -> { seat, name, sockets:Set }
    table: new Table({
      maxSeats,
      bb, sb: Math.max(1, Math.floor(bb / 2)),
      startStack: clampInt(settings.stack, bb * 10, 10000000, 1000),
    }),
    lastSeen: Date.now(),
  };
  rooms.set(code, room);
  return room;
}

// ---------- livelli dei bui e iscrizioni ----------
function levelIdx(room, now = Date.now()) {
  const b = room.blinds;
  if (!b.minutes || !room.started || !b.startedAt) return b.base;
  return Math.min(b.levels.length - 1, b.base + Math.floor((now - b.startedAt) / (b.minutes * MINUTE_MS)));
}
const sbAt = (room, i) => room.blinds.levels[i];
const bbAt2 = (room, i) => room.blinds.levels[i] * 2;
function regOpen(room) {
  const b = room.blinds;
  if (!room.started || b.closeBB === 0) return true;
  if (b.closeBB < 0) return false;
  return bbAt2(room, levelIdx(room)) <= b.closeBB;
}
const rebuyOpen = room => room.blinds.rebuy && (!room.started || !room.blinds.minutes || bbAt2(room, levelIdx(room)) <= room.blinds.rebuyBB);
// chi si iscrive a partita iniziata (registrazione tardiva) riceve 500 fiches in meno di quelle iniziali
// (con 500 fiches iniziali: la metà, per non entrare a zero)
const lateStack = room => { const s = room.table.startStack; return room.started ? Math.max(s - 500, Math.floor(s / 2)) : s; };
const rebuyAmount = room => Math.max(1, Math.floor(room.table.startStack / 2));   // si rientra con metà delle fiches iniziali
function blindsInfo(room) {
  const b = room.blinds, i = levelIdx(room), last = i >= b.levels.length - 1;
  return {
    minutes: b.minutes, closeBB: b.closeBB, closeSB: b.closeBB / 2, regOpen: regOpen(room), rebuyOpen: rebuyOpen(room),
    rebuy: b.rebuy, rebuyBB: b.rebuyBB, rebuyAmount: rebuyAmount(room), lateStack: Math.max(room.table.startStack - 500, Math.floor(room.table.startStack / 2)), fast: b.fast, lateMinutes: b.lateMinutes || 0,
    pendingSb: sbAt(room, i), pendingBb: bbAt2(room, i),          // bui che partono dalla prossima mano
    nextSb: b.minutes && !last ? sbAt(room, i + 1) : 0, nextBb: b.minutes && !last ? bbAt2(room, i + 1) : 0,
    levelEndsAt: b.minutes && room.started && b.startedAt && !last ? b.startedAt + (i - b.base + 1) * b.minutes * MINUTE_MS : 0,
    pendingReset: !!room.pendingReset,
  };
}
function applyLevel(room) {
  const t = room.table, b = room.blinds, i = levelIdx(room);
  if (i === b.applied) return;
  const wasOpen = b.closeBB > 0 && bbAt2(room, b.applied) <= b.closeBB;
  const rebuyWas = b.rebuy && bbAt2(room, b.applied) <= b.rebuyBB;
  b.applied = i; t.sb = sbAt(room, i); t.bb = bbAt2(room, i);
  sysMsg(room, `I bui salgono a ${t.sb}/${t.bb}`);
  if (wasOpen && t.bb > b.closeBB) sysMsg(room, 'Registrazione tardiva chiusa: da ora non entrano nuovi giocatori.');
  if (rebuyWas && t.bb > b.rebuyBB) sysMsg(room, 'Rientri chiusi: chi finisce le fiches da ora guarda da spettatore.');
}

// fasi finali della partita: "tavolo dei finalisti" (restano in 2) e vincitore (resta 1).
// Il tavolo dei finalisti vale se la partita è iniziata con almeno 3 giocatori; il vincitore appare quando resta un solo giocatore con le fiches.
function endgameInfo(room) {
  const t = room.table;
  if (!room.started) { room.peak = 0; return { final: false, champion: null }; }
  const alive = t.seats.filter(p => p && (p.stack > 0 || (t.inProgress() && p.allIn)));
  room.peak = Math.max(room.peak || 0, alive.length);
  const final = room.peak >= 3 && alive.length === 2;
  const champ = room.peak >= 2 && alive.length === 1 && t.phase === 'waiting' ? alive[0] : null;
  return { final, champion: champ ? { name: champ.name, avatar: champ.avatar || 1, stack: champ.stack } : null };
}

function stateFor(room, token) {
  const t = room.table;
  const me = room.players.get(token);
  const mySeat = me ? me.seat : -1;
  const reveal = t.phase === 'showdown' && t.result && t.result.showdown;
  const seats = t.seats.map((p, i) => {
    if (!p) return null;
    const pl = room.players.get(p.token);
    let cards = [];
    if (p.inHand && p.hole.length) {
      const exposed = t.inProgress() && t.autoRunout && !p.folded;       // all-in: puntate finite, carte scoperte
      if (i === mySeat || (reveal && !p.folded) || p.showReq || exposed) cards = p.hole;
      else if (!p.folded) cards = ['??', '??'];
    }
    return {
      name: p.name, avatar: p.avatar || 1, stack: p.stack, bet: p.bet, folded: p.folded, allIn: p.allIn,
      exposed: !!(t.inProgress() && t.autoRunout && p.inHand && !p.folded),
      inHand: p.inHand, sittingOut: p.sittingOut, sitOut: !!(p.sitOutReq || p.sitOut), autoSitOut: !!p.autoSitOut, showed: !!p.showReq, cards,
      connected: !!(pl && pl.sockets.size), video: !!(pl && pl.video && pl.sockets.size), host: p.token === room.hostToken,
      shown: reveal && !p.folded && p.shown ? p.shown : null,
      net: p.stack - (p.invested || 0), buyins: p.buyins,
    };
  });
  return {
    code: room.code, you: mySeat, host: token === room.hostToken, started: room.started,
    myName: me ? me.name : '', perms: permsOf(room, token), theme: room.theme || null,
    deputy: room.deputy && room.players.get(room.deputy.token) ? { name: room.players.get(room.deputy.token).name, perms: [...room.deputy.perms] } : null,
    canSit: canSit(room, token),
    phase: t.phase, board: t.board, pot: t.potTotal(), currentBet: t.currentBet || 0,
    toAct: t.inProgress() ? t.toAct : -1, deadline: room.deadline, now: Date.now(),
    dealer: t.dealer, sbSeat: t.sbSeat, bbSeat: t.bbSeat, handNo: t.handNo,
    sb: t.sb, bb: t.bb, startStack: t.startStack, maxSeats: t.maxSeats,
    seats, legal: mySeat >= 0 ? t.legal(mySeat) : null,
    result: t.phase === 'showdown' ? t.result : null,
    log: t.log.slice(-14), logSeq: t.logSeq || 0,
    blinds: blindsInfo(room), ...endgameInfo(room),
    spectator: !!(me && me.seat < 0),
    spectators: [...room.players.entries()].filter(([tk, p]) => p.seat < 0 && (p.sockets.size || tk === token))
      .map(([tk, p]) => ({ name: p.name, avatar: p.avatar || 1, host: tk === room.hostToken })),
  };
}

// ---------- permessi: organizzatore e suo vice temporaneo ----------
function permsOf(room, tok) {
  if (tok === room.hostToken) return Object.keys(PERMS);
  if (room.deputy && room.deputy.token === tok && room.players.has(tok)) return [...room.deputy.perms];
  return [];
}
const can = (room, tok, perm) => !!room && permsOf(room, tok).includes(perm);

// ---------- spettatori ----------
// toglie il giocatore dal tavolo ma lo lascia nella sala: può guardare, uscire e rientrare a guardare quando vuole
function toSpectator(room, tok) {
  const pl = room.players.get(tok);
  if (!pl || pl.seat < 0) return;
  const p = room.table.seats[pl.seat];
  if (p && p.token === tok) {
    pl.avatar = p.avatar;
    pl.savedBuyins = p.buyins; pl.savedInvested = p.invested;
    room.table.removePlayer(pl.seat);
    pl.savedStack = p.stack;             // le fiches restano da parte se torna a sedersi
  }
  pl.seat = -1;
}
function canSit(room, tok) {
  const pl = room.players.get(tok);
  if (!pl || pl.seat >= 0 || !room.table.seats.some(x => !x)) return false;
  if (pl.leftHand && room.table.inProgress() && pl.leftHand === room.table.handNo) return false;   // aspetta la fine della mano
  if (pl.savedStack > 0) return true;
  if (pl.savedBuyins) return rebuyOpen(room);                            // aveva finito le fiches: rientra con metà delle fiches
  return regOpen(room);
}

function broadcast(room) {
  for (const [token, pl] of room.players) {
    const st = stateFor(room, token);
    pl.sockets.forEach(id => io.to(id).emit('state', st));
  }
}

function recordHand(room) {
  const t = room.table;
  if (t.phase !== 'showdown' || room.recordedHand === t.handNo || !t.deltas) return;
  room.recordedHand = t.handNo;
  t.deltas.forEach((d, i) => {
    if (d == null) return;
    const name = (t.lastNames && t.lastNames[i]) || null;
    if (!name) return;
    const k = name.toLowerCase();
    const s = stats[k] || (stats[k] = { name, mani: 0, vinte: 0, saldo: 0, serate: 1 });
    s.name = name; s.mani++; s.saldo += d; if (d > 0) s.vinte++;
    s.ultimo = Date.now();
    const p = t.seats[i]; if (p && p.avatar) s.avatar = p.avatar;
  });
  statsDirty = true;
  io.emit('classifica', leaderboard());          // classifica in diretta per tutti
}

function clearTimers(room) {
  Object.values(room.timers).forEach(clearTimeout);
  room.timers = {};
}

// Dopo ogni cambiamento di gioco: timer di turno, carte automatiche, mano successiva
function tick(room) {
  const t = room.table;
  clearTimers(room);
  room.deadline = 0;
  if (t.inProgress() && t.autoRunout) {
    let delay = FAST ? 20 : 1600;
    if (room.runoutHand !== t.handNo) {                 // inizio dell'all-in: carte scoperte, una pausa per guardarle
      room.runoutHand = t.handNo;
      t.addLog('All-in: si scoprono le carte');
      delay = FAST ? 20 : 2600;
    }
    room.timers.run = setTimeout(() => { t.dealNext(); tick(room); }, delay);
  } else if (t.inProgress() && t.toAct >= 0) {
    const p = t.seats[t.toAct];
    const pl = p && room.players.get(p.token);
    const secs = pl && pl.sockets.size ? TURN_SECONDS : Math.min(8, TURN_SECONDS);
    room.deadline = Date.now() + secs * 1000;
    const seat = t.toAct, hand = t.handNo;
    room.timers.turn = setTimeout(() => {
      if (t.handNo !== hand || t.toAct !== seat || !t.inProgress()) return;
      const L = t.legal(seat);
      const q = t.seats[seat];
      t.act(seat, L && L.canCheck ? 'check' : 'fold');
      if (q && !q.sitOutReq) {
        if (q.idleHand !== hand) { q.idleHand = hand; q.idleHands = (q.idleHands || 0) + 1; }
        if (q.idleHands > IDLE_HANDS && room.players.has(q.token)) {
          toSpectator(room, q.token);
          room.players.get(q.token).leftHand = hand;
          sysMsg(room, `${q.name} è rimasto fermo per più di ${IDLE_HANDS} mani senza mettersi in sit-out: esce dal tavolo e ora guarda da spettatore. Le sue fiches restano da parte: può tornare a sedersi.`);
          room.players.get(q.token).sockets.forEach(id => io.to(id).emit('notice', 'Sei rimasto fermo troppe mani: ora guardi da spettatore. Dal menu puoi tornare a sederti.'));
        } else if (q.idleHands === IDLE_HANDS) {
          (room.players.get(q.token) || { sockets: [] }).sockets.forEach(id => io.to(id).emit('notice', 'Attenzione: se resti fermo anche alla prossima mano esci dal tavolo. Se devi allontanarti metti il sit-out.'));
        }
      }
      tick(room);
    }, secs * 1000);
  } else if (t.phase === 'showdown') {
    recordHand(room);
    const wait = FAST ? +(process.env.TEST_END_MS || 60) : (t.result && t.result.showdown ? 6500 : 5000);
    room.timers.next = setTimeout(() => room.pendingReset ? resetGame(room) : startNext(room), wait);
  }
  broadcast(room);
}

function startNext(room) {
  const t = room.table;
  if (!room.started || t.inProgress()) return;
  // giocatori disconnessi da più di 2 minuti: si alzano dal tavolo
  t.seats.forEach(p => {
    if (!p) return;
    const pl = room.players.get(p.token);
    const away = pl && !pl.sockets.size && Date.now() - pl.leftAt > 120000;
    if (away && !p.sitOutReq) { p.sitOutReq = true; p.autoSitOut = true; sysMsg(room, `${p.name} è scollegato: passa in sit-out.`); }
    p.sitOut = p.stack > 0 && !!p.sitOutReq;
    p.sittingOut = p.stack === 0 || p.sitOut;
  });
  applyLevel(room);
  if (!rebuyOpen(room)) {
    t.seats.forEach((p, i) => {
      if (!p || p.stack > 0) return;
      const pl = room.players.get(p.token);
      if (pl) { pl.seat = -1; pl.avatar = p.avatar; pl.savedStack = 0; pl.savedBuyins = p.buyins; pl.savedInvested = p.invested; }
      t.seats[i] = null;
      sysMsg(room, `${p.name} ha finito le fiches: ora guarda la partita da spettatore.`);
    });
  }
  if (t.startHand()) {
    t.lastNames = t.seats.map(p => (p ? p.name : null));
    tick(room);
  } else {
    t.phase = 'waiting';
    broadcast(room);
  }
}

// Nuova partita: classifica finale in chat, fiches e bui di nuovo come all'inizio
function resetGame(room) {
  const t = room.table;
  room.pendingReset = false;
  clearTimers(room); room.deadline = 0;
  const list = t.seats.filter(Boolean).map(p => ({ name: p.name, net: p.stack - (p.invested || 0) }))
    .sort((a, b) => b.net - a.net);
  if (room.started && list.length) {
    sysMsg(room, 'Partita terminata. Classifica finale: ' +
      list.map((p, i) => `${i + 1}. ${p.name} ${p.net > 0 ? '+' : ''}${p.net}`).join(' · '));
  }
  t.seats.forEach((p, i) => {
    if (!p) return;
    if (p.leaving) { t.seats[i] = null; return; }
    Object.assign(p, { stack: t.startStack, invested: t.startStack, buyins: 1, sittingOut: false, sitOutReq: false, sitOut: false, autoSitOut: false, idleHands: 0, idleHand: 0, hole: [], bet: 0, total: 0,
      folded: true, allIn: false, acted: false, inHand: false, shown: null });
  });
  const b = room.blinds;
  b.applied = b.base; b.startedAt = 0; t.sb = sbAt(room, b.base); t.bb = bbAt2(room, b.base);
  // chi era diventato spettatore torna al tavolo per la nuova partita
  for (const [tok, pl] of room.players) {
    if (pl.seat >= 0 || !pl.sockets.size) continue;          // chi è uscito e non è collegato resta spettatore
    pl.savedStack = 0; pl.savedBuyins = 0; pl.savedInvested = 0;
    const seat = t.addPlayer({ name: pl.name, token: tok, avatar: pl.avatar || 1 });
    if (seat >= 0) pl.seat = seat;
  }
  Object.assign(t, { phase: 'waiting', board: [], result: null, dealer: -1, toAct: -1, autoRunout: false });
  room.started = false;
  sysMsg(room, 'Nuova partita pronta: fiches azzerate. L\'organizzatore può iniziare quando volete.');
  broadcast(room);
}

function sysMsg(room, text) {
  const m = { name: '', text, time: Date.now(), sys: true };
  room.chat.push(m); if (room.chat.length > 100) room.chat.shift();
  io.to(room.code).emit('chat', m);
}

io.on('connection', socket => {
  let room = null, token = null;
  statsReady.then(() => socket.emit('classifica', leaderboard()));

  function attach(r, tok) {
    room = r; token = tok;
    const pl = r.players.get(tok);
    pl.sockets.add(socket.id);
    socket.join(r.code);
    r.lastSeen = Date.now();
    socket.emit('chatHistory', r.chat.slice(-40));
  }

  socket.on('create', (msg, ack) => {
    if (typeof ack !== 'function') return;
    const tok = String(msg.token || '').slice(0, 64);
    if (!tok) return ack({ ok: false, error: 'Token mancante' });
    const r = createRoom(tok, msg.settings || {});
    const name = cleanName(msg.name);
    const avatar = cleanAvatar(msg.avatar);
    const seat = r.table.addPlayer({ name, token: tok, avatar });
    touchPlayer(name, avatar);
    r.players.set(tok, { seat, name, avatar, sockets: new Set(), leftAt: 0 });
    attach(r, tok);
    sysMsg(r, `${name} ha creato il tavolo`);
    ack({ ok: true, code: r.code });
    broadcast(r);
  });

  socket.on('join', (msg, ack) => {
    if (typeof ack !== 'function') return;
    const r = rooms.get(String(msg.code || '').toUpperCase().trim());
    if (!r) return ack({ ok: false, error: 'Tavolo non trovato. Controlla il codice.' });
    const tok = String(msg.token || '').slice(0, 64);
    if (r.banned && r.banned.has(tok)) return ack({ ok: false, error: 'L\'organizzatore ti ha allontanato da questo tavolo.' });
    let pl = r.players.get(tok);
    if (pl && r.table.seats[pl.seat] && r.table.seats[pl.seat].token === tok) {
      if (msg.avatar) r.table.seats[pl.seat].avatar = cleanAvatar(msg.avatar);
      attach(r, tok);                                    // riconnessione
      ack({ ok: true, code: r.code });
      return tick(r);
    }
    if (pl && pl.seat < 0) {                           // spettatore che si ricollega (anche dopo aver chiuso il browser)
      if (msg.avatar) pl.avatar = cleanAvatar(msg.avatar);
      attach(r, tok); ack({ ok: true, code: r.code, spectator: true }); return broadcast(r);
    }
    const name = cleanName(msg.name);
    if (r.table.seats.some(p => p && p.name.toLowerCase() === name.toLowerCase()) ||
        [...r.players.values()].some(p => p.name.toLowerCase() === name.toLowerCase()))
      return ack({ ok: false, error: 'Nome già usato a questo tavolo.' });
    const avatar = cleanAvatar(msg.avatar);
    // iscrizioni chiuse o tavolo pieno: si entra comunque a guardare
    let why = '';
    if (msg.watch) why = 'Sei entrato a guardare.';
    else if (!regOpen(r)) {
      const c = r.blinds.closeBB;
      why = c < 0 ? 'La partita è già iniziata e non è prevista la registrazione tardiva: puoi guardare da spettatore.'
        : `Le iscrizioni sono chiuse (i bui hanno superato ${c / 2}/${c}): puoi guardare da spettatore.`;
    } else if (!r.table.seats.some(x => !x)) why = 'Il tavolo è pieno: puoi guardare da spettatore.';
    if (why) {
      r.players.set(tok, { seat: -1, name, avatar, sockets: new Set(), leftAt: 0 });
      touchPlayer(name, avatar);
      attach(r, tok);
      sysMsg(r, `${name} è entrato a guardare`);
      ack({ ok: true, code: r.code, spectator: true, note: why });
      return broadcast(r);
    }
    const late = r.started, stack = lateStack(r);
    const seat = r.table.addPlayer({ name, token: tok, avatar, sittingOut: r.table.inProgress(), stack });
    if (seat < 0) return ack({ ok: false, error: 'Il tavolo è pieno.' });
    r.players.set(tok, { seat, name, avatar, sockets: new Set(), leftAt: 0 });
    touchPlayer(name, avatar);
    attach(r, tok);
    sysMsg(r, late ? `${name} si è seduto al tavolo con ${stack} fiches (registrazione tardiva)` : `${name} si è seduto al tavolo`);
    ack({ ok: true, code: r.code });
    if (r.started && !r.table.inProgress() && r.table.phase !== 'showdown') startNext(r);
    else broadcast(r);
  });

  const isHost = () => room && token === room.hostToken;
  const allowed = perm => can(room, token, perm);

  socket.on('settings', s => {
    if (!isHost() || room.started) return;
    const t = room.table;
    t.bb = clampInt(s.bb, 2, 100000, t.bb); t.sb = Math.max(1, Math.floor(t.bb / 2));
    const old = t.startStack;
    t.startStack = clampInt(s.stack, t.bb * 10, 10000000, t.startStack);
    t.seats.forEach(p => { if (p && p.stack === old) { p.stack = t.startStack; p.invested = t.startStack; } });
    broadcast(room);
  });

  socket.on('start', () => {
    if (!allowed('start') || room.started) return;
    room.started = true;
    room.blinds.startedAt = Date.now(); room.blinds.applied = room.blinds.base;
    const b = room.blinds;
    sysMsg(room, 'La partita è iniziata. Buona fortuna!' +
      (b.fast ? ` Tavolo veloce: i bui raddoppiano ogni ${b.minutes} minuti` +
        (b.closeBB > 0 ? `; registrazione tardiva per i primi ${b.lateMinutes} minuti (fino ai bui ${b.closeBB / 2}/${b.closeBB}) con ${blindsInfo(room).lateStack} fiches, niente ricariche.` : ', niente registrazione tardiva né ricariche.')
        : (b.minutes ? ` I bui salgono ogni ${b.minutes} minuti` : '') +
          (b.closeBB > 0 ? `; registrazione tardiva fino ai bui ${b.closeBB / 2}/${b.closeBB} con ${blindsInfo(room).lateStack} fiches` : '') +
          (b.rebuy ? `; chi finisce le fiches può rientrare con ${rebuyAmount(room)} fiches (metà) fino ai bui ${b.rebuyBB / 2}/${b.rebuyBB}.` : '; niente rientri: chi finisce le fiches guarda da spettatore.')));
    startNext(room);
  });

  socket.on('action', a => {
    if (!room) return;
    const pl = room.players.get(token);
    if (!pl) return;
    const p = room.table.seats[pl.seat];
    if (room.table.act(pl.seat, String(a && a.type), a && a.amount)) { if (p) p.idleHands = 0; tick(room); }
  });

  socket.on('rebuy', () => {
    if (!room) return;
    const pl = room.players.get(token);
    if (!rebuyOpen(room)) return socket.emit('notice', room.blinds.rebuy ? `I rientri sono chiusi: i bui hanno superato ${room.blinds.rebuyBB / 2}/${room.blinds.rebuyBB}.` : 'A questo tavolo i rientri non sono ammessi.');
    if (pl && room.table.rebuy(pl.seat, rebuyAmount(room))) {
      sysMsg(room, `${pl.name} rientra con ${rebuyAmount(room)} fiches (metà di quelle iniziali)`);
      if (room.started && room.table.phase === 'waiting') startNext(room); else broadcast(room);
    }
  });

  // azzera la classifica generale (solo l'organizzatore di un tavolo); prima ne salva una copia
  socket.on('resetRanking', (_, ack) => {
    if (typeof ack !== 'function') ack = () => {};
    if (!allowed('resetRanking')) return ack({ ok: false, error: 'Solo l\'organizzatore del tavolo (o chi ha il suo permesso) può azzerare la classifica.' });
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
    const backup = JSON.stringify({ salvata: new Date().toISOString(), classifica: stats }, null, 1);
    Object.values(stats).forEach(p => { p.mani = 0; p.vinte = 0; p.saldo = 0; p.serate = 0; });   // nomi e avatar restano
    store.save(stats, customAvatars, false, { [`classifica-copia-${stamp}.json`]: backup });
    statsDirty = false;
    io.emit('classifica', leaderboard());
    const who = (room.players.get(token) || {}).name || 'L\'organizzatore';
    sysMsg(room, `${who} ha azzerato la classifica generale (una copia è stata salvata).`);
    ack({ ok: true });
  });

  // a fine mano chi ha giocato può mostrare le proprie carte (bluff o no)
  socket.on('show', () => {
    if (!room) return;
    const pl = room.players.get(token), t = room.table;
    const p = pl && t.seats[pl.seat];
    if (!p || t.phase !== 'showdown' || !p.hole || p.hole.length !== 2 || p.showReq) return;
    p.showReq = true;
    t.addLog(`${p.name} mostra ${p.hole.join(' ')}`);
    // un po' di tempo in più perché tutti vedano
    if (room.timers.next) {
      clearTimeout(room.timers.next);
      room.timers.next = setTimeout(() => room.pendingReset ? resetGame(room) : startNext(room), FAST ? +(process.env.TEST_END_MS || 60) : 3500);
    }
    broadcast(room);
  });

  // l'organizzatore può allontanare un giocatore o uno spettatore: non potrà rientrare a questo tavolo
  socket.on('kick', (name, ack) => {
    if (typeof ack !== 'function') ack = () => {};
    if (!allowed('kick')) return ack({ ok: false, error: 'Solo l\'organizzatore (o chi ha il suo permesso) può allontanare un giocatore.' });
    const r = room;
    const entry = [...r.players.entries()].find(([tok, p]) => p.name.toLowerCase() === String(name || '').toLowerCase());
    if (!entry) return ack({ ok: false, error: 'Giocatore non trovato.' });
    const [tok, pl] = entry;
    if (tok === token) return ack({ ok: false, error: 'Non puoi allontanare te stesso.' });
    if (tok === r.hostToken) return ack({ ok: false, error: 'Non puoi allontanare l\'organizzatore.' });
    if (pl.seat >= 0) r.table.removePlayer(pl.seat);
    r.players.delete(tok);
    if (r.deputy && r.deputy.token === tok) r.deputy = null;
    (r.banned || (r.banned = new Set())).add(tok);
    pl.sockets.forEach(id => { io.to(id).emit('kicked', { by: (r.players.get(token) || {}).name || 'L\'organizzatore' }); io.sockets.sockets.get(id)?.leave(r.code); });
    const byName = (r.players.get(token) || {}).name;
    sysMsg(r, `${pl.name} è stato allontanato dal tavolo ${isHost() ? 'dall\'organizzatore' : 'da ' + byName}.`);
    ack({ ok: true });
    tick(r);
  });

  socket.on('newGame', () => {
    if (!allowed('newGame')) return;
    if (room.table.inProgress()) {
      room.pendingReset = true;
      sysMsg(room, `${isHost() ? 'L\'organizzatore' : room.players.get(token).name} ha chiesto una nuova partita: si riparte alla fine di questa mano.`);
      return broadcast(room);
    }
    resetGame(room);
  });

  socket.on('closeTable', () => {
    if (!allowed('closeTable')) return;
    const r = room;
    clearTimers(r);
    io.to(r.code).emit('closed', { by: (r.players.get(token) || {}).name || 'L\'organizzatore' });
    io.in(r.code).socketsLeave(r.code);
    rooms.delete(r.code);
    room = null;
  });

  socket.on('sitout', v => {
    if (!room) return;
    const pl = room.players.get(token);
    const p = pl && room.table.seats[pl.seat];
    if (!p) return;
    p.sitOutReq = !!v; p.autoSitOut = false; p.idleHands = 0;
    if (!v) { p.sitOut = false; if (!room.table.inProgress()) p.sittingOut = p.stack === 0; }
    sysMsg(room, v ? `${p.name} è in sit-out: non riceve carte ma paga i bui.` : `${p.name} torna a giocare.`);
    broadcast(room);
    if (!v && room.started && room.table.phase === 'waiting') startNext(room);
  });

  // ---- videochat (WebRTC): il server fa solo da "postino" per i messaggi di collegamento ----
  socket.on('vc:on', () => {
    if (!room) return; const pl = room.players.get(token); if (!pl) return;
    pl.video = true; broadcast(room);
  });
  socket.on('vc:off', () => {
    if (!room) return; const pl = room.players.get(token); if (!pl) return;
    pl.video = false; broadcast(room);
  });
  socket.on('vc:sig', msg => {
    if (!room || !msg || typeof msg !== 'object') return;
    const me = room.players.get(token); if (!me) return;
    const to = [...room.players.values()].find(x => x.seat === msg.to);
    if (!to || to === me) return;
    const payload = { from: me.seat, data: msg.data };
    for (const sid of to.sockets) io.to(sid).emit('vc:sig', payload);
  });

  socket.on('uploadAvatar', (data, ack) => {
    if (typeof ack !== 'function') return;
    const id = addCustomAvatar(data);
    ack(id ? { ok: true, avatar: id } : { ok: false, error: 'Immagine non valida o troppo grande.' });
  });

  socket.on('avatar', a => {
    if (!room) return;
    const pl = room.players.get(token);
    if (!pl) return;
    const p = room.table.seats[pl.seat];
    pl.avatar = cleanAvatar(a);
    if (p) p.avatar = pl.avatar;
    touchPlayer(pl.name, pl.avatar);
    broadcast(room);
  });

  // oggetti da lanciare a un avversario (come su PokerStars): solo tra giocatori seduti, al massimo uno ogni 1,5 secondi
  socket.on('throw', msg => {
    if (!room || !msg) return;
    const pl = room.players.get(token);
    if (!pl || pl.seat < 0 || !room.table.seats[pl.seat]) return;
    const item = String(msg.item || '');
    if (!THROW_ITEMS.has(item)) return;
    const to = Math.floor(Number(msg.to));
    const target = room.table.seats[to];
    if (!target || to === pl.seat) return;
    const now = Date.now();
    if (now - (pl.lastThrow || 0) < 1500) return socket.emit('notice', 'Piano con i lanci: aspetta un attimo!');
    pl.lastThrow = now;
    room.lastSeen = now;
    io.to(room.code).emit('throw', { from: pl.seat, to, item, fromName: pl.name, toName: target.name });
  });

  socket.on('chat', text => {
    if (!room) return;
    const pl = room.players.get(token);
    text = String(text || '').trim().slice(0, 200);
    if (!pl || !text) return;
    const p = room.table.seats[pl.seat];
    const m = { name: pl.name, avatar: p ? p.avatar : (pl.avatar || 1), text, time: Date.now() };
    room.chat.push(m); if (room.chat.length > 100) room.chat.shift();
    io.to(room.code).emit('chat', m);
  });

  // lasciare il posto: si resta nella sala come spettatori (l'organizzatore resta organizzatore).
  // Con exit si torna alla schermata iniziale: si può rientrare a guardare in qualsiasi momento.
  socket.on('leave', opt => {
    if (!room) return;
    const exit = !!(opt && opt.exit);
    const pl = room.players.get(token);
    const r = room;
    if (pl) {
      const wasSeated = pl.seat >= 0;
      if (wasSeated) { toSpectator(r, token); pl.leftHand = r.table.handNo; }
      if (wasSeated) sysMsg(r, `${pl.name} ha lasciato il posto` + (exit ? ' ed è uscito (può rientrare a guardare)' : ' e ora guarda da spettatore'));
      else if (exit) sysMsg(r, `${pl.name} ha smesso di guardare (può rientrare quando vuole)`);
      if (exit) { pl.sockets.delete(socket.id); if (!pl.sockets.size) pl.leftAt = Date.now(); }
    }
    if (exit) { socket.leave(r.code); room = null; }
    r.lastSeen = Date.now();
    if (r.started && r.table.phase === 'waiting') startNext(r);
    tick(r);
  });

  // uno spettatore torna a sedersi (con le fiches messe da parte, oppure con quelle iniziali se le iscrizioni sono aperte)
  socket.on('sit', (_, ack) => {
    if (typeof ack !== 'function') ack = () => {};
    if (!room) return ack({ ok: false });
    const r = room, pl = r.players.get(token);
    if (!canSit(r, token)) return ack({ ok: false, error: !r.table.seats.some(x => !x) ? 'Il tavolo è pieno.' : (pl && pl.leftHand === r.table.handNo && r.table.inProgress()) ? 'Aspetta la fine di questa mano.' : (pl && pl.savedBuyins) ? 'I rientri sono chiusi: puoi solo guardare.' : 'Le iscrizioni sono chiuse: puoi solo guardare.' });
    const kept = pl.savedStack > 0, busted = !kept && pl.savedBuyins > 0;
    const stack = kept ? pl.savedStack : busted ? rebuyAmount(r) : lateStack(r);
    const seat = r.table.addPlayer({ name: pl.name, token, avatar: pl.avatar || 1, sittingOut: r.table.inProgress(), stack,
      invested: kept ? pl.savedInvested : (pl.savedInvested || 0) + stack, buyins: (pl.savedBuyins || 0) + (kept ? 0 : 1) });
    if (seat < 0) return ack({ ok: false, error: 'Il tavolo è pieno.' });
    pl.seat = seat; pl.savedStack = 0; pl.savedBuyins = 0; pl.savedInvested = 0;
    sysMsg(r, busted ? `${pl.name} rientra al tavolo con ${stack} fiches (metà di quelle iniziali)` : `${pl.name} torna a sedersi al tavolo`);
    ack({ ok: true });
    if (r.started && !r.table.inProgress() && r.table.phase !== 'showdown') startNext(r); else broadcast(r);
  });

  // aspetto del tavolo uguale per tutti (colore, sfondo, anche foto), scelto dall'organizzatore o dal suo vice
  socket.on('theme', (msg, ack) => {
    if (typeof ack !== 'function') ack = () => {};
    if (!allowed('look')) return ack({ ok: false, error: 'Solo l\'organizzatore (o chi ha il suo permesso) può scegliere l\'aspetto per tutti.' });
    const r = room, who = (r.players.get(token) || {}).name || 'L\'organizzatore';
    if (!msg) { r.theme = null; sysMsg(r, `${who} lascia scegliere a ognuno i colori del tavolo.`); ack({ ok: true }); return broadcast(r); }
    const key = v => typeof v === 'string' && /^[a-z]{2,12}$/.test(v) ? v : null;
    const t = { felt: key(msg.felt) || 'verde', env: key(msg.env) || 'tramonto' };
    if (t.felt === 'foto') { t.feltImg = addThemeImg(msg.feltImg); if (!t.feltImg) return ack({ ok: false, error: 'La foto del tavolo non è valida o è troppo grande.' }); }
    if (t.env === 'foto') { t.envImg = addThemeImg(msg.envImg); if (!t.envImg) return ack({ ok: false, error: 'La foto dello sfondo non è valida o è troppo grande.' }); }
    r.theme = t;
    sysMsg(r, `${who} ha scelto l'aspetto del tavolo per tutti.`);
    ack({ ok: true }); broadcast(r);
  });

  // l'organizzatore affida (o toglie) per un po' alcune sue funzioni a un giocatore a scelta
  socket.on('deputy', (msg, ack) => {
    if (typeof ack !== 'function') ack = () => {};
    if (!isHost()) return ack({ ok: false, error: 'Solo l\'organizzatore può dare i permessi.' });
    const r = room;
    const perms = [...new Set((msg && Array.isArray(msg.perms) ? msg.perms : []).filter(k => PERMS[k]))];
    const old = r.deputy && r.players.get(r.deputy.token);
    if (!msg || !msg.name || !perms.length) {
      r.deputy = null;
      if (old) sysMsg(r, `L'organizzatore ha tolto i permessi a ${old.name}.`);
      ack({ ok: true }); return broadcast(r);
    }
    const entry = [...r.players.entries()].find(([, p]) => p.name.toLowerCase() === String(msg.name).toLowerCase());
    if (!entry) return ack({ ok: false, error: 'Giocatore non trovato.' });
    if (entry[0] === r.hostToken) return ack({ ok: false, error: 'Sei già l\'organizzatore.' });
    if (old && r.deputy.token !== entry[0]) sysMsg(r, `${old.name} non ha più i permessi dell'organizzatore.`);
    r.deputy = { token: entry[0], perms: new Set(perms) };
    sysMsg(r, `L'organizzatore ha dato a ${entry[1].name} questi permessi: ${perms.map(k => PERMS[k]).join(', ')}.`);
    ack({ ok: true });
    broadcast(r);
  });

  socket.on('disconnect', () => {
    if (!room) return;
    const pl = room.players.get(token);
    if (pl) { pl.sockets.delete(socket.id); if (!pl.sockets.size) { pl.leftAt = Date.now(); pl.video = false; } }
    room.lastSeen = Date.now();
    broadcast(room);
  });
});

// tavoli abbandonati: eliminati dopo 3 ore senza nessuno collegato
setInterval(() => {
  for (const [code, r] of rooms) {
    const anyone = [...r.players.values()].some(p => p.sockets.size);
    if (!anyone && Date.now() - r.lastSeen > 3 * 3600e3) { clearTimers(r); rooms.delete(code); }
  }
}, 600e3);

statsReady.then(() => server.listen(PORT, () =>
  console.log(`Server Texas Hold'em in ascolto sulla porta ${PORT} (classifica salvata su ${store.mode()})`)));
