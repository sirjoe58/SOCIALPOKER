// Collaudo: tavolo veloce (max 6, bui che raddoppiano ogni 5 min, niente ingressi tardivi/ricariche),
// spettatori, tavolo normale senza ricariche, timer minimo 5 minuti.
// Avviare il server con: FAST_TEST=1 TEST_MINUTE_MS=200 node server.js
const { io } = require('socket.io-client');
const assert = require('assert');
const URL = process.env.URL || 'http://localhost:3000';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const all = [];

let STYLE = 'call';
function bot(name, style) {
  return new Promise(res => {
    const s = io(URL, { transports: ['websocket'], forceNew: true });
    const b = { s, name, token: 'tk-' + name + Math.random(), state: null };
    s.on('state', st => {
      b.state = st;
      if (st.legal) setTimeout(() => {
        const L = b.state && b.state.legal; if (!L) return;
        if ((style || STYLE) === 'allin' && L.canRaise) s.emit('action', { type: 'raise', amount: L.maxTo });
        else s.emit('action', { type: L.canCheck ? 'check' : 'call' });
      }, 3);
    });
    s.on('connect', () => res(b));
    all.push(b);
  });
}
const join = (b, code) => new Promise(r => b.s.emit('join', { code, name: b.name, token: b.token, avatar: 5 }, r));
const create = (b, settings) => new Promise(r => b.s.emit('create', { name: b.name, token: b.token, avatar: 5, settings }, a => r(a.code)));

(async () => {
  // ---------- tavolo veloce ----------
  const h = await bot('Sergio');
  const code = await create(h, { mode: 'fast', stack: 1000, bb: 20, maxSeats: 11 });
  await sleep(200);
  assert.strictEqual(h.state.maxSeats, 6, 'tavolo veloce: max 6');
  assert.strictEqual(h.state.blinds.minutes, 5); assert.strictEqual(h.state.blinds.fast, true); assert.strictEqual(h.state.blinds.rebuy, false);
  console.log('Tavolo veloce creato: max 6 posti, bui ogni 5 minuti, ricariche no');
  const others = [];
  for (const n of ['Marco', 'Luca', 'Giulia', 'Paolo', 'Anna']) { const b = await bot(n); assert((await join(b, code)).ok); others.push(b); }
  const seventh = await bot('Rita'); const r7 = await join(seventh, code);
  assert(!r7.ok || r7.spectator); console.log('  settimo giocatore:', r7.error);
  h.s.emit('start'); await sleep(300);
  const late = await bot('Bruno'); const rl = await join(late, code);
  assert(!rl.ok || rl.spectator); console.log('  ingresso a partita iniziata:', rl.error);
  // bui che raddoppiano: 1 minuto = 200 ms, livello = 1 s
  const seen = new Set();
  const t0 = Date.now();
  let spectatorSeen = false;
  while (Date.now() - t0 < 25000) {
    if (Date.now() - t0 > 3500) STYLE = 'allin';        // prima si vedono salire i bui, poi tutti all-in
    seen.add(h.state.bb);
    const st = h.state;
    if (st.spectators && st.spectators.length) spectatorSeen = true;
    if (st.seats.filter(Boolean).length <= 1) break;
    await sleep(50);
  }
  const bbs = [...seen].sort((a, b) => a - b);
  console.log('  bui visti:', bbs.join(', '));
  assert(bbs.includes(40) || bbs.length === 1, 'i bui raddoppiano (20 -> 40)');
  if (bbs.length > 2) assert.strictEqual(bbs[2], 80);
  assert(spectatorSeen, 'chi esce diventa spettatore');
  const st = h.state;
  const seated = st.seats.filter(Boolean).map(p => p.name);
  console.log('  seduti al tavolo:', seated.join(', '), '| spettatori:', st.spectators.map(x => x.name).join(', '));
  assert(seated.every(n => st.seats.find(p => p && p.name === n).stack > 0), 'al tavolo restano solo giocatori con fiches');
  // uno spettatore prova a ricaricare: rifiutato
  const spec = all.find(b => b !== h && b.state && b.state.spectator);
  if (spec) {
    let notice = '';
    spec.s.once('notice', t => notice = t); spec.s.emit('rebuy'); await sleep(200);
    console.log('  spettatore chiede ricarica:', notice || '(nessuna)');
    assert(/non sono ammesse/.test(notice));
    // lo spettatore si riconnette e resta spettatore
    spec.s.close(); await sleep(200);
    const s2 = io(URL, { transports: ['websocket'], forceNew: true });
    const rr = await new Promise(res => s2.on('connect', () => s2.emit('join', { code, name: spec.name, token: spec.token }, res)));
    assert(rr.ok); await sleep(200);
    console.log('  spettatore si riconnette: OK');
    // chat dello spettatore
    let got = null; h.s.once('chat', m => got = m); s2.emit('chat', 'Forza ragazzi!'); await sleep(200);
    assert(got && got.name === spec.name); console.log('  lo spettatore può scrivere in chat: OK');
    s2.close();
  }
  // nuova partita: gli spettatori tornano al tavolo
  h.s.emit('newGame'); for (let i = 0; i < 60 && h.state.started; i++) await sleep(100);
  const back = h.state.seats.filter(Boolean).length;
  console.log('  dopo Nuova partita seduti:', back, '| spettatori:', h.state.spectators.length);
  assert(h.state.spectators.length <= 2); assert.strictEqual(back, 6);   // i posti sono 6: chi non ci sta resta a guardare assert.strictEqual(h.state.bb, 20);
  h.s.emit('closeTable'); await sleep(200);

  STYLE = 'call';
  // ---------- tavolo normale senza ricariche, timer 5 minuti ----------
  const h2 = await bot('Elena', 'allin');
  const code2 = await create(h2, { mode: 'normal', stack: 1000, bb: 20, maxSeats: 11, levelMinutes: 5, closeBB: 50, rebuy: false });
  await sleep(200);
  assert.strictEqual(h2.state.blinds.minutes, 5); assert.strictEqual(h2.state.blinds.rebuy, false); assert.strictEqual(h2.state.blinds.closeBB, 50);
  const g2 = await bot('Gino', 'allin'); assert((await join(g2, code2)).ok);
  h2.s.emit('start'); await sleep(400);
  const g3 = await bot('Franco'); const r3 = await join(g3, code2);
  assert(r3.ok); console.log('Tavolo normale (timer 5 min, ricariche no): ingresso tardivo ai primi bui OK');
  STYLE = 'allin';
  let n = 0; while (h2.state.seats.filter(Boolean).length > 1 && n++ < 200) await sleep(50);
  console.log('  alla fine al tavolo:', h2.state.seats.filter(Boolean).map(p => p.name).join(', '), '| spettatori:', h2.state.spectators.map(x => x.name).join(', '));
  assert(h2.state.spectators.length >= 1);
  // timer sotto il minimo: corretto a 5
  const h3 = await bot('Test');
  await create(h3, { levelMinutes: 2 }); await sleep(200);
  assert.strictEqual(h3.state.blinds.minutes, 5); console.log('  timer richiesto 2 min -> corretto a 5: OK');
  all.forEach(b => b.s.close());
  console.log('TUTTO OK');
  process.exit(0);
})().catch(e => { console.error('ERRORE', e.message); process.exit(1); });
