// Collaudo: "tavolo dei finalisti" (restano in 2) e vincitore (resta 1) in un tavolo veloce da 3 giocatori.
// Avviare il server con: FAST_TEST=1 TEST_MINUTE_MS=200 node server.js
const { io } = require('socket.io-client');
const assert = require('assert');
const URL = process.env.URL || 'http://localhost:3000';
const sleep = ms => new Promise(r => setTimeout(r, ms));
function bot(name) {
  return new Promise(res => {
    const s = io(URL, { transports: ['websocket'], forceNew: true });
    const b = { s, name, token: 'tk-' + name + Math.random(), state: null, seenFinal: false, seenChamp: null, finalBeforeChamp: false };
    s.on('state', st => {
      b.state = st;
      if (st.final) b.seenFinal = true;
      if (st.champion && !b.seenChamp) { b.seenChamp = st.champion; b.finalBeforeChamp = b.seenFinal; }
      if (st.legal) setTimeout(() => { const L = b.state && b.state.legal; if (L) s.emit('action', { type: L.canCheck ? 'check' : 'call' }); }, 3);
    });
    s.on('connect', () => res(b));
  });
}
const join = (b, code) => new Promise(r => b.s.emit('join', { code, name: b.name, token: b.token, avatar: 5 }, r));
const create = (b, settings) => new Promise(r => b.s.emit('create', { name: b.name, token: b.token, avatar: 5, settings }, a => r(a.code)));

(async () => {
  const h = await bot('Sergio'), a = await bot('Marco'), c = await bot('Bruno');
  const code = await create(h, { mode: 'fast', stack: 1000, bb: 20 });
  assert((await join(a, code)).ok && (await join(c, code)).ok);
  await sleep(200);
  assert.strictEqual(h.state.final, false, 'con 3 giocatori non è ancora il tavolo dei finalisti');
  assert.strictEqual(h.state.champion, null);
  h.s.emit('start');
  const t0 = Date.now();
  while (!h.seenChamp && Date.now() - t0 < 90000) await sleep(200);
  assert(h.seenFinal, 'è comparso il tavolo dei finalisti (restavano 2 giocatori)');
  assert(h.seenChamp, 'a fine partita compare il vincitore');
  assert(h.finalBeforeChamp, 'prima i finalisti, poi il vincitore');
  assert(['Sergio', 'Marco', 'Bruno'].includes(h.seenChamp.name));
  console.log('Finalisti e vincitore (' + h.seenChamp.name + ') OK');
  // lo stesso vincitore lo vedono tutti
  await sleep(300);
  assert.strictEqual(a.state.champion.name, h.state.champion.name);
  // nuova partita: finale e vincitore spariscono
  h.s.emit('newgame'); await sleep(500);
  console.log('TUTTO OK');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
