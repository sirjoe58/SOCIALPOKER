// Collaudo: espulsione di chi resta fermo, uscita e rientro da spettatore, organizzatore spettatore, vice organizzatore.
// Server: FAST_TEST=1 TEST_TURN_S=1 node server.js
const { io } = require('socket.io-client');
const assert = require('assert');
const URL = process.env.URL || 'http://localhost:3000';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const all = [];
function bot(name, mode = 'call', token) {
  return new Promise(res => {
    const s = io(URL, { transports: ['websocket'], forceNew: true });
    const b = { s, name, token: token || 'sp-' + name + Math.random(), state: null, mode, notes: [], kicked: false };
    s.on('state', st => {
      b.state = st;
      if (st.legal && b.mode !== 'idle') setTimeout(() => {
        const L = b.state && b.state.legal; if (!L) return;
        s.emit('action', { type: L.canCheck ? 'check' : (b.mode === 'fold' ? 'fold' : 'call') });
      }, 3);
    });
    s.on('notice', t => b.notes.push(t));
    s.on('kicked', () => { b.kicked = true; });
    s.on('closed', () => { b.closed = true; });
    s.on('connect', () => res(b));
    all.push(b);
  });
}
const join = (b, code, watch) => new Promise(r => b.s.emit('join', { code, name: b.name, token: b.token, avatar: 5, watch }, r));
const emit = (b, ev, data) => new Promise(r => b.s.emit(ev, data, r));
const until = async (f, ms = 20000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('tempo scaduto'); await sleep(20); } };
const seatOf = (st, n) => st.seats.find(p => p && p.name === n);
(async () => {
  const h = await bot('Sergio', 'fold');
  const code = await new Promise(r => h.s.emit('create', { name: 'Sergio', token: h.token, settings: { levelMinutes: 15, closeBB: 100, rebuy: true } }, a => r(a.code)));
  const m = await bot('Marco', 'fold'); await join(m, code);
  const l = await bot('Luca', 'idle'); await join(l, code);
  h.s.emit('start');
  // 1) Luca non gioca e non è in sit-out: dopo più di 3 mani esce dal tavolo
  await until(() => h.state && h.state.started && !seatOf(h.state, 'Luca') && h.state.spectators.some(x => x.name === 'Luca'), 60000);
  console.log('1) Luca fermo per più di 3 mani: fuori dal tavolo, ora spettatore. Avvisi:', l.notes.length);
  assert(l.state.you === -1 && l.state.spectator);
  await until(() => l.state.canSit);
  const sat = await emit(l, 'sit'); assert(sat.ok, sat.error);
  await sleep(100); const ls = seatOf(h.state, 'Luca'); assert(ls && ls.stack > 0);
  console.log('   Luca torna a sedersi con le sue fiches:', ls.stack);
  l.mode = 'call';
  // 2) Marco esce, chiude il browser e rientra a guardare
  m.s.emit('leave', { exit: true }); await sleep(150); m.s.close();
  assert(!seatOf(h.state, 'Marco'));
  const m2 = await bot('Marco', 'fold', m.token);
  const back = await join(m2, code, true); assert(back.ok && back.spectator, JSON.stringify(back));
  await until(() => m2.state && m2.state.spectator);
  console.log('2) Marco esce, chiude il browser e rientra a guardare: OK');
  // 3) Sergio si alza e resta organizzatore anche da spettatore
  h.s.emit('leave', { exit: false });
  await until(() => h.state.you === -1);
  assert(h.state.host && h.state.perms.includes('kick'));
  console.log('3) Sergio spettatore: è ancora organizzatore, permessi:', h.state.perms.join(','));
  // 4) vice organizzatore: Marco può allontanare e fare nuova partita, ma non chiudere il tavolo
  const z = await bot('Zeno', 'call'); await join(z, code);
  const g = await emit(h, 'deputy', { name: 'Marco', perms: ['kick', 'newGame'] }); assert(g.ok, g.error);
  await until(() => m2.state.perms.length === 2);
  console.log('4) Marco vice con:', m2.state.perms.join(','));
  const noHost = await emit(m2, 'kick', 'Sergio'); assert(!noHost.ok); console.log('   non può allontanare l\'organizzatore:', noHost.error);
  m2.s.emit('closeTable'); await sleep(200); assert(!h.closed); console.log('   non può chiudere il tavolo: OK');
  const k = await emit(m2, 'kick', 'Zeno'); assert(k.ok && (await until(() => z.kicked), true)); console.log('   allontana Zeno: OK');
  const zb = await bot('Zeno', 'call', z.token); const zr = await join(zb, code); assert(!zr.ok);
  // un estraneo senza permessi non può nulla
  const lk = await emit(l, 'kick', 'Marco'); assert(!lk.ok);
  // revoca
  await emit(h, 'deputy', { name: '' }); await until(() => m2.state.perms.length === 0);
  const k2 = await emit(m2, 'kick', 'Luca'); assert(!k2.ok); console.log('   permessi tolti: Marco non può più allontanare');
  // 5) l'organizzatore spettatore chiude il tavolo
  h.s.emit('closeTable'); await until(() => l.closed && m2.closed);
  console.log('5) Sergio da spettatore chiude il tavolo: OK');
  all.forEach(b => b.s.close()); console.log('TUTTO OK'); process.exit(0);
})().catch(e => { console.error('ERRORE', e.stack); process.exit(1); });
