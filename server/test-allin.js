// Collaudo: registrazione tardiva "No" e carte scoperte durante l'all-in.
// Server: TEST_TURN_S=5 node server.js (tempi normali di fine mano)
const { io } = require('socket.io-client');
const assert = require('assert');
const URL = process.env.URL || 'http://localhost:3000';
const sleep = ms => new Promise(r => setTimeout(r, ms));
function bot(name, mode) {
  return new Promise(res => {
    const s = io(URL, { transports: ['websocket'], forceNew: true });
    const b = { s, name, token: 'ai-' + name + Math.random(), state: null, mode, log: [] };
    s.on('state', st => {
      b.state = st; b.log.push(st);
      if (st.legal) setTimeout(() => {
        const L = b.state.legal; if (!L) return;
        if (b.mode === 'allin' && L.canRaise) s.emit('action', { type: 'raise', amount: L.maxTo });
        else s.emit('action', { type: L.canCheck ? 'check' : 'call' });
      }, 5);
    });
    s.on('connect', () => res(b));
  });
}
(async () => {
  const a = await bot('Sergio', 'allin');
  const code = await new Promise(r => a.s.emit('create', { name: 'Sergio', token: a.token, settings: { closeBB: -1, rebuy: true } }, x => r(x.code)));
  await sleep(200);
  assert.strictEqual(a.state.blinds.closeBB, -1); assert.strictEqual(a.state.blinds.rebuy, false);
  console.log('Registrazione tardiva "No": ricariche disattivate automaticamente: OK');
  const b = await bot('Marco', 'call');
  await new Promise(r => b.s.emit('join', { code, name: 'Marco', token: b.token }, r));
  a.s.emit('start');
  const late = await bot('Luca', 'call'); await sleep(400);
  const r = await new Promise(x => late.s.emit('join', { code, name: 'Luca', token: late.token }, x));
  console.log('Ingresso dopo l\'inizio:', r.error); assert(!r.ok || r.spectator);
  // aspetta l'all-in: Marco deve vedere le carte di Sergio prima che escano tutte le carte comuni
  let seenEarly = null;
  for (let i = 0; i < 200 && !seenEarly; i++) {
    await sleep(25);
    const st = b.state; const sergio = st.seats.find(p => p && p.name === 'Sergio');
    if (sergio && sergio.exposed && sergio.cards[0] !== '??' && st.board.length < 5 && st.phase !== 'showdown') seenEarly = { cards: sergio.cards.join(' '), board: st.board.length };
  }
  console.log('Durante l\'all-in Marco vede le carte di Sergio:', seenEarly ? `${seenEarly.cards} (carte comuni uscite: ${seenEarly.board})` : 'NO');
  assert(seenEarly);
  // e Sergio vede quelle di Marco (che ha chiamato)
  const m = a.state.seats.find(p => p && p.name === 'Marco');
  console.log('Sergio vede le carte di Marco:', m.cards.join(' '));
  [a, b, late].forEach(x => x.s.close()); console.log('TUTTO OK'); process.exit(0);
})().catch(e => { console.error('ERRORE', e.message); process.exit(1); });
