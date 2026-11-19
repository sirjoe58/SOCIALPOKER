// Collaudo: oggetti da lanciare agli avversari e registrazione tardiva (selezionabile) al tavolo veloce.
// Avviare il server con: FAST_TEST=1 node server.js
const { io } = require('socket.io-client');
const assert = require('assert');
const URL = process.env.URL || 'http://localhost:3000';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const all = [];
function bot(name) {
  return new Promise(res => {
    const s = io(URL, { transports: ['websocket'], forceNew: true });
    const b = { s, name, token: 'tk-' + name + Math.random(), state: null, throws: [], notices: [] };
    s.on('state', st => { b.state = st; if (st.legal) setTimeout(() => { const L = b.state && b.state.legal; if (L) s.emit('action', { type: L.canCheck ? 'check' : 'call' }); }, 3); });
    s.on('throw', t => b.throws.push(t));
    s.on('notice', t => b.notices.push(t));
    s.on('connect', () => res(b));
    all.push(b);
  });
}
const join = (b, code) => new Promise(r => b.s.emit('join', { code, name: b.name, token: b.token, avatar: 5 }, r));
const create = (b, settings) => new Promise(r => b.s.emit('create', { name: b.name, token: b.token, avatar: 5, settings }, a => r(a.code)));

(async () => {
  // ---------- registrazione tardiva al tavolo veloce ----------
  const h = await bot('Sergio');
  const code = await create(h, { mode: 'fast', stack: 1000, bb: 20, closeLevels: 2 });
  await sleep(200);
  assert.strictEqual(h.state.blinds.fast, true);
  assert.strictEqual(h.state.blinds.closeBB, 40 * 1, 'primi 2 livelli (10/20 e 20/40): iscrizioni aperte fino ai bui 20/40');
  assert.strictEqual(h.state.blinds.lateMinutes, 10);
  const a = await bot('Marco'); assert((await join(a, code)).ok);
  h.s.emit('start'); await sleep(300);
  const late = await bot('Bruno'); const rl = await join(late, code);
  assert(rl.ok && !rl.spectator, 'ingresso tardivo accettato ai primi bui');
  await sleep(200);
  const seat = late.state.seats.find(p => p && p.name === 'Bruno');
  assert.strictEqual(late.state.blinds.lateStack, 500, 'chi entra tardi ha 500 fiches in meno');
  assert(seat && seat.stack > 0, 'chi entra tardi è seduto al tavolo con delle fiches');
  console.log('Tavolo veloce con registrazione tardiva: ingresso a partita iniziata OK (500 fiches)');

  // ---------- senza la scelta: come prima, nessun ingresso tardivo ----------
  const h2 = await bot('Elena');
  const code2 = await create(h2, { mode: 'fast', stack: 1000, bb: 20 });
  await sleep(200);
  assert.strictEqual(h2.state.blinds.closeBB, -1);
  const a2 = await bot('Gino'); assert((await join(a2, code2)).ok);
  h2.s.emit('start'); await sleep(300);
  const late2 = await bot('Franco'); const rl2 = await join(late2, code2);
  assert(!rl2.ok || rl2.spectator, 'senza registrazione tardiva si guarda soltanto');
  console.log('Tavolo veloce senza registrazione tardiva: come prima OK');

  // ---------- lancio di oggetti ----------
  const iA = h.state.seats.findIndex(p => p && p.name === 'Sergio'), iB = h.state.seats.findIndex(p => p && p.name === 'Marco');
  h.s.emit('throw', { to: iB, item: 'pomodoro' }); await sleep(200);
  assert.strictEqual(a.throws.length, 1); assert.strictEqual(h.throws.length, 1);
  assert.deepStrictEqual([a.throws[0].from, a.throws[0].to, a.throws[0].item], [iA, iB, 'pomodoro']);
  console.log('Lancio di un pomodoro: ricevuto da tutti OK');
  for (const item of ['bomba', 'mitra', 'dinamite']) {              // le armi arrivano a tutti come gli altri oggetti
    await sleep(1600); const n = a.throws.length;
    h.s.emit('throw', { to: iB, item }); await sleep(200);
    assert.strictEqual(a.throws.length, n + 1, item + ' ricevuta da tutti');
    assert.strictEqual(a.throws[n].item, item);
  }
  await sleep(1600); const base = a.throws.length;
  h.s.emit('throw', { to: iB, item: 'uovo' }); await sleep(200);
  assert.strictEqual(a.throws.length, base + 1); const afterEgg = a.throws.length;
  h.s.emit('throw', { to: iB, item: 'uovo' }); await sleep(200);
  assert.strictEqual(a.throws.length, afterEgg, 'troppo presto: ignorato'); assert(h.notices.length >= 1);
  await sleep(1500);
  await sleep(1600);
  h.s.emit('throw', { to: iA, item: 'uovo' }); await sleep(200);
  assert.strictEqual(a.throws.length, afterEgg, 'non si lancia a se stessi');
  h.s.emit('throw', { to: iB, item: 'bomba-atomica' }); await sleep(200);
  assert.strictEqual(a.throws.length, afterEgg, 'oggetto non previsto: ignorato');
  const spec = await bot('Guido'); await new Promise(r => spec.s.emit('join', { code, name: 'Guido', token: spec.token, watch: true }, r)); await sleep(200);
  spec.s.emit('throw', { to: iB, item: 'torta' }); await sleep(200);
  assert.strictEqual(a.throws.length, afterEgg, 'gli spettatori non lanciano');
  console.log('Limiti (frequenza, se stessi, oggetti non validi, spettatori) OK');
  all.forEach(b => b.s.close());
  console.log('TUTTO OK');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
