// Collaudo: bui crescenti, iscrizioni tardive fino a 50/100, nuova partita, chiusura tavolo.
// Avviare il server con: FAST_TEST=1 TEST_MINUTE_MS=1000 node server.js  (1 minuto = 1 secondo)
const { io } = require('socket.io-client');
const assert = require('assert');
const URL = process.env.URL || 'http://localhost:3000';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const bots = [];

function bot(name) {
  return new Promise(res => {
    const s = io(URL, { transports: ['websocket'], forceNew: true });
    const b = { s, name, token: 'tok-' + name + Date.now(), state: null, closed: false };
    s.on('state', st => {
      b.state = st;
      if (st.legal) setTimeout(() => { const L = b.state.legal; if (L) s.emit('action', { type: L.canCheck ? 'check' : 'call' }); }, 5);
    });
    s.on('closed', () => { b.closed = true; });
    s.on('connect', () => res(b));
    bots.push(b);
  });
}
const join = (b, code) => new Promise(r => b.s.emit('join', { code, name: b.name, token: b.token, avatar: 3 }, r));

(async () => {
  const host = await bot('Sergio');
  const code = await new Promise(r => host.s.emit('create', { name: 'Sergio', token: host.token,
    settings: { stack: 1000, bb: 20, maxSeats: 11, levelMinutes: 15, closeBB: 100 } }, a => r(a.code)));
  const b2 = await bot('Marco'); assert((await join(b2, code)).ok);
  host.s.emit('start');
  await sleep(500);
  assert.strictEqual(host.state.bb, 20); assert(host.state.blinds.regOpen);
  console.log('Partenza in 2, bui', host.state.sb + '/' + host.state.bb);

  // ingressi tardivi mentre i bui salgono (ogni livello = 15 s)
  const joins = [];
  for (const [t, name] of [[8, 'Luca'], [20, 'Giulia'], [35, 'Paolo'], [50, 'Anna']]) {
    while ((Date.now() - host.state.now) < 0) await sleep(50);
    await sleep(t * 1000 - (joins.length ? joins[joins.length - 1].t * 1000 : 0));
    const b = await bot(name); const r = await join(b, code);
    joins.push({ t, name, ok: r.ok, bb: host.state.bb });
    console.log(`  t=${t}s ${name}: ${r.ok ? 'entrato' : 'rifiutato'} (bui in gioco ${host.state.sb}/${host.state.bb})`);
    assert(r.ok, name + ' doveva entrare');
  }
  // dopo 63 s i bui superano 50/100: iscrizioni chiuse
  await sleep(16000);
  console.log('  bui ora', host.state.sb + '/' + host.state.bb, '- iscrizioni', host.state.blinds.regOpen ? 'aperte' : 'chiuse');
  assert(host.state.bb > 100, 'i bui dovevano superare 100');
  const late = await bot('Rita'); const r = await join(late, code);
  console.log('  Rita (in ritardo):', r.ok ? 'entrata' : 'rifiutata - ' + r.error);
  assert(!r.ok || r.spectator);
  const seated = host.state.seats.filter(Boolean).length, spect = host.state.spectators.length;
  assert.strictEqual(seated + spect, 6); console.log('  giocatori seduti:', seated, '+ spettatori (fiches finite):', spect);
  // riconnessione di chi è già seduto: deve funzionare anche a iscrizioni chiuse
  const anna = bots.find(b => b.name === 'Anna'); anna.s.close(); await sleep(300);
  const anna2 = io(URL, { transports: ['websocket'], forceNew: true });
  const rr = await new Promise(res => anna2.on('connect', () => anna2.emit('join', { code, name: 'Anna', token: anna.token }, res)));
  assert(rr.ok); console.log('  Anna si riconnette a iscrizioni chiuse: OK');
  anna2.on('state', st => { if (st.legal) anna2.emit('action', { type: st.legal.canCheck ? 'check' : 'call' }); });

  // conservazione delle fiches
  const tot = host.state.seats.filter(Boolean).reduce((a, p) => a + p.stack + p.bet, 0) ;
  // nuova partita
  host.s.emit('newGame');
  for (let i = 0; i < 100 && host.state.started; i++) await sleep(100);
  assert(!host.state.started, 'dopo Nuova partita si torna in attesa');
  assert(host.state.seats.filter(Boolean).every(p => p.stack === 1000 && p.buyins === 1));
  assert.strictEqual(host.state.bb, 20);
  assert(host.state.blinds.regOpen);
  console.log('Nuova partita: fiches azzerate a 1000, bui di nuovo 10/20, iscrizioni riaperte: OK');
  const r2 = await join(late, code); assert(r2.ok); console.log('  Rita ora entra:', r2.ok ? 'OK' : r2.error);

  // chiusura del tavolo
  host.s.emit('closeTable'); await sleep(400);
  assert(b2.closed, 'gli altri ricevono la chiusura');
  const r3 = await join(await bot('Bruno'), code);
  assert(!r3.ok); console.log('Chiudi il tavolo: tutti avvisati, il codice non vale più: OK');
  bots.forEach(b => b.s.close()); anna2.close();
  process.exit(0);
})().catch(e => { console.error('ERRORE', e.message); process.exit(1); });
