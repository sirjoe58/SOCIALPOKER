/* Poker tra Amici — client */
(() => {
  const $ = id => document.getElementById(id);
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
    del(k) { try { localStorage.removeItem(k); } catch {} },
  };

  // ---------- identità e server ----------
  let token = store.get('pta_token');
  if (!token) { token = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); store.set('pta_token', token); }
  const packaged = location.protocol === 'file:' || !!window.Capacitor || /^(capacitor|app):/.test(location.protocol);
  const serverUrl = () => packaged ? store.get('pta_server', window.DEFAULT_SERVER || '') : location.origin;
  if (packaged) $('showServer').hidden = false;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (ios && !standalone && !packaged) $('iosTip').hidden = false;

  $('name').value = store.get('pta_name', '');

  // ---------- avatar e giocatori memorizzati ----------
  const AVATARS = 120;
  const avSrc = n => `avatars/${String(n || 1).padStart(3, '0')}.svg`;
  let myAvatar = +store.get('pta_avatar', 0);
  if (!(myAvatar >= 1 && myAvatar <= AVATARS)) { myAvatar = 1 + Math.floor(Math.random() * AVATARS); store.set('pta_avatar', myAvatar); }
  const avImg = (n, cls) => { const i = document.createElement('img'); i.className = 'av ' + (cls || ''); i.src = avSrc(n); i.alt = ''; i.loading = 'lazy'; return i; };
  function setAvatar(n, notify) {
    myAvatar = n; store.set('pta_avatar', n); $('avatarImg').src = avSrc(n);
    const name = $('name').value.trim();
    if (name) rememberPlayer(name, n);
    if (notify && socket && S) socket.emit('avatar', n);
  }
  let saved = [];
  try { saved = JSON.parse(store.get('pta_players', '[]')) || []; } catch { saved = []; }
  let serverPlayers = [];
  function rememberPlayer(name, avatar) {
    saved = [{ name, avatar }, ...saved.filter(p => p.name.toLowerCase() !== name.toLowerCase())].slice(0, 30);
    store.set('pta_players', JSON.stringify(saved)); renderKnown();
  }
  function renderKnown() {
    const seen = new Set(), list = [];
    [...saved, ...serverPlayers].forEach(p => { const k = p.name.toLowerCase(); if (!seen.has(k)) { seen.add(k); list.push(p); } });
    const box = $('known'); box.innerHTML = '';
    $('knownWrap').hidden = !list.length;
    const cur = $('name').value.trim().toLowerCase();
    list.forEach(p => {
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'chip-player' + (p.name.toLowerCase() === cur ? ' on' : '');
      b.append(avImg(p.avatar), document.createTextNode(p.name));
      b.onclick = () => { $('name').value = p.name; store.set('pta_name', p.name); setAvatar(p.avatar || myAvatar); renderKnown(); homeErr(); };
      box.appendChild(b);
    });
  }
  async function loadPlayers() {
    try { serverPlayers = await (await fetch(serverUrl() + '/api/giocatori')).json(); } catch { serverPlayers = []; }
    renderKnown();
  }
  $('name').addEventListener('input', renderKnown);
  $('avatarImg').src = avSrc(myAvatar);
  const grid = $('avatarGrid');
  for (let n = 1; n <= AVATARS; n++) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'av-opt'; b.dataset.n = n;
    b.setAttribute('aria-label', 'Avatar ' + n);
    b.appendChild(avImg(n));
    b.onclick = () => { setAvatar(n, true); closeSheets(); toast('Avatar aggiornato'); };
    grid.appendChild(b);
  }
  function openAvatars() {
    grid.querySelectorAll('.av-opt').forEach(b => b.classList.toggle('on', +b.dataset.n === myAvatar));
    openSheet('avatarSheet');
    const on = grid.querySelector('.on'); if (on) on.scrollIntoView({ block: 'center' });
  }
  $('avatarBtn').addEventListener('click', openAvatars);
  $('menuAvatar').addEventListener('click', openAvatars);
  renderKnown();

  // ---------- classifica in diretta ----------
  let live = [];
  function renderLive() {
    [$('liveBoard'), $('globalBoard')].forEach(ol => {
      ol.innerHTML = '';
      if (!live.length) { ol.innerHTML = '<li class="empty"><span class="hint">Ancora nessuna mano giocata.</span></li>'; return; }
      live.forEach(r => ol.appendChild(boardRow(r.name, r.saldo, `${fmt(r.mani)} mani · ${fmt(r.vinte)} vinte` + (r.serate ? ` · ${r.serate} ${r.serate > 1 ? 'serate' : 'serata'}` : ''), r.avatar)));
    });
  }
  document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x === t));
    ['tableBoard', 'liveBoard'].forEach(id => $(id).hidden = id !== t.dataset.tab);
  }));
  const qs = new URLSearchParams(location.search);
  if (qs.get('t')) $('code').value = qs.get('t').toUpperCase();

  let socket = null, S = null, roomCode = store.get('pta_room', ''), clockOffset = 0;
  let prevBoard = 0, prevMyCards = '', prevTurn = false, unread = 0;

  function connect() {
    if (socket) socket.close();
    socket = io(serverUrl(), { transports: ['websocket', 'polling'], reconnectionDelayMax: 4000 });
    socket.on('connect', () => {
      $('conn').hidden = true;
      if (roomCode) join(roomCode, true);
    });
    socket.on('disconnect', () => { $('conn').hidden = false; });
    socket.on('connect_error', () => {
      $('conn').hidden = false;
      $('conn').textContent = packaged ? 'Server non raggiungibile. Controlla l\'indirizzo server.' : 'Connessione al server…';
    });
    socket.on('state', st => { S = st; clockOffset = st.now - Date.now(); render(); });
    socket.on('chat', m => addChat(m, true));
    socket.on('chatHistory', list => { $('chatList').innerHTML = ''; list.forEach(m => addChat(m, false)); });
    socket.on('classifica', list => { live = list || []; renderLive(); });
    loadPlayers();
  }

  // ---------- home ----------
  const myName = () => { const n = $('name').value.trim(); store.set('pta_name', n); return n; };
  function homeErr(t) { $('homeErr').textContent = t || ''; }

  function join(code, silent) {
    const name = myName();
    socket.emit('join', { code, name, token, avatar: myAvatar }, res => {
      if (!res.ok) {
        if (silent) { roomCode = ''; store.del('pta_room'); showHome(); }
        else homeErr(res.error);
        return;
      }
      if (name) rememberPlayer(name, myAvatar);
      enterRoom(res.code);
    });
  }
  $('joinForm').addEventListener('submit', e => {
    e.preventDefault(); homeErr();
    if (!myName()) return homeErr('Scrivi il tuo nome prima di entrare.');
    const c = $('code').value.trim().toUpperCase();
    if (c.length !== 6) return homeErr('Il codice ha 6 caratteri.');
    join(c, false);
  });
  $('createBtn').addEventListener('click', () => {
    homeErr();
    if (!myName()) return homeErr('Scrivi il tuo nome prima di creare il tavolo.');
    socket.emit('create', {
      name: myName(), token, avatar: myAvatar,
      settings: { stack: +$('setStack').value, bb: +$('setBB').value, maxSeats: +$('setSeats').value },
    }, res => { if (!res.ok) return homeErr(res.error); rememberPlayer(myName(), myAvatar); enterRoom(res.code); });
  });
  function enterRoom(code) {
    roomCode = code; store.set('pta_room', code);
    $('home').hidden = true; $('game').hidden = false;
  }
  function showHome() { $('game').hidden = true; $('home').hidden = false; closeSheets(); }

  // fogli
  function openSheet(id) { closeSheets(); $(id).hidden = false; }
  function closeSheets() { ['chat', 'menu', 'boardSheet', 'serverSheet', 'avatarSheet'].forEach(i => $(i).hidden = true); }
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => $(b.dataset.close).hidden = true));
  $('showBoard').addEventListener('click', async () => {
    openSheet('boardSheet'); renderLive();
    try { live = await (await fetch(serverUrl() + '/api/classifica')).json(); renderLive(); } catch {}
  });
  $('showServer').addEventListener('click', () => { $('serverUrl').value = serverUrl(); openSheet('serverSheet'); });
  $('serverSave').addEventListener('click', () => {
    let u = $('serverUrl').value.trim().replace(/\/+$/, '');
    if (u && !/^https?:\/\//.test(u)) u = 'https://' + u;
    store.set('pta_server', u); closeSheets(); toast('Indirizzo salvato'); connect();
  });

  function boardRow(name, v, sub, avatar) {
    const li = document.createElement('li');
    li.appendChild(avImg(avatar || 1, 'sm'));
    const n = document.createElement('span'); n.textContent = name;
    if (sub) { const s = document.createElement('small'); s.textContent = sub; n.appendChild(s); }
    const val = document.createElement('span');
    val.className = 'v ' + (v > 0 ? 'pos' : v < 0 ? 'neg' : '');
    val.textContent = (v > 0 ? '+' : '') + fmt(v);
    li.append(n, val);
    return li;
  }

  // ---------- rendering ----------
  const fmt = n => Number(n).toLocaleString('it-IT');
  const SUIT = { s: '♠', h: '♥', d: '♦', c: '♣' };
  function cardEl(c, extra) {
    const d = document.createElement('div');
    if (c === '??') { d.className = 'card back'; return d; }
    d.className = 'card' + (c[1] === 'h' || c[1] === 'd' ? ' red' : '') + (extra ? ' ' + extra : '');
    d.innerHTML = `${c[0] === 'T' ? '10' : c[0]}<i>${SUIT[c[1]]}</i>`;
    d.setAttribute('aria-label', c);
    return d;
  }

  function render() {
    if (!S) return;
    $('tCode').textContent = S.code;
    $('tBlinds').textContent = `Bui ${fmt(S.sb)}/${fmt(S.bb)} · ${S.handNo ? 'mano ' + S.handNo : 'in attesa'}`;

    const playing = S.started && S.phase !== 'waiting';
    const seated = S.seats.filter(Boolean).length;
    $('lobby').hidden = playing;
    $('boardWrap').hidden = !playing;
    if (!playing) {
      $('bigCode').textContent = S.code;
      $('startBtn').hidden = !S.host || S.started;
      $('startBtn').disabled = seated < 2;
      $('lobbyHint').textContent = S.started ? 'Servono almeno 2 giocatori con fiches.'
        : S.host ? (seated < 2 ? 'Manda il codice agli amici. Potrai iniziare quando ci sarà almeno un altro giocatore.' : `${seated} giocatori al tavolo.`)
        : 'In attesa che l\'organizzatore inizi la partita.';
    }

    // piatto, board, risultato
    $('pot').textContent = S.pot ? `Piatto ${fmt(S.pot)}` : (S.result ? `Piatto ${fmt(S.result.pots.reduce((a, p) => a + p.amount, 0))}` : '');
    const winCards = new Set();
    if (S.result && S.result.showdown) S.result.pots.forEach(p => p.winners.forEach(w => {
      const sh = S.seats[w] && S.seats[w].shown; if (sh) sh.cards.forEach(c => winCards.add(c));
    }));
    const b = $('board'); b.innerHTML = '';
    S.board.forEach((c, i) => b.appendChild(cardEl(c, (i >= prevBoard ? 'deal' : '') + (winCards.size ? (winCards.has(c) ? ' win' : ' dim') : ''))));
    prevBoard = S.board.length;
    $('result').textContent = S.result ? S.result.pots.map((p, k) => {
      const names = p.winners.map(w => S.seats[w] ? S.seats[w].name : '?').join(' e ');
      const label = S.result.pots.length > 1 ? (k ? 'Piatto laterale: ' : 'Piatto principale: ') : '';
      return `${label}${names} ${p.winners.length > 1 ? 'dividono' : 'vince'} ${fmt(p.amount)}${p.hand ? ' con ' + p.hand.toLowerCase() : ''}`;
    }).join(' · ') : '';

    renderSeats(winCards);
    renderMe();
    renderMenu();
  }

  function seatPos(i, scale) {
    const rel = S.you >= 0 ? (i - S.you + S.maxSeats) % S.maxSeats : i;
    const a = Math.PI / 2 + rel * 2 * Math.PI / S.maxSeats;
    return { x: 50 + 50 * scale * Math.cos(a), y: 50 + 52 * scale * Math.sin(a) };
  }

  function renderSeats() {
    const wrap = $('seats'); wrap.innerHTML = '';
    const winners = new Set();
    if (S.result) S.result.pots.forEach(p => p.winners.forEach(w => winners.add(w)));
    S.seats.forEach((p, i) => {
      if (!p) return;
      const pos = seatPos(i, 1);
      const el = document.createElement('div');
      el.className = 'seat' + (S.maxSeats >= 8 ? ' compact' : '') + (S.toAct === i ? ' turn' : '') + (p.inHand && p.folded && S.phase !== 'waiting' ? ' folded' : '')
        + (!p.connected ? ' away' : '') + (p.sittingOut ? ' out' : '') + (winners.has(i) ? ' winner' : '');
      el.style.left = pos.x + '%'; el.style.top = pos.y + '%';
      el.dataset.seat = i;
      const top = document.createElement('div'); top.className = 'top';
      top.appendChild(avImg(p.avatar, 'seat-av'));
      if (i !== S.you && p.cards.length) {
        const h = document.createElement('div'); h.className = 'hand';
        p.cards.forEach(c => h.appendChild(cardEl(c)));
        top.appendChild(h);
      }
      if (S.dealer === i && S.handNo) { const d = document.createElement('span'); d.className = 'dbtn'; d.textContent = 'D'; top.appendChild(d); }
      el.appendChild(top);
      const plate = document.createElement('div'); plate.className = 'plate';
      const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = (i === S.you ? 'Tu' : p.name) + (p.host ? ' ★' : '');
      const st = document.createElement('div'); st.className = 'st'; st.textContent = p.allIn && S.phase !== 'showdown' ? 'All-in' : fmt(p.stack);
      plate.append(nm, st);
      if (S.toAct === i && S.deadline) { const t = document.createElement('div'); t.className = 'timer'; t.innerHTML = '<i></i>'; plate.appendChild(t); }
      el.appendChild(plate);
      if (p.shown && i !== S.you) { const s = document.createElement('div'); s.className = 'shown'; s.textContent = p.shown.name; el.appendChild(s); }
      wrap.appendChild(el);
      if (p.bet > 0) {
        const bp = seatPos(i, 0.6);
        const bet = document.createElement('div'); bet.className = 'bet';
        bet.style.left = bp.x + '%'; bet.style.top = bp.y + '%';
        bet.innerHTML = `<span class="chip"></span>${fmt(p.bet)}`;
        wrap.appendChild(bet);
      }
    });
    bubbles.forEach((b, name) => showBubble(name, b.text, b.until));
  }

  function renderMe() {
    const me = S.you >= 0 ? S.seats[S.you] : null;
    const mc = $('myCards'); const key = me ? me.cards.join() : '';
    if (key !== prevMyCards) {
      mc.innerHTML = '';
      if (me) me.cards.forEach(c => mc.appendChild(cardEl(c, 'deal')));
      prevMyCards = key;
    }
    mc.querySelectorAll('.card').forEach(c => c.classList.toggle('dim', !!(me && me.folded && S.phase !== 'waiting')));
    const info = $('myInfo');
    if (!me) { info.innerHTML = '<b>Spettatore</b>'; }
    else {
      const net = me.net;
      info.innerHTML = `<b>${fmt(me.stack)}</b>` +
        (me.shown ? `<span class="made">${me.shown.name}</span> · ` : '') +
        `${net >= 0 ? '+' : ''}${fmt(net)} nella serata`;
    }
    const act = $('actions'); act.innerHTML = '';
    const L = S.legal;
    const myTurn = !!L;
    if (myTurn && !prevTurn) { try { navigator.vibrate && navigator.vibrate(120); } catch {} beep(); }
    prevTurn = myTurn;
    if (!myTurn) $('raisePanel').hidden = true;
    if (!$('raisePanel').hidden) { act.hidden = true; return; }
    act.hidden = false;
    if (!me) return act.appendChild(waitEl('Stai guardando la partita.'));
    if (me.stack === 0 && !me.inHand || (me.stack === 0 && S.phase === 'showdown')) {
      const b = btn('Ricarica fiches', 'brass', () => socket.emit('rebuy')); b.style.gridColumn = '1 / -1';
      return act.appendChild(b);
    }
    if (!myTurn) {
      let msg = '';
      if (!S.started) msg = '';
      else if (me.sittingOut) msg = 'Rientri alla prossima mano.';
      else if (S.toAct >= 0 && S.seats[S.toAct]) msg = `Tocca a ${S.seats[S.toAct].name}`;
      return act.appendChild(waitEl(msg));
    }
    act.appendChild(btn('Passa', '', () => send('fold')));
    act.appendChild(L.canCheck ? btn('Check', 'ghost', () => send('check'))
      : btn(L.toCall >= me.stack ? `All-in ${fmt(L.toCall)}` : `Chiama ${fmt(L.toCall)}`, 'ghost', () => send('call')));
    if (L.canRaise && me.stack > L.toCall)
      act.appendChild(btn(S.currentBet ? 'Rilancia' : 'Punta', 'brass', openRaise));
  }
  const waitEl = t => { const d = document.createElement('div'); d.className = 'wait'; d.textContent = t; return d; };
  function btn(t, cls, fn) { const b = document.createElement('button'); b.className = 'btn ' + cls; b.textContent = t; b.onclick = fn; return b; }
  const send = (type, amount) => { $('raisePanel').hidden = true; socket.emit('action', { type, amount }); };

  // ---------- rilancio ----------
  const range = $('raiseRange');
  function openRaise() {
    const L = S.legal; if (!L) return;
    range.min = L.minTo; range.max = L.maxTo; range.value = L.minTo;
    $('raiseLabel').textContent = S.currentBet ? 'Rilancia a' : 'Punta';
    $('raisePanel').hidden = false; $('actions').hidden = true;
    updRaise();
  }
  function updRaise() {
    const v = +range.value, L = S.legal;
    $('raiseVal').textContent = fmt(v);
    $('raiseOk').textContent = v >= L.maxTo ? `All-in ${fmt(v)}` : `${S.currentBet ? 'Rilancia a' : 'Punta'} ${fmt(v)}`;
  }
  range.addEventListener('input', updRaise);
  document.querySelectorAll('.presets button').forEach(b => b.addEventListener('click', () => {
    const L = S.legal; if (!L) return;
    const me = S.seats[S.you];
    const potAfterCall = L.pot + L.toCall;
    const target = { min: L.minTo, half: S.currentBet + Math.round(potAfterCall / 2), pot: S.currentBet + potAfterCall, all: L.maxTo }[b.dataset.p];
    range.value = Math.max(L.minTo, Math.min(L.maxTo, target || me.bet)); updRaise();
  }));
  $('raiseCancel').addEventListener('click', () => { $('raisePanel').hidden = true; render(); });
  $('raiseOk').addEventListener('click', () => send('raise', +range.value));

  // ---------- timer del turno ----------
  (function loop() {
    if (S && S.deadline && S.toAct >= 0) {
      const left = S.deadline - (Date.now() + clockOffset);
      const bar = document.querySelector('.seat.turn .timer i');
      if (bar) bar.style.width = Math.max(0, Math.min(100, left / 300)) + '%';
    }
    requestAnimationFrame(loop);
  })();

  // ---------- lobby / menu ----------
  $('startBtn').addEventListener('click', () => socket.emit('start'));
  function invite() {
    const text = `Ti invito al mio tavolo di Texas Hold'em su Poker tra Amici.\nCodice del tavolo: ${S.code}\nDa iPhone o dal browser apri: ${serverUrl()}/?t=${S.code}`;
    if (navigator.share) navigator.share({ title: 'Poker tra Amici', text }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast('Invito copiato: incollalo su WhatsApp'));
    else toast('Codice: ' + S.code);
  }
  $('inviteBtn').addEventListener('click', invite);
  $('menuInvite').addEventListener('click', invite);
  $('menuBtn').addEventListener('click', () => openSheet('menu'));
  function renderMenu() {
    const ol = $('tableBoard'); ol.innerHTML = '';
    S.seats.filter(Boolean).sort((a, b) => b.net - a.net)
      .forEach(p => ol.appendChild(boardRow(p.name, p.net, `${fmt(p.stack)} fiches` + (p.buyins > 1 ? ` · ${p.buyins - 1} ${p.buyins > 2 ? 'ricariche' : 'ricarica'}` : ''), p.avatar)));
    const me = S.you >= 0 ? S.seats[S.you] : null;
    $('rebuyBtn').disabled = !me || me.stack > 0;
    $('sitBtn').textContent = me && me.sittingOut && me.stack > 0 ? 'Torna a giocare' : 'Salta le prossime mani';
    $('sitBtn').disabled = !me || me.stack === 0;
  }
  $('rebuyBtn').addEventListener('click', () => { socket.emit('rebuy'); closeSheets(); });
  $('sitBtn').addEventListener('click', () => {
    const me = S.seats[S.you]; socket.emit('sitout', !(me && me.sittingOut)); closeSheets();
  });
  $('leaveBtn').addEventListener('click', () => {
    if (!confirm('Vuoi davvero lasciare il tavolo? Le tue fiches andranno perse.')) return;
    socket.emit('leave'); roomCode = ''; store.del('pta_room'); S = null; showHome();
  });

  // ---------- chat ----------
  const bubbles = new Map();
  function addChat(m, live) {
    const li = document.createElement('li');
    if (m.sys) { li.className = 'sys'; li.textContent = m.text; }
    else { const b = document.createElement('b'); b.textContent = m.name; li.append(avImg(m.avatar || 1, 'xs'), b, document.createTextNode(m.text)); }
    const list = $('chatList'); list.appendChild(li); list.scrollTop = list.scrollHeight;
    if (live && !m.sys) {
      bubbles.set(m.name, { text: m.text, until: Date.now() + 4500 });
      showBubble(m.name, m.text, Date.now() + 4500);
      if ($('chat').hidden) { unread++; $('unread').hidden = false; }
    }
  }
  function showBubble(name, text, until) {
    if (!S || Date.now() > until) { bubbles.delete(name); return; }
    const i = S.seats.findIndex(p => p && p.name === name);
    const seat = document.querySelector(`.seat[data-seat="${i}"] .top`);
    if (!seat) return;
    seat.querySelectorAll('.bubble').forEach(e => e.remove());
    const b = document.createElement('div'); b.className = 'bubble'; b.textContent = text;
    seat.appendChild(b);
    setTimeout(() => b.remove(), until - Date.now());
  }
  $('chatBtn').addEventListener('click', () => {
    openSheet('chat'); unread = 0; $('unread').hidden = true;
    const l = $('chatList'); l.scrollTop = l.scrollHeight;
  });
  const sendChat = t => { t = t.trim(); if (t) socket.emit('chat', t); };
  $('chatForm').addEventListener('submit', e => { e.preventDefault(); sendChat($('chatInput').value); $('chatInput').value = ''; });
  document.querySelectorAll('.quick button').forEach(b => b.addEventListener('click', () => sendChat(b.textContent)));
  document.querySelectorAll('.emoji button').forEach(b => b.addEventListener('click', () => { $('chatInput').value += b.textContent; $('chatInput').focus(); }));

  // ---------- varie ----------
  let toastT;
  function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 2600); }
  let actx;
  function beep() {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = 880; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, actx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.15, actx.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + 0.25);
      o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.3);
    } catch {}
  }

  if (roomCode) { $('home').hidden = true; $('game').hidden = false; }
  connect();
})();
