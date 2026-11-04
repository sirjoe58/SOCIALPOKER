// Collaudo: mostra le carte, sit-out automatico che paga i bui, allontana giocatore.
// Server: FAST_TEST=1 node server.js
const { io } = require('socket.io-client');
const assert = require('assert');
const URL = process.env.URL || 'http://localhost:3000';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const all = [];
function bot(name, mode = 'call') {
  return new Promise(res => {
    const s = io(URL, { transports: ['websocket'], forceNew: true });
    const b = { s, name, token: 'sk-' + name + Math.random(), state: null, mode, kicked: false };
    s.on('state', st => {
      b.state = st;
      if (st.legal && b.mode !== 'idle') setTimeout(() => {
        const L = b.state && b.state.legal; if (!L) return;
        s.emit('action', { type: b.mode === 'fold' && !L.canCheck ? 'fold' : (L.canCheck ? 'check' : 'call') });
      }, 3);
    });
    s.on('kicked', () => { b.kicked = true; });
    s.on('connect', () => res(b));
    all.push(b);
  });
}
const join = (b, code) => new Promise(r => b.s.emit('join', { code, name: b.name, token: b.token, avatar: 5 }, r));
(async () => {
  const h = await bot('Sergio', 'fold');
  const code = await new Promise(r => h.s.emit('create', { name: 'Sergio', token: h.token, settings: { levelMinutes: 15, closeBB: 100, rebuy: true } }, a => r(a.code)));
  const m = await bot('Marco', 'fold'); await join(m, code);
  const l = await bot('Luca', 'fold'); await join(l, code);
  h.s.emit('start');
  // --- mostra le carte: aspetta una mano vinta senza showdown
  let shown = false;
  for (let i = 0; i < 200 && !shown; i++) {
    await sleep(20);
    const st = h.state;
    if (st.phase === 'showdown' && st.result && !st.result.showdown) {
      const w = st.result.pots[0].winners[0];
      const wb = all.find(b => b.state.you === w);
      wb.s.emit('show'); await sleep(150);
      const seenByOther = all.find(b => b !== wb).state.seats[w];
      console.log(`Mostra le carte: ${seenByOther.name} mostra`, seenByOther.cards.join(' '), '- visibili agli altri:', seenByOther.showed);
      assert(seenByOther.showed && seenByOther.cards[0] !== '??');
      shown = true;
    }
  }
  assert(shown, 'nessuna mano vinta senza showdown');
  // --- sit-out automatico: Luca smette di giocare
  l.mode = 'idle';
  for (let i = 0; i < 400 && !(h.state.seats.find(p => p && p.name === 'Luca') || {}).sitOut; i++) await sleep(50);
  const lucaSeat = h.state.seats.find(p => p && p.name === 'Luca');
  console.log('Luca inattivo -> sit-out:', lucaSeat.sitOut, '(automatico:', lucaSeat.autoSitOut + ')');
  assert(lucaSeat.sitOut && lucaSeat.autoSitOut);
  const hand0 = h.state.handNo;
  while (h.state.handNo <= hand0) await sleep(20);                 // dalla mano successiva
  const before = h.state.seats.find(p => p && p.name === 'Luca').stack + 0; let gotCards = false;
  const startStack = lucaSeat.stack;
  for (let i = 0; i < 160; i++) { await sleep(25); const me = l.state.seats[l.state.you]; if (me && me.cards.length && l.state.handNo > hand0) gotCards = true; }
  const after = h.state.seats.find(p => p && p.name === 'Luca').stack;
  console.log(`  in sit-out: carte ricevute ${gotCards ? 'SÌ' : 'no'}, fiches ${startStack} -> ${after} (bui pagati: ${startStack - after})`);
  assert(!gotCards && after < startStack);
  l.mode = 'call'; l.s.emit('sitout', false); await sleep(400);
  assert(!h.state.seats.find(p => p && p.name === 'Luca').sitOut); console.log('  Luca tocca «Torna a giocare»: rientra');
  // --- allontana
  const kicked = await new Promise(r => h.s.emit('kick', 'Marco', r));
  await sleep(300);
  assert(kicked.ok && m.kicked); console.log('Allontana Marco: OK, Marco avvisato');
  assert(!h.state.seats.some(p => p && p.name === 'Marco') || h.state.seats.find(p => p && p.name === 'Marco').folded);
  const back = await join(m, code); console.log('  Marco prova a rientrare:', back.error); assert(!back.ok);
  const notHost = await new Promise(r => l.s.emit('kick', 'Sergio', r)); assert(!notHost.ok); console.log('  un non organizzatore non può allontanare: OK');
  all.forEach(b => b.s.close()); console.log('TUTTO OK'); process.exit(0);
})().catch(e => { console.error('ERRORE', e.message); process.exit(1); });
