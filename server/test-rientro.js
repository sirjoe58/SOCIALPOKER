// Collaudo: chi finisce le fiches rientra con metà delle fiches iniziali, solo fino ai bui scelti (25/50).
// Server: FAST_TEST=1 TEST_MINUTE_MS=100 node server.js   (un livello da 5 minuti = 0,5 s)
const { io } = require('socket.io-client');
const assert = require('assert');
const URL = process.env.URL || 'http://localhost:3000';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const all = [];
function bot(name) {
  return new Promise(res => {
    const s = io(URL, { transports: ['websocket'], forceNew: true });
    const b = { s, name, token: 'rr-' + name + Math.random(), state: null, notes: [], auto: true };
    s.on('state', st => {
      b.state = st;
      if (st.legal && b.auto) setTimeout(() => { const L = b.state && b.state.legal; if (L) s.emit('action', L.canRaise ? { type: 'raise', amount: L.maxTo } : { type: 'call' }); }, 3);
    });
    s.on('notice', t => b.notes.push(t));
    s.on('connect', () => res(b)); all.push(b);
  });
}
const until = async (f, ms = 20000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('tempo scaduto'); await sleep(10); } };
(async () => {
  const a = await bot('Sergio');
  const code = await new Promise(r => a.s.emit('create', { name: 'Sergio', token: a.token, settings: { stack: 1000, bb: 20, levelMinutes: 5, closeBB: 100, rebuyBB: 50 } }, x => r(x.code)));
  const b = await bot('Marco');
  await new Promise(r => b.s.emit('join', { code, name: 'Marco', token: b.token }, r));
  await until(() => a.state);
  assert.strictEqual(a.state.blinds.rebuyBB, 50); assert.strictEqual(a.state.blinds.rebuyAmount, 500);
  a.s.emit('start');
  // registrazione tardiva: 500 fiches in meno
  const t = await bot('Tardi'); t.auto = false;
  await new Promise(r => t.s.emit('join', { code, name: 'Tardi', token: t.token }, r));
  await until(() => t.state && t.state.you >= 0);
  console.log('Registrazione tardiva con 1000 fiches iniziali:', t.state.seats[t.state.you].stack, 'fiches, saldo', t.state.seats[t.state.you].net);
  assert.strictEqual(t.state.seats[t.state.you].stack, 500); assert.strictEqual(t.state.seats[t.state.you].net, 0);
  t.s.emit('leave', { exit: true }); await sleep(100);
  // tutti all-in: qualcuno finisce le fiches subito
  const broke = () => all.find(x => x.state && x.state.you >= 0 && x.state.seats[x.state.you].stack === 0 && x.state.phase === 'showdown');
  await until(() => broke());
  const p = broke(); p.auto = false;
  assert(p.state.blinds.rebuyOpen, 'ai primi bui il rientro è aperto');
  p.s.emit('rebuy'); await until(() => p.state.seats[p.state.you].stack === 500);
  const me = p.state.seats[p.state.you];
  console.log(`${p.name} finisce le fiches e rientra con ${me.stack} (metà di 1000); saldo della serata ${me.net}, rientri ${me.buyins - 1}`);
  assert.strictEqual(me.net, 500 - 1500); assert.strictEqual(me.buyins, 2);
  // si smette di giocare forte: i bui salgono oltre 25/50
  all.forEach(x => { x.auto = false; x.s.emit('sitout', false); });
  all.forEach(x => x.s.removeAllListeners('state'));
  all.forEach(x => x.s.on('state', st => { x.state = st; if (st.legal) setTimeout(() => { const L = x.state.legal; if (L) x.s.emit('action', { type: L.canCheck ? 'check' : 'fold' }); }, 3); }));
  await until(() => a.state.bb > 50, 30000);
  console.log(`Bui ${a.state.sb}/${a.state.bb}: rientro aperto?`, a.state.blinds.rebuyOpen);
  assert(!a.state.blinds.rebuyOpen);
  // rientro chiuso: chi finisce le fiches non può più rientrare
  const n = p.notes.length; p.s.emit('rebuy'); await sleep(300);
  console.log('Richiesta di rientro dopo i bui 25/50:', p.notes[n] || '(nessun avviso: aveva ancora fiches)');
  // tavolo senza rientri
  const c = await bot('Elena');
  await new Promise(r => c.s.emit('create', { name: 'Elena', token: c.token, settings: { rebuyBB: 0 } }, r)); await until(() => c.state);
  assert.strictEqual(c.state.blinds.rebuy, false); console.log('Tavolo senza rientri: OK');
  all.forEach(x => x.s.close()); console.log('TUTTO OK'); process.exit(0);
})().catch(e => { console.error('ERRORE', e.stack); process.exit(1); });
