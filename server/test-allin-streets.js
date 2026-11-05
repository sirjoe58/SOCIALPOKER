// Collaudo: all-in al flop, al turn e al river. Le carte devono restare coperte finché non c'è l'all-in,
// e scoprirsi appena le puntate sono chiuse (prima delle carte comuni che mancano).
const { io } = require('socket.io-client');
const assert = require('assert');
const URL = process.env.URL || 'http://localhost:3000';
const sleep = ms => new Promise(r => setTimeout(r, ms));
function bot(name, street) {
  return new Promise(res => {
    const s = io(URL, { transports: ['websocket'], forceNew: true });
    const b = { s, name, token: 'st-' + name + Math.random(), state: null, street };
    s.on('state', st => {
      b.state = st;
      if (st.legal) setTimeout(() => {
        const L = b.state.legal; if (!L) return;
        const n = b.state.board.length;
        if (b.street !== null && n === b.street && L.canRaise) s.emit('action', { type: 'raise', amount: L.maxTo });
        else s.emit('action', { type: L.canCheck ? 'check' : 'call' });
      }, 5);
    });
    s.on('connect', () => res(b));
  });
}
async function scenario(label, street) {
  const a = await bot('Sergio', street), b = await bot('Marco', null);
  const code = await new Promise(r => a.s.emit('create', { name: 'Sergio', token: a.token, settings: {} }, x => r(x.code)));
  await new Promise(r => b.s.emit('join', { code, name: 'Marco', token: b.token }, r));
  a.s.emit('start');
  let hiddenBefore = true, revealedAt = null;
  for (let i = 0; i < 600; i++) {
    await sleep(20);
    const st = b.state, ser = st.seats.find(p => p && p.name === 'Sergio');
    if (!ser || st.handNo !== 1) continue;
    const visible = ser.cards.length === 2 && ser.cards[0] !== '??';
    if (visible && revealedAt === null) revealedAt = { board: st.board.length, phase: st.phase };
    if (visible && st.board.length < street && st.phase !== 'showdown') hiddenBefore = false;
    if (st.phase === 'showdown') break;
  }
  console.log(`${label}: carte coperte prima dell'all-in: ${hiddenBefore ? 'sì' : 'NO'} | scoperte quando le carte comuni erano ${revealedAt && revealedAt.board} (${revealedAt && revealedAt.phase})`);
  assert(hiddenBefore && revealedAt);
  if (street < 5) assert(revealedAt.board < 5 && revealedAt.phase !== 'showdown', 'scoperte prima della fine');
  a.s.close(); b.s.close();
}
(async () => {
  await scenario('All-in prima del flop', 0);
  await scenario('All-in al flop', 3);
  await scenario('All-in al turn', 4);
  await scenario('All-in al river', 5);
  console.log('TUTTO OK'); process.exit(0);
})().catch(e => { console.error('ERRORE', e.message); process.exit(1); });
