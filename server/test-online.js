// Collaudo online: 5 bot si collegano al server, creano/entrano nel tavolo, giocano e chattano
const { io } = require('socket.io-client');
const URL = process.env.URL || 'http://localhost:3000';
const N = 5, HANDS = 40;
const bots = [];
let code = null, done = false;

function mk(i) {
  return new Promise(res => {
    const s = io(URL, { transports: ['websocket'], forceNew: true });
    const b = { s, name: 'Bot' + i, token: 'tok' + i + Date.now(), state: null, chats: 0 };
    s.on('state', st => {
      b.state = st;
      if (st.legal && !b.pending) {
        b.pending = true;
        setTimeout(() => {
          b.pending = false;
          const L = b.state.legal; if (!L) return;
          const r = Math.random();
          if (L.canRaise && r < 0.15) s.emit('action', { type: 'raise', amount: L.minTo + Math.floor(Math.random() * 3) * b.state.bb });
          else if (!L.canCheck && r < 0.25) s.emit('action', { type: 'fold' });
          else s.emit('action', { type: L.canCheck ? 'check' : 'call' });
        }, 5);
      }
      if (st.seats[st.you] && st.seats[st.you].stack === 0) s.emit('rebuy');
    });
    s.on('chat', () => b.chats++);
    s.on('connect', () => res(b));
    bots.push(b);
  });
}

(async () => {
  const host = await mk(0);
  code = await new Promise(r => host.s.emit('create', { name: host.name, token: host.token, settings: { stack: 500, bb: 20, maxSeats: 6 } }, a => r(a.code)));
  console.log('Tavolo creato:', code);
  for (let i = 1; i < N; i++) {
    const b = await mk(i);
    const a = await new Promise(r => b.s.emit('join', { code, name: b.name, token: b.token }, r));
    if (!a.ok) throw new Error(a.error);
  }
  // nome duplicato e codice sbagliato
  const dup = await mk(9);
  console.log('Nome duplicato:', (await new Promise(r => dup.s.emit('join', { code, name: 'bot1', token: 'x' }, r))).error);
  console.log('Codice errato:', (await new Promise(r => dup.s.emit('join', { code: 'ZZZZZZ', name: 'X', token: 'y' }, r))).error);
  dup.s.close(); bots.pop();

  host.s.emit('chat', 'Ciao a tutti 👋');
  host.s.emit('start');

  // a metà partita: un bot si disconnette e rientra con lo stesso token
  setTimeout(async () => {
    const b = bots[2]; const tok = b.token; b.s.close();
    await new Promise(r => setTimeout(r, 400));
    const s2 = io(URL, { transports: ['websocket'], forceNew: true });
    s2.on('connect', () => s2.emit('join', { code, name: 'ignored', token: tok }, a => console.log('Riconnessione:', a.ok ? 'OK' : a.error)));
    s2.on('state', st => { b.state = st; if (st.legal) s2.emit('action', { type: st.legal.canCheck ? 'check' : 'call' }); });
    b.s = s2;
  }, 1500);

  const start = Date.now();
  const iv = setInterval(() => {
    const st = host.state;
    if (st && st.handNo >= HANDS && st.phase === 'showdown') {
      clearInterval(iv);
      const total = st.seats.filter(Boolean).reduce((a, p) => a + p.stack, 0);
      const bought = st.seats.filter(Boolean).reduce((a, p) => a + p.buyins * st.startStack, 0);
      console.log(`Mani giocate: ${st.handNo} in ${((Date.now() - start) / 1000).toFixed(1)} s`);
      console.log(`Fiches al tavolo ${total} = fiches distribuite ${bought}:`, total === bought ? 'OK' : 'ERRORE');
      console.log('Messaggi chat ricevuti dal bot 3:', bots[3].chats);
      console.log('Esempio stato visto dal bot 1 (carte avversari nascoste):',
        JSON.stringify(bots[1].state.seats.map(p => p && p.cards)));
      bots.forEach(b => b.s.close());
      process.exit(total === bought ? 0 : 1);
    }
    if (Date.now() - start > 240000) { console.log('TIMEOUT', st && st.handNo, st && st.phase); process.exit(1); }
  }, 200);
})();
