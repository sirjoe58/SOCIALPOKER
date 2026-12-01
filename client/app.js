/* Poker tra Amici — client (SOCIALPOKER) */
(() => {
  const $ = id => document.getElementById(id);
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
    del(k) { try { localStorage.removeItem(k); } catch {} },
  };
  const fmt = n => Number(n).toLocaleString('it-IT');
  const Sfx = window.Sfx;

  // ---------- identità e server ----------
  let token = store.get('pta_token');
  if (!token) { token = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); store.set('pta_token', token); }
  const packaged = location.protocol === 'file:' || !!window.Capacitor || /^(capacitor|app):/.test(location.protocol);
  const serverUrl = () => packaged ? store.get('pta_server', window.DEFAULT_SERVER || '') : location.origin;
  if (packaged) $('showServer').hidden = false;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (ios && !standalone && !packaged) $('iosTip').hidden = false;

  $('appVersion').textContent = 'Versione ' + (window.APP_VERSION || '?');
  $('name').value = store.get('pta_name', '');
  const qs = new URLSearchParams(location.search);
  if (qs.get('t')) $('code').value = qs.get('t').toUpperCase();

  let socket = null, S = null, roomCode = store.get('pta_room', ''), clockOffset = 0;
  let prevBoard = 0, prevMyCards = '', prevTurn = false, unread = 0, prevSeq = -1, prevHand = 0, lastTick = 0;

  // ---------- temi ----------
  const FELTS = {
    verde: ['Verde classico', '#2e8b57', '#14532d'], blu: ['Blu notte', '#2a63ad', '#0e2a52'],
    bordeaux: ['Bordeaux', '#8c2a3a', '#420d18'], viola: ['Viola', '#64399a', '#28123f'],
    rosso: ['Rosso', '#b0282d', '#520d10'], petrolio: ['Petrolio', '#16767c', '#07363a'],
    grafite: ['Grafite', '#4a4f57', '#16181b'], oro: ['Sabbia', '#a68a4e', '#4d3a17'],
  };
  const ENVS = {
    sala: ['Classico', 'radial-gradient(ellipse 90% 70% at 50% 40%, #f8eed4 0%, #f3e7c9 55%, #e4d3a8 100%)'],
    royal: ['Royal', 'radial-gradient(ellipse 85% 50% at 50% 0%, rgba(212,32,47,.38), transparent 70%), radial-gradient(ellipse 90% 70% at 50% 42%, #2a0a10 0%, #12060a 56%, #050203 100%), repeating-linear-gradient(45deg, rgba(255,255,255,.018) 0 2px, transparent 2px 24px)'],
    tramonto: ['Tramonto', 'radial-gradient(ellipse 70% 45% at 50% 100%, rgba(255,214,120,.55), transparent 70%), linear-gradient(180deg, #ff9966 0%, #ff6f91 48%, #845ec2 100%)'],
    spiaggia: ['Spiaggia', 'radial-gradient(circle at 85% 12%, #fff6c9 0 40px, rgba(255,246,201,.35) 41px 70px, transparent 71px), linear-gradient(180deg, #5ec4f2 0%, #a9e3fa 42%, #7fd1d8 58%, #f2dca6 72%, #e6c27f 100%)'],
    cielo: ['Cielo', 'radial-gradient(ellipse 30% 9% at 20% 18%, rgba(255,255,255,.9), transparent 70%), radial-gradient(ellipse 35% 10% at 78% 30%, rgba(255,255,255,.8), transparent 70%), linear-gradient(180deg, #4aa8f0 0%, #8fd0ff 55%, #d6f0ff 100%)'],
    giardino: ['Giardino', 'radial-gradient(circle at 15% 85%, #ffd6e7 0 5px, transparent 6px) 0 0/90px 90px, radial-gradient(circle at 60% 40%, #fff3a6 0 4px, transparent 5px) 0 0/110px 110px, linear-gradient(180deg, #9be08f 0%, #5fb85d 60%, #3f8f45 100%)'],
    festa: ['Festa', 'radial-gradient(circle at 20% 30%, #ffd166 0 5px, transparent 6px) 0 0/120px 120px, radial-gradient(circle at 70% 60%, #ef476f 0 4px, transparent 5px) 0 0/140px 140px, radial-gradient(circle at 40% 80%, #06d6a0 0 4px, transparent 5px) 0 0/100px 100px, radial-gradient(circle at 85% 15%, #4cc9f0 0 4px, transparent 5px) 0 0/130px 130px, linear-gradient(160deg, #3a2a9e 0%, #7b3fe4 50%, #d64fa8 100%)'],
    lilla: ['Lilla', 'linear-gradient(160deg, #f3d9ff 0%, #c9a7f2 50%, #8f7ad6 100%)'],
    lounge: ['Sala lounge', 'radial-gradient(ellipse 90% 70% at 50% 40%, #3a2a1f 0%, #1a120c 60%, #0b0806 100%)'],
    notte: ['Notte blu', 'radial-gradient(ellipse 90% 70% at 50% 35%, #1c2a4a 0%, #0c1426 55%, #05080f 100%), radial-gradient(circle at 20% 20%, #fff 0 1px, transparent 1.5px) 0 0/90px 90px'],
    legno: ['Legno', 'radial-gradient(ellipse 80% 65% at 50% 42%, rgba(0,0,0,0) 0%, rgba(0,0,0,.65) 100%), repeating-linear-gradient(90deg, #5a3a22 0 38px, #4e321d 38px 40px, #634127 40px 78px, #4a2f1b 78px 80px)'],
    velluto: ['Velluto rosso', 'radial-gradient(ellipse 85% 65% at 50% 40%, #5c1520 0%, #2b0910 60%, #120306 100%), repeating-radial-gradient(circle at 50% 50%, rgba(255,255,255,.025) 0 2px, transparent 2px 6px)'],
    grafite: ['Grafite', 'radial-gradient(ellipse 85% 65% at 50% 40%, #33363b 0%, #1a1c1f 60%, #0b0c0d 100%)'],
    smeraldo: ['Smeraldo', 'radial-gradient(ellipse 85% 65% at 50% 40%, #1d4a3c 0%, #0d2620 60%, #05110e 100%)'],
  };
  // scelte personali (valgono solo su questo dispositivo); 'foto' = una tua immagine
  let felt = store.get('pta_felt', 'verde'), env = store.get('pta_env', 'sala');
  const photos = { felt: store.get('pta_feltimg', ''), env: store.get('pta_envimg', '') };
  const imgUrl = u => !u ? '' : /^data:/.test(u) ? u : serverUrl() + u;
  let themeShown = '';
  function applyTheme() {
    // se l'organizzatore ha scelto l'aspetto per tutti, vale il suo
    const T = (S && S.theme) || { felt, env, feltImg: photos.felt, envImg: photos.env };
    const key = JSON.stringify([T.felt, T.env, T.feltImg && T.feltImg.slice(0, 80), T.envImg && T.envImg.slice(0, 80), T.feltImg && T.feltImg.length, T.envImg && T.envImg.length]);
    const r = document.documentElement.style;
    if (key !== themeShown) {
      themeShown = key;
      if (T.felt === 'foto' && T.feltImg) {
        r.setProperty('--felt-a', '#2c3a33'); r.setProperty('--felt-b', '#121a16');
        r.setProperty('--felt-bg', `linear-gradient(rgba(0,0,0,.3), rgba(0,0,0,.3)), url("${imgUrl(T.feltImg)}") center / cover no-repeat`);
      } else {
        const f = FELTS[T.felt] || FELTS.verde;
        r.setProperty('--felt-a', f[1]); r.setProperty('--felt-b', f[2]); r.removeProperty('--felt-bg');
      }
      if (T.env === 'foto' && T.envImg) r.setProperty('--env', `linear-gradient(rgba(0,0,0,.18), rgba(0,0,0,.18)), url("${imgUrl(T.envImg)}") center / cover no-repeat`);
      else r.setProperty('--env', (ENVS[T.env] || ENVS.sala)[1]);
    }
    document.documentElement.classList.toggle('envphoto', !!(T.env === 'foto' && T.envImg));
    document.querySelectorAll('#feltSwatches .swatch').forEach(b => b.classList.toggle('on', b.dataset.k === felt));
    document.querySelectorAll('#envSwatches .swatch').forEach(b => b.classList.toggle('on', b.dataset.k === env));
    ['felt', 'env'].forEach(k => { const i = document.querySelector(`#${k}Swatches .swatch[data-k="foto"] i`); if (i) i.style.background = photos[k] ? `url("${photos[k]}") center / cover` : ''; });
    renderLookRoom();
  }
  function swatch(k, label, bg, onPick) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'swatch'; b.dataset.k = k;
    const i = document.createElement('i'); i.style.background = bg; b.append(i, document.createTextNode(label));
    b.onclick = () => { onPick(k); Sfx.click(); }; return b;
  }
  Object.entries(FELTS).forEach(([k, [l, a, z]]) => $('feltSwatches').appendChild(swatch(k, l,
    `radial-gradient(ellipse at 50% 40%, ${a}, ${z})`, k => { felt = k; store.set('pta_felt', k); lookChanged(); })));
  Object.entries(ENVS).forEach(([k, [l, bg]]) => $('envSwatches').appendChild(swatch(k, l, bg,
    k => { env = k; store.set('pta_env', k); lookChanged(); })));
  // la tua foto o immagine: per il panno del tavolo e per lo sfondo
  async function shrinkImage(file, max) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
      let k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      for (let q = 0.82, n = 0; n < 6; n++) {
        const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        const d = cv.toDataURL('image/jpeg', q);
        if (d.length < 900000) return d;
        k *= 0.8; q = Math.max(0.6, q - 0.06);
      }
    } finally { URL.revokeObjectURL(url); }
    throw new Error('troppo grande');
  }
  // aspetto scelto da me, da mandare a tutti (se sono l'organizzatore)
  function lookData() {
    const data = { felt: felt === 'foto' && !photos.felt ? 'verde' : felt, env: env === 'foto' && !photos.env ? 'tramonto' : env };
    if (data.felt === 'foto') data.feltImg = photos.felt;
    if (data.env === 'foto') data.envImg = photos.env;
    return data;
  }
  // ho cambiato colore/foto: se l'organizzatore aveva già imposto un aspetto per tutti, quello vinceva sulla mia scelta (e la foto sembrava «non applicata»)
  // → l'organizzatore aggiorna l'aspetto per tutti, gli altri vengono avvisati. Ritorna true se ha dato lui un messaggio.
  function lookChanged() {
    applyTheme();
    if (!(S && S.theme)) return false;
    if (S.perms && S.perms.includes('look')) {
      socket.emit('theme', lookData(), res => toast(res && res.ok ? 'Ora tutti vedono il tuo tavolo' : (res && res.error) || 'Operazione non riuscita'));
    } else toast('L\'organizzatore ha scelto l\'aspetto per tutti: la tua scelta varrà quando lascerà scegliere a ognuno.');
    return true;
  }
  function photoSwatch(kind) {
    const b = document.createElement('label'); b.className = 'swatch photo'; b.dataset.k = 'foto';
    const i = document.createElement('i'); const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.hidden = true;
    b.append(i, document.createTextNode('📷 La tua foto'), inp);
    b.addEventListener('click', e => { if (photos[kind] && e.target !== inp && !e.altKey) { e.preventDefault(); choosePhoto(kind, b, inp); } });
    inp.addEventListener('change', async () => {
      const f = inp.files && inp.files[0]; inp.value = ''; if (!f) return;
      try {
        const d = await shrinkImage(f, kind === 'env' ? 1600 : 1200);
        photos[kind] = d; store.set(kind === 'env' ? 'pta_envimg' : 'pta_feltimg', d);
        if (kind === 'env') { env = 'foto'; store.set('pta_env', 'foto'); } else { felt = 'foto'; store.set('pta_felt', 'foto'); }
        if (!lookChanged()) toast(kind === 'env' ? 'Foto impostata come sfondo' : 'Foto impostata sul tavolo'); Sfx.click();
      } catch { toast('Non riesco a usare questa immagine: prova con una foto JPG o PNG.'); }
    });
    return b;
  }
  // se la foto c'è già: un tocco la usa, «Cambia foto» ne sceglie un'altra
  function choosePhoto(kind, b, inp) {
    const isOn = (kind === 'env' ? env : felt) === 'foto';
    if (!isOn) { if (kind === 'env') { env = 'foto'; store.set('pta_env', 'foto'); } else { felt = 'foto'; store.set('pta_felt', 'foto'); } lookChanged(); Sfx.click(); }
    else inp.click();
  }
  $('feltSwatches').appendChild(photoSwatch('felt'));
  $('envSwatches').appendChild(photoSwatch('env'));
  // l'organizzatore (o chi ha il permesso) può dare a tutti il suo aspetto del tavolo
  function renderLookRoom() {
    const box = $('lookRoom'); if (!box) return;
    const can = !!(S && S.perms && S.perms.includes('look'));
    const imposed = !!(S && S.theme);
    box.hidden = !S;
    $('lookRoomNote').textContent = imposed
      ? (can ? 'Ora tutti al tavolo vedono l\'aspetto che hai scelto per loro.' : 'L\'organizzatore ha scelto l\'aspetto del tavolo per tutti: le tue scelte torneranno a valere quando lascerà scegliere a ognuno.')
      : (can ? 'Ognuno vede i colori che ha scelto. Puoi far vedere a tutti il tuo tavolo e il tuo sfondo (anche le tue foto).' : 'Le tue scelte valgono solo sul tuo dispositivo.');
    $('lookRoomSet').hidden = !can; $('lookRoomFree').hidden = !(can && imposed);
  }
  $('lookRoomSet').addEventListener('click', () => {
    toast('Invio l\'aspetto del tavolo…');
    socket.emit('theme', lookData(), res => toast(res && res.ok ? 'Ora tutti vedono il tuo tavolo' : (res && res.error) || 'Operazione non riuscita'));
  });
  $('lookRoomFree').addEventListener('click', () => socket.emit('theme', null, res => toast(res && res.ok ? 'Ognuno torna a scegliere i suoi colori' : (res && res.error) || 'Operazione non riuscita')));
  applyTheme();

  // ---------- suoni ----------
  function updSound() {
    $('soundBtn').textContent = Sfx.enabled ? '🔊' : '🔇';
    $('soundToggle').textContent = Sfx.enabled ? 'Suoni attivi' : 'Suoni spenti';
    $('soundVol').value = Math.round(Sfx.volume * 100);
  }
  $('soundBtn').onclick = () => { Sfx.setEnabled(!Sfx.enabled); updSound(); if (Sfx.enabled) Sfx.turn(); };
  const updCol4 = () => { const on = store.get('pta_4col', '0') === '1'; document.documentElement.classList.toggle('col4', on); $('col4Toggle').textContent = 'Mazzo a 4 colori: ' + (on ? 'attivo' : 'spento'); };
  $('col4Toggle').onclick = () => { store.set('pta_4col', store.get('pta_4col', '0') === '1' ? '0' : '1'); updCol4(); Sfx.click(); };
  updCol4();
  const updFx = () => {
    const an = store.get('pta_anim', '1') === '1', th = store.get('pta_thr', '1') === '1';
    document.documentElement.classList.toggle('noanim', !an);
    $('animToggle').textContent = 'Animazioni tavolo: ' + (an ? 'attive' : 'spente'); $('thrToggle').textContent = 'Lanciabili: ' + (th ? 'attivi' : 'spenti');
  };
  $('animToggle').onclick = () => { store.set('pta_anim', store.get('pta_anim', '1') === '1' ? '0' : '1'); updFx(); Sfx.click(); };
  $('thrToggle').onclick = () => { store.set('pta_thr', store.get('pta_thr', '1') === '1' ? '0' : '1'); updFx(); Sfx.click(); };
  updFx();
  // stile del tavolo: Classico (crema e legno) oppure Stars (antracite, targhette scure a pillola, tavolo verde con bordo scuro)
  const updStyle = () => { const st = store.get('pta_style', 'stars') === 'stars'; document.documentElement.classList.toggle('st-stars', st); $('styleToggle').textContent = 'Stile: ' + (st ? 'Stars (scuro)' : 'Classico (crema)'); };
  $('styleToggle').onclick = () => { store.set('pta_style', store.get('pta_style', 'stars') === 'stars' ? 'classico' : 'stars'); updStyle(); Sfx.click(); };
  updStyle();
  $('soundToggle').onclick = () => { Sfx.setEnabled(!Sfx.enabled); updSound(); };
  $('soundVol').oninput = e => Sfx.setVolume(e.target.value / 100);
  $('soundTest').onclick = () => { if (!Sfx.enabled) { Sfx.setEnabled(true); updSound(); } Sfx.demo(); };
  updSound();
  const openLook = () => openSheet('lookSheet');
  $('lookBtn').onclick = openLook; $('homeLook').onclick = openLook;

  // ---------- avatar e giocatori memorizzati ----------
  const AVATARS = 120;
  const avSrc = n => (typeof n === 'string' && n[0] === 'c') ? `${serverUrl()}/avatar/${n.slice(1)}`
    : `avatars/${String(n || 1).padStart(3, '0')}.svg`;
  let myAvatar = store.get('pta_avatar', '');
  if (!/^c[0-9a-f]{12}$/.test(myAvatar)) { myAvatar = +myAvatar; if (!(myAvatar >= 1 && myAvatar <= AVATARS)) { myAvatar = 1 + Math.floor(Math.random() * AVATARS); store.set('pta_avatar', myAvatar); } }
  const avImg = (n, cls) => {
    const i = document.createElement('img'); i.className = 'av ' + (cls || ''); i.src = avSrc(n); i.alt = ''; i.loading = 'lazy';
    i.onerror = () => { i.onerror = null; i.src = avSrc(1); }; return i;
  };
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
      b.onclick = () => { $('name').value = p.name; store.set('pta_name', p.name); setAvatar(p.avatar || myAvatar); renderKnown(); homeErr(); Sfx.click(); };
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
    b.onclick = () => { setAvatar(n, true); closeSheets(); toast('Avatar aggiornato'); Sfx.click(); };
    grid.appendChild(b);
  }
  function openAvatars() {
    grid.querySelectorAll('.av-opt').forEach(b => b.classList.toggle('on', +b.dataset.n === myAvatar));
    $('uploadMsg').textContent = '';
    openSheet('avatarSheet');
    const on = grid.querySelector('.on'); if (on) on.scrollIntoView({ block: 'center' });
  }
  $('avatarBtn').addEventListener('click', openAvatars);
  $('menuAvatar').addEventListener('click', openAvatars);
  // foto personale: ritaglio quadrato al centro, 160 px, JPEG
  $('avatarFile').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    const msg = $('uploadMsg'); msg.textContent = 'Preparo la foto…';
    try {
      const url = URL.createObjectURL(f);
      const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const cv = document.createElement('canvas'); cv.width = cv.height = 160;
      cv.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 3, side, side, 0, 0, 160, 160);
      URL.revokeObjectURL(url);
      let data = cv.toDataURL('image/jpeg', 0.85);
      if (data.length > 55000) data = cv.toDataURL('image/jpeg', 0.65);
      if (!socket || !socket.connected) { msg.textContent = 'Serve la connessione al server per caricare la foto.'; return; }
      msg.textContent = 'Carico la foto…';
      socket.emit('uploadAvatar', data, res => {
        if (!res || !res.ok) { msg.textContent = (res && res.error) || 'Caricamento non riuscito.'; return; }
        setAvatar(res.avatar, true); closeSheets(); toast('Foto impostata come avatar'); Sfx.join();
      });
    } catch { msg.textContent = 'Non riesco a leggere questa immagine. Prova con una foto JPG o PNG.'; }
  });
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
    $('resetRankBtn').hidden = !(hasPerm('resetRanking') && t.dataset.tab === 'liveBoard');
  }));

  const hasPerm = k => !!(S && S.perms && S.perms.includes(k));


  // ---------- videochat (WebRTC, collegamento diretto tra i giocatori) ----------
  const VC = { local: null, inn: new Map(), out: new Map(), vids: new Map(), asked: new Set(), muted: false, on: false, pend: new Map() };
  let ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] };
  fetch(serverUrl() + '/ice').then(r => r.json()).then(j => { if (j && j.iceServers) ICE = { iceServers: j.iceServers }; }).catch(() => {});
  const retries = new Map();                        // tentativi di ricollegamento per giocatore
  let rdTimer = 0; const renderSoon = () => { clearTimeout(rdTimer); rdTimer = setTimeout(render, 80); };
  // quanto video mandare: più giocatori collegati, meno banda a testa
  function vcCap(pc) {
    try {
      const n = Math.max(1, VC.out.size);
      const kbps = Math.max(40, Math.round(260 / n));
      pc.getSenders().forEach(se => {
        if (!se.track) return; const p = se.getParameters(); if (!p.encodings || !p.encodings.length) p.encodings = [{}];
        if (se.track.kind === 'video') { p.encodings[0].maxBitrate = kbps * 1000; p.encodings[0].maxFramerate = 12; }
        else p.encodings[0].maxBitrate = 24000;
        se.setParameters(p).catch(() => {});
      });
    } catch (e) {}
  }
  // "inn" = collegamenti da cui RICEVO il video degli altri; "out" = collegamenti con cui INVIO il mio
  function vcVideo(seat, stream, mine) {
    let v = VC.vids.get(seat);
    if (!v) { v = document.createElement('video'); v.className = 'vc-video'; { let box = document.getElementById('vcAudio'); if (!box) { box = document.createElement('div'); box.id = 'vcAudio'; box.style.cssText = 'position:fixed;left:-9999px;width:1px;height:1px;overflow:hidden'; document.body.appendChild(box); } box.appendChild(v); } v.autoplay = true; v.playsInline = true; v.setAttribute('playsinline', ''); VC.vids.set(seat, v); }
    if (stream && v.srcObject !== stream) { v.srcObject = stream; vcMeter(seat, stream); }
    v.muted = !!mine || VC.muted;
    if (!v._ev) { v._ev = 1; ['loadedmetadata', 'playing', 'resize'].forEach(ev => v.addEventListener(ev, renderSoon)); }
    if (v.paused) { const pr = v.play && v.play(); if (pr && pr.catch) pr.catch(() => {}); }
    return v;
  }
  function vcCloseIn(seat) {
    const pc = VC.inn.get(seat); if (pc) { try { pc.close(); } catch (e) {} VC.inn.delete(seat); }
    VC.pend.delete('in' + seat); VC.asked.delete(seat);
    const v = VC.vids.get(seat); if (v) { v.srcObject = null; v.remove(); VC.vids.delete(seat); }
  }
  function vcCloseOut(seat) { const pc = VC.out.get(seat); if (pc) { try { pc.close(); } catch (e) {} VC.out.delete(seat); } VC.pend.delete('out' + seat); }
  function vcNew(seat, dir) {
    const pc = new RTCPeerConnection(ICE);
    pc.onicecandidate = e => { if (e.candidate) socket.emit('vc:sig', { to: seat, data: { ice: e.candidate, dir } }); };
    return pc;
  }
  async function vcOffer(seat) {
    if (!VC.local) return;
    vcCloseOut(seat);
    const pc = vcNew(seat, 'out'); VC.out.set(seat, pc);
    VC.local.getTracks().forEach(t => pc.addTrack(t, VC.local));
    vcCap(pc);
    const o = await pc.createOffer(); await pc.setLocalDescription(o);
    socket.emit('vc:sig', { to: seat, data: { sdp: pc.localDescription } });
  }
  async function vcSignal(msg) {
    const from = msg.from, d = msg.data || {};
    try {
      if (d.want) { if (VC.local) await vcOffer(from); return; }
      if (d.sdp && d.sdp.type === 'offer') {               // sto ricevendo il video di "from"
        const v0 = VC.vids.get(from); const pc0 = VC.inn.get(from); if (pc0) { try { pc0.close(); } catch (e) {} }
        const pc = vcNew(from, 'in'); VC.inn.set(from, pc);
        pc.ontrack = e => { vcVideo(from, e.streams[0], false); renderSoon(); };
        pc.onconnectionstatechange = () => {
          if (VC.inn.get(from) !== pc) return;
          if (pc.connectionState === 'connected') retries.set(from, 0);
          if (['failed', 'closed'].includes(pc.connectionState) || pc.connectionState === 'disconnected') {
            const t = pc.connectionState === 'disconnected' ? 4000 : 300;
            setTimeout(() => {
              if (VC.inn.get(from) !== pc || pc.connectionState === 'connected') return;
              const n = (retries.get(from) || 0) + 1; retries.set(from, n);
              vcCloseIn(from); renderSoon();
              if (n <= 5) setTimeout(vcSync, 800 * n);        // riprova a collegarsi
            }, t);
          }
        };
        await pc.setRemoteDescription(d.sdp);
        (VC.pend.get('in' + from) || []).forEach(c => pc.addIceCandidate(c).catch(() => {})); VC.pend.delete('in' + from);
        const a = await pc.createAnswer(); await pc.setLocalDescription(a);
        socket.emit('vc:sig', { to: from, data: { sdp: pc.localDescription } });
      } else if (d.sdp && d.sdp.type === 'answer') {
        const pc = VC.out.get(from); if (pc) { await pc.setRemoteDescription(d.sdp); (VC.pend.get('out' + from) || []).forEach(c => pc.addIceCandidate(c).catch(() => {})); VC.pend.delete('out' + from); }
      } else if (d.ice) {
        // d.dir è il ruolo di chi manda: 'out' -> arriva al mio collegamento in entrata, 'in' -> al mio in uscita
        const pc = d.dir === 'out' ? VC.inn.get(from) : VC.out.get(from), key = (d.dir === 'out' ? 'in' : 'out') + from;
        if (pc && pc.remoteDescription) pc.addIceCandidate(d.ice).catch(() => {});
        else { const l = VC.pend.get(key) || []; l.push(d.ice); VC.pend.set(key, l); }
      }
    } catch (e) { /* collegamento fallito: si riprova alla prossima accensione */ }
  }
  // chi ha la videocamera accesa nel tavolo: mi collego per vederlo/sentirlo
  function vcSync() {
    if (!S) return;
    S.seats.forEach((p, i) => {
      if (!p || i === S.you) return;
      if (p.video && !VC.asked.has(i)) { VC.asked.add(i); socket.emit('vc:sig', { to: i, data: { want: true } }); }
      if (!p.video && (VC.asked.has(i) || VC.inn.has(i) || VC.vids.has(i))) { vcCloseIn(i); render(); }
    });
    // chi esce dal tavolo: chiudo i collegamenti in uscita
    VC.out.forEach((pc, i) => { if (!S.seats[i]) vcCloseOut(i); });
  }
  // chi sta parlando: anello verde sul giocatore (misura il volume di ogni flusso audio)
  const VM = { ctx: null, m: new Map() };
  function vcMeter(seat, stream) {
    try {
      if (!stream.getAudioTracks().length) return;
      VM.ctx = VM.ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (VM.ctx.state === 'suspended') VM.ctx.resume().catch(() => {});   // senza questo il contesto audio resta fermo e l'anello non si accende mai
      const an = VM.ctx.createAnalyser(); an.fftSize = 256; VM.ctx.createMediaStreamSource(stream).connect(an);
      VM.m.set(seat, { an, buf: new Uint8Array(an.frequencyBinCount) });
    } catch (e) {}
  }
  setInterval(() => {
    if (!VM.m.size) return;
    if (VM.ctx && VM.ctx.state === 'suspended') VM.ctx.resume().catch(() => {});
    document.querySelectorAll('.seat').forEach(el => {
      const m = VM.m.get(+el.dataset.seat); let on = false;
      if (m) { m.an.getByteTimeDomainData(m.buf); let mx = 0; for (const x of m.buf) mx = Math.max(mx, Math.abs(x - 128)); on = mx > 5; }
      el.classList.toggle('speaking', on);
    });
  }, 150);
  async function vcStart(cam) {
    if (VC.local || S.you < 0) return;
    const A = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
    const tries = cam ? [
      { video: { width: { ideal: 240 }, height: { ideal: 240 }, frameRate: { ideal: 15, max: 20 }, facingMode: 'user' }, audio: A },
      { video: true, audio: true },          // senza vincoli
      { video: true, audio: false },         // solo video (microfono mancante o occupato)
    ] : [
      { audio: A },
      { audio: true },          // senza vincoli
    ];
    let err = null;
    for (const c of tries) {
      try { VC.local = await navigator.mediaDevices.getUserMedia(c); err = null; break; }
      catch (e) { err = e; if (e && e.name === 'NotAllowedError') break; }
    }
    if (!VC.local) {
      const n = err && err.name;
      toast(n === 'NotAllowedError' ? 'Permesso negato: consenti il microfono per questa app nelle impostazioni del telefono/computer, poi riprova.'
        : n === 'NotFoundError' ? 'Non trovo nessun microfono su questo dispositivo.'
        : n === 'NotReadableError' ? 'Il microfono è usato da un altro programma: chiudilo e riprova.'
        : 'Non riesco ad accendere il microfono' + (n ? ' (' + n + ')' : '') + '.');
      return;
    }
    VC.on = true; VC.cam = !!cam && VC.local.getVideoTracks().length > 0; vcVideo(S.you, VC.local, true);
    socket.emit('vc:on'); render();
  }
  function vcStop() {
    if (VC.local) VC.local.getTracks().forEach(t => t.stop());
    VC.local = null; VC.on = false; VC.cam = false;
    const v = VC.vids.get(S.you); if (v) { v.srcObject = null; v.remove(); VC.vids.delete(S.you); }
    [...VC.out.keys()].forEach(vcCloseOut);
    socket.emit('vc:off'); render();
  }
  // cam=false: solo voce · cam=true: videochat. Ritoccare lo stesso pulsante spegne; l'altro cambia modalità.
  async function vcMode(cam) { const same = VC.on && !!VC.cam === !!cam; if (VC.on) vcStop(); if (!same) await vcStart(cam); }
  // mette il video al posto dell'avatar (chi non ha il video resta con l'avatar)
  // con la videochat il video prende il posto dell'avatar; in sola voce (o senza segnale) resta l'avatar e l'audio va in un contenitore nascosto
  function vcAttach(ava, seat, p) {
    const v = VC.vids.get(seat), box = document.getElementById('vcAudio');
    const show = !!(p.video && v && v.srcObject && (seat === S.you ? VC.cam : (v.srcObject.getVideoTracks().length > 0 && v.videoWidth > 0)));
    if (!show) { if (v && box && v.parentNode !== box) box.appendChild(v); return false; }
    ava.classList.add('has-video'); ava.appendChild(v); if (v.paused) { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); }
    return true;
  }

  // ---------- connessione ----------
  function connect() {
    if (socket) socket.close();
    socket = io(serverUrl(), { transports: ['websocket', 'polling'], reconnectionDelayMax: 4000 });
    socket.on('connect', () => { VC.asked.clear(); if (VC.on) socket.emit('vc:on'); $('conn').hidden = true; if (roomCode) join(roomCode, true); });
    socket.on('disconnect', () => { $('conn').hidden = false; });
    socket.on('connect_error', () => {
      $('conn').hidden = false;
      $('conn').textContent = packaged ? 'Server non raggiungibile. Controlla l\'indirizzo server.' : 'Connessione al server…';
    });
    socket.on('vc:sig', vcSignal);
    socket.on('state', st => {
      const first = !S || S.code !== st.code;
      const old = S; S = st; clockOffset = st.now - Date.now();
      if (old && old.bb && st.bb > old.bb && !first) { Sfx.level(); toast(`I bui salgono a ${fmt(st.sb)}/${fmt(st.bb)}`); }
      if (first) { prevSeq = st.logSeq; prevHand = st.handNo; } else fx(old);
      if (!old || JSON.stringify(old.theme) !== JSON.stringify(st.theme) || JSON.stringify(old.perms) !== JSON.stringify(st.perms)) applyTheme();
      render();
      vcSync();
      endgameFx(first);
    });
    socket.on('chat', m => addChat(m, true));
    socket.on('throw', t => onThrow(t));
    socket.on('chatHistory', list => { $('chatList').innerHTML = ''; list.forEach(m => addChat(m, false)); });
    socket.on('classifica', list => { live = list || []; renderLive(); });
    socket.on('notice', t => toast(t));
    socket.on('kicked', ({ by }) => {
      roomCode = ''; store.del('pta_room'); store.del('pta_last'); S = null; showHome();
      toast(`${by} ti ha allontanato dal tavolo.`);
    });
    socket.on('closed', ({ by }) => {
      roomCode = ''; store.del('pta_room'); store.del('pta_last'); S = null; showHome();
      toast(`${by} ha chiuso il tavolo. Grazie per la partita!`);
    });
    loadPlayers();
  }

  // ---------- home ----------
  const myName = () => { const n = $('name').value.trim(); store.set('pta_name', n); return n; };
  function homeErr(t) { $('homeErr').textContent = t || ''; }
  function join(code, silent, watch) {
    const name = myName();
    socket.emit('join', { code, name, token, avatar: myAvatar, watch: !!watch }, res => {
      if (!res.ok) {
        if (silent) { roomCode = ''; store.del('pta_room'); showHome(); }
        else { homeErr(res.error); if (code === store.get('pta_last', '')) { store.del('pta_last'); renderBack(); } }
        return;
      }
      if (name) rememberPlayer(name, myAvatar);
      enterRoom(res.code);
      if (res.note) toast(res.note);
    });
  }
  // dopo essere usciti si può rientrare a guardare il tavolo
  function renderBack() {
    const c = store.get('pta_last', '');
    $('backBox').hidden = !c;
    $('backCode').textContent = c;
  }
  $('backBtn').addEventListener('click', () => {
    const c = store.get('pta_last', ''); if (!c) return;
    homeErr();
    if (!socket || !socket.connected) return homeErr('Connessione al server in corso: riprova tra poco.');
    join(c, false, true);
  });
  $('watchBtn').addEventListener('click', () => {
    homeErr();
    if (!myName()) return homeErr('Scrivi il tuo nome prima di entrare.');
    const c = $('code').value.trim().toUpperCase();
    if (c.length !== 6) return homeErr('Il codice ha 6 caratteri.');
    join(c, false, true);
  });
  $('joinForm').addEventListener('submit', e => {
    e.preventDefault(); homeErr();
    if (!myName()) return homeErr('Scrivi il tuo nome prima di entrare.');
    const c = $('code').value.trim().toUpperCase();
    if (c.length !== 6) return homeErr('Il codice ha 6 caratteri.');
    join(c, false);
  });
  let tableMode = 'normal';
  document.querySelectorAll('.mode').forEach(b => b.addEventListener('click', () => {
    tableMode = b.dataset.mode;
    document.querySelectorAll('.mode').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); });
    document.querySelectorAll('.normal-only').forEach(e => e.hidden = tableMode === 'fast');
    document.querySelectorAll('.fast-only').forEach(e => e.hidden = tableMode !== 'fast');
    Sfx.click();
  }));
  $('createBtn').addEventListener('click', () => {
    homeErr();
    if (!myName()) return homeErr('Scrivi il tuo nome prima di creare il tavolo.');
    socket.emit('create', {
      name: myName(), token, avatar: myAvatar,
      settings: { stack: +$('setStack').value, bb: +$('setBB').value, maxSeats: +$('setSeats').value,
        levelMinutes: +$('setLevel').value, closeBB: +$('setClose').value, closeLevels: +$('setCloseFast').value, rebuyBB: +$('setRebuy').value, mode: tableMode },
    }, res => { if (!res.ok) return homeErr(res.error); rememberPlayer(myName(), myAvatar); enterRoom(res.code); });
  });
  function enterRoom(code) {
    roomCode = code; store.set('pta_room', code); store.set('pta_last', code);
    $('home').hidden = true; $('game').hidden = false; Sfx.join();
    requestAnimationFrame(layoutFooter);
  }
  function showHome() { $('game').hidden = true; $('home').hidden = false; closeSheets(); loadPlayers(); renderBack(); applyTheme(); }

  // fogli
  const SHEETS = ['menu', 'specSheet', 'boardSheet', 'serverSheet', 'avatarSheet', 'lookSheet'];
  function openSheet(id) { closeSheets(); $(id).hidden = false; }
  function closeSheets() { SHEETS.forEach(i => $(i).hidden = true); }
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

  // ---------- effetti: suoni e scritte delle azioni ----------
  const badges = new Map();          // seat -> { text, cls, until }
  function seatByLine(line) {
    let best = -1, len = 0;
    S.seats.forEach((p, i) => { if (p && line.startsWith(p.name + ' ') && p.name.length > len) { best = i; len = p.name.length; } });
    return best;
  }
  function badge(seat, text, cls) { if (seat >= 0) badges.set(seat, { text, cls, until: Date.now() + 2200 }); }
  function fx(old) {
    const n = Math.min(S.logSeq - prevSeq, S.log.length);
    prevSeq = S.logSeq;
    if (n <= 0) return;
    const lines = S.log.slice(-n);
    let delay = 0;
    const later = f => { setTimeout(f, delay); delay += 120; };
    lines.forEach(line => {
      const seat = seatByLine(line);
      if (/^— Mano n/.test(line)) { badges.clear(); later(Sfx.deal); }
      else if (/ passa$/.test(line)) { badge(seat, 'Passa', 'fold'); flyFold(seat); later(Sfx.fold); }
      else if (/ fa check$/.test(line)) { badge(seat, 'Check'); later(Sfx.check); }
      else if (/ mostra /.test(line)) { later(Sfx.flip); }
      else if (/^All-in: si scoprono/.test(line)) { later(() => { Sfx.flip(); setTimeout(Sfx.flip, 120); setTimeout(Sfx.flip, 240); }); toast('All-in: carte scoperte'); }
      else if (/\(sit-out\) paga/.test(line)) { badge(seat, 'Sit-out: paga il buio'); later(() => Sfx.chips(2)); }
      else if (/ chiama /.test(line)) {
        const allin = /all-in/.test(line);
        badge(seat, allin ? 'All-in' : 'Chiama', allin ? 'allin' : ''); later(allin ? Sfx.allin : () => Sfx.chips(3));
      } else if (/ (punta|rilancia a) /.test(line)) {
        const allin = /all-in/.test(line), m = line.match(/ (punta|rilancia a) (\d+)/);
        badge(seat, allin ? 'All-in' : `${m[1] === 'punta' ? 'Punta' : 'Rilancia'} ${fmt(m[2])}`, allin ? 'allin' : 'raise');
        later(allin ? Sfx.allin : Sfx.raise);
      } else if (/^(Flop|Turn|River):/.test(line)) { later(/^Flop/.test(line) ? () => { Sfx.flip(); setTimeout(Sfx.flip, 90); setTimeout(Sfx.flip, 180); } : Sfx.flip); }
      else if (/ (vince|dividono) /.test(line)) {
        const me = S.you >= 0 && S.seats[S.you];
        const won = me && line.split(/ (vince|dividono) /)[0].split(' e ').includes(me.name);
        const iPlayed = me && old && old.seats[S.you] && old.seats[S.you].inHand && !old.seats[S.you].folded;
        later(won ? Sfx.win : (iPlayed && S.result && S.result.showdown ? Sfx.lose : Sfx.collect));
      }
    });
    if (S.handNo !== prevHand) prevHand = S.handNo;
  }

  // ---------- valore della mano (le tue carte + quelle in tavola) ----------
  const RV = c => '23456789TJQKA'.indexOf(c[0]) + 2;
  const PL = { 14: 'Assi', 13: 'Re', 12: 'Donne', 11: 'Fanti' }, SG = { 14: 'Asso', 13: 'Re', 12: 'Donna', 11: 'Fante' };
  const pl = v => PL[v] || String(v), sg = v => SG[v] || String(v);
  function score5(cards) {
    const v = cards.map(RV).sort((a, b) => b - a);
    const flush = cards.length === 5 && cards.every(c => c[1] === cards[0][1]);
    const u = [...new Set(v)];
    let st = 0;
    if (cards.length === 5 && u.length === 5) { if (v[0] - v[4] === 4) st = v[0]; else if (v[0] === 14 && v[1] === 5) st = 5; }
    const cnt = {}; v.forEach(x => cnt[x] = (cnt[x] || 0) + 1);
    const g = Object.entries(cnt).map(([r, n]) => [n, +r]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
    const by = g.map(x => x[1]);
    if (st && flush) return [8, st];
    if (g[0][0] === 4) return [7, ...by];
    if (g[0][0] === 3 && g[1] && g[1][0] >= 2) return [6, ...by];
    if (flush) return [5, ...v];
    if (st) return [4, st];
    if (g[0][0] === 3) return [3, ...by];
    if (g[0][0] === 2 && g[1] && g[1][0] === 2) return [2, ...by];
    if (g[0][0] === 2) return [1, ...by];
    return [0, ...v];
  }
  const cmpS = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; };
  function bestHand(cards) {
    if (cards.length <= 5) return score5(cards);
    let best = null;
    const n = cards.length, k = n - 5;
    const idx = [...Array(n).keys()];
    const combos = k === 1 ? idx.map(i => [i]) : idx.flatMap(i => idx.filter(j => j > i).map(j => [i, j]));
    combos.forEach(ex => { const s = score5(cards.filter((_, i) => !ex.includes(i))); if (!best || cmpS(s, best) > 0) best = s; });
    return best;
  }
  function handName(cards) {
    if (!cards || cards.length < 2 || cards.includes('??')) return '';
    const s = bestHand(cards);
    switch (s[0]) {
      case 8: return s[1] === 14 ? 'Scala reale!' : `Scala colore al ${sg(s[1])}`;
      case 7: return `Poker di ${pl(s[1])}`;
      case 6: return `Full di ${pl(s[1])} e ${pl(s[2])}`;
      case 5: return `Colore al ${sg(s[1])}`;
      case 4: return `Scala al ${sg(s[1])}`;
      case 3: return `Tris di ${pl(s[1])}`;
      case 2: return `Doppia coppia, ${pl(s[1])} e ${pl(s[2])}`;
      case 1: return `Coppia di ${pl(s[1])}`;
      default: {
        // con le sole due carte: segnala se sono dello stesso seme o vicine
        if (cards.length === 2) {
          const suited = cards[0][1] === cards[1][1];
          const gap = Math.abs(RV(cards[0]) - RV(cards[1]));
          return `${sg(s[1])} alto` + (suited ? ', stesso seme' : '') + (gap === 1 || (gap === 12) ? ', in scala' : '');
        }
        return `Carta alta: ${sg(s[1])}`;
      }
    }
  }

  // ---------- rendering ----------
  const SUIT = { s: '♠', h: '♥', d: '♦', c: '♣' };
  function cardEl(c, extra) {
    const d = document.createElement('div');
    if (c === '??') { d.className = 'card back' + (extra ? ' ' + extra : ''); return d; }
    d.className = 'card s-' + c[1] + (c[1] === 'h' || c[1] === 'd' ? ' red' : '') + (extra ? ' ' + extra : '');
    d.dataset.s = SUIT[c[1]];
    d.innerHTML = `${c[0] === 'T' ? '10' : c[0]}<i>${SUIT[c[1]]}</i>`;
    d.setAttribute('aria-label', c);
    return d;
  }
  const CHIP_COLORS = ['#c0392b', '#2471a3', '#1e8449', '#7d3c98', '#111'];
  function chipStack(amount) {
    const s = document.createElement('span'); s.className = 'stack';
    const n = Math.min(5, 1 + Math.floor(Math.log10(Math.max(1, amount)) * 1.4));
    for (let k = 0; k < n; k++) {
      const c = document.createElement('span'); c.className = 'chip';
      c.style.setProperty('--c', amount >= 100 ? '#17181b' : amount >= 25 ? '#1e9a44' : amount >= 10 ? '#2471a3' : '#c0392b');   // verde 25/50, nero 100+
      c.style.top = -k * 3 + 'px'; s.appendChild(c);
    }
    return s;
  }

  // ---------- animazioni stile PokerStars: fiches che scivolano, carte nel muck, vincita ----------
  let prevBets = {}, dealtHand = 0, prevBetHand = 0;
  function tableLayer() { return $('table'); }
  function potXY() {
    const g = geometry(), w = $('seats').getBoundingClientRect(), p = $('pot').getBoundingClientRect();
    return p.width ? { x: p.left - w.left + p.width / 2, y: p.top - w.top + p.height / 2 } : { x: g.cx, y: g.cy };
  }
  function flyEl(node, from, to, o = {}) {
    const e = document.createElement('div'); e.className = 'fly'; e.style.left = from.x + 'px'; e.style.top = from.y + 'px';
    e.appendChild(node); tableLayer().appendChild(e);
    const a = e.animate([{ transform: 'translate(-50%,-50%) scale(1) rotate(0deg)', opacity: 1 }, { transform: `translate(calc(-50% + ${to.x - from.x}px), calc(-50% + ${to.y - from.y}px)) scale(${o.scale || .85}) rotate(${o.rot || 0}deg)`, opacity: o.fade ? 0 : 1 }],
      { duration: o.ms || 650, delay: o.delay || 0, easing: 'cubic-bezier(.25,.8,.3,1)', fill: 'both' });
    a.onfinish = () => e.remove();
  }
  function flyChips(from, to, amount, o) { flyEl(chipStack(amount), from, to, o); }
  // carte di chi passa: scivolano verso il centro e svaniscono
  function flyFold(seat) {
    if (!S || !S.seats[seat]) return;
    const g = geometry(), a = seatXY(seat, g, 1.0), c = document.createElement('div'); c.className = 'fold-ghost';
    c.append(cardEl('??'), cardEl('??'));
    flyEl(c, a, { x: a.x + (g.cx - a.x) * .45, y: a.y + (g.cy - a.y) * .45 }, { ms: 750, fade: true, rot: -12, scale: .8 });
  }

  function render() {
    if (!S) return;
    $('tCode').textContent = S.code;
    renderTopInfo();
    const playing = S.started && S.phase !== 'waiting';
    const seated = S.seats.filter(Boolean).length;
    // partita finita: resta un solo giocatore con fiches e non entra più nessuno
    const alive = S.seats.filter(p => p && p.stack > 0);
    const over = S.started && !playing && alive.length === 1 && S.blinds && !S.blinds.rebuyOpen;
    $('champ').hidden = !over;
    if (over) {
      const w = alive[0];
      $('champName').textContent = w.name;
      const av = document.querySelector('.champ-av'); av.innerHTML = ''; av.appendChild(avImg(w.avatar));
      $('champHint').textContent = (hasPerm('newGame') ? 'Per giocare ancora: menu ☰ → Nuova partita.' : 'In attesa che l\'organizzatore avvii una nuova partita.')
        + (S.blinds.regOpen ? ' Possono ancora entrare nuovi giocatori con il codice.' : '');
      if (!champShown) { champShown = true; Sfx.win(); }
    } else champShown = false;
    document.querySelector('.felt').classList.toggle('no-print', !playing);
    $('lobby').hidden = playing || over;
    $('boardWrap').hidden = !playing;
    if (!playing) {
      $('bigCode').textContent = S.code;
      $('startBtn').hidden = !hasPerm('start') || S.started;
      $('startBtn').disabled = seated < 2;
      $('lobbyHint').textContent = S.started ? 'Servono almeno 2 giocatori con fiches.'
        : hasPerm('start') ? (seated < 2 ? 'Manda il codice agli amici. Potrai iniziare quando ci sarà almeno un altro giocatore.' : `${seated} giocatori al tavolo.`)
        : 'In attesa che l\'organizzatore inizi la partita.';
    }
    const potAmt = S.pot || (S.result ? S.result.pots.reduce((a, p) => a + p.amount, 0) : 0);
    const pot = $('pot'); pot.innerHTML = '';
    if (potAmt) { pot.append(chipStack(potAmt), document.createTextNode(`Piatto ${fmt(potAmt)}`)); }
    const winCards = new Set();
    if (S.result && S.result.showdown) S.result.pots.forEach(p => p.winners.forEach(w => {
      const sh = S.seats[w] && S.seats[w].shown; if (sh) sh.cards.forEach(c => winCards.add(c));
    }));
    const b = $('board'); b.innerHTML = '';
    S.board.forEach((c, i) => b.appendChild(cardEl(c, (i >= prevBoard ? 'flip' : '') + (winCards.size ? (winCards.has(c) ? ' win' : ' dim') : ''))));
    b.querySelectorAll('.card.flip').forEach((e, k) => { e.style.animationDelay = k * 130 + 'ms'; });
    prevBoard = S.board.length;
    $('result').textContent = S.result ? S.result.pots.map((p, k) => {
      const names = p.winners.map(w => S.seats[w] ? S.seats[w].name : '?').join(' e ');
      const label = S.result.pots.length > 1 ? (k ? 'Piatto laterale: ' : 'Piatto principale: ') : '';
      return `${label}${names} ${p.winners.length > 1 ? 'dividono' : 'vince'} ${fmt(p.amount)}${p.hand ? ' con ' + p.hand.toLowerCase() : ''}`;
    }).join(' · ') : '';
    renderSeats();
    renderMe();
    renderMenu();
  }

  // barra in alto: bui, prossimo livello, iscrizioni
  const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  function renderTopInfo() {
    if (!S) return;
    const B = S.blinds || {}, el = $('tBlinds');
    const parts = [`Bui ${fmt(S.sb)}/${fmt(S.bb)}`];
    if (B.nextBb && B.levelEndsAt) {
      const left = B.levelEndsAt - (Date.now() + clockOffset);
      parts.push(left > 0 ? `<span class="lvl">${fmt(B.nextSb)}/${fmt(B.nextBb)} tra ${mmss(left)}</span>` : `<span class="lvl">${fmt(B.pendingSb)}/${fmt(B.pendingBb)} dalla prossima mano</span>`);
    } else if (!S.started && B.minutes) parts.push(`salgono ogni ${B.minutes} min`);
    if (B.pendingReset) parts.push('<span class="lvl">nuova partita a fine mano</span>');
    else if (B.fast && !S.started) parts.push('<span class="lvl">⚡ tavolo veloce</span>');
    else if (S.started && B.closeBB < 0) parts.push('<span class="reg closed">senza registrazione tardiva</span>');
    else if (S.started && B.closeBB) parts.push(B.regOpen ? `<span class="reg">iscrizioni aperte</span>` : `<span class="reg closed">iscrizioni chiuse</span>`);
    else parts.push(S.handNo ? 'mano ' + S.handNo : 'in attesa');
    el.innerHTML = parts.map(x => `<i class="ti">${x}</i>`).join('');
  }
  setInterval(renderTopInfo, 1000);

  // posizione dei posti sull'ovale (in pixel, relativa al tavolo)
  function geometry() {
    const t = $('table'), W = t.clientWidth, H = t.clientHeight;
    const g = { W, H, cx: W / 2, cy: H / 2, rx: W / 2, ry: H / 2 };
    // telefono: area occupata dalle 5 carte comuni (sempre, anche prima del flop), per non farci finire sopra gli avatar degli altri
    if (W < 520 && document.documentElement.classList.contains('st-stars')) {
      const sw = document.querySelector('.seats'), b = document.querySelector('.board');
      if (sw && b) {
        const wr = sw.getBoundingClientRect(), br = b.getBoundingClientRect(), c = b.querySelector('.card');
        const bw = (c ? c.offsetWidth : 42) * 5 + 16, mx = br.left + br.width / 2 - wr.left;
        if (br.height > 0) g.board = { x0: mx - bw / 2, x1: mx + bw / 2, y0: br.top - wr.top, y1: br.bottom - wr.top };
      }
    }
    return g;
  }
  // i posti si distribuiscono sull'ovale in base a quanti giocatori sono seduti: il tavolo "si allarga" quando entra qualcuno
  function seatXY(i, g, k = 1) {
    const occ = S.seats.map((p, j) => (p ? j : -1)).filter(j => j >= 0);
    const n = Math.max(2, occ.length);
    const pos = occ.indexOf(i), mine = S.you >= 0 ? occ.indexOf(S.you) : 0;
    const rel = ((pos - mine) % n + n) % n;
    const a = Math.PI / 2 + rel * 2 * Math.PI / n;
    const e = 2 / 2.25, c = Math.cos(a), s = Math.sin(a);           // superellisse: tavolo a "pista", più ampio sopra e sotto
    const px = g.cx + g.rx * k * Math.sign(c) * Math.abs(c) ** e;
    let py = g.cy + g.ry * k * Math.sign(s) * Math.abs(s) ** e;
    // l'avatar (stile Stars, di lato alla targhetta) non deve coprire le carte comuni: se ci finisce sopra, il posto scende (o sale) fino a liberarle
    const b = g.board;
    if (b) {
      const ax = px + (px > g.cx + 8 ? -59 : 59), R = 31;
      if (ax + R > b.x0 && ax - R < b.x1 && py + R > b.y0 && py - R < b.y1) {
        py = py >= (b.y0 + b.y1) / 2 ? b.y1 + R + 3 : b.y0 - R - 3;
        py = Math.max(g.cy - g.ry, Math.min(g.cy + g.ry, py));
      }
    }
    return { x: px, y: py };
  }
  // posizione della puntata: tra il giocatore e il piatto, di lato se le carte sono rivolte al centro (mai sulle carte)
  function betXY(i, g, compact) {
    const pos = seatXY(i, g, 1.0);
    let dx = g.cx - pos.x, dy = g.cy - pos.y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    const bd0 = compact ? 84 : 100, lat = dy < 0 ? -dy * (compact ? 62 : (Math.abs(dx) < 0.15 ? 104 : 70)) * (dx > 0.15 ? 1 : -1) : 0;
    const bp = { x: pos.x + dx * bd0 + lat, y: pos.y + dy * bd0 };
    // la puntata non deve mai finire sulle carte di nessuno (soprattutto le tue, sul telefono): se tocca le carte di un giocatore si sposta verso il centro
    const bw = compact ? 78 : 92, bh = 30, cw = compact ? 76 : 96, chh = compact ? 66 : 84, up = compact ? 96 : 118;
    const rects = []; S.seats.forEach((p, j) => { if (!p) return; const q = seatXY(j, g, 1.0); rects.push({ x0: q.x - cw / 2, x1: q.x + cw / 2, y0: q.y - up, y1: q.y - up + chh }); });
    const hit = () => rects.some(r => bp.x + bw / 2 > r.x0 && bp.x - bw / 2 < r.x1 && bp.y + bh / 2 > r.y0 && bp.y - bh / 2 < r.y1);
    const cx = g.cx - bp.x, cy = g.cy - bp.y, cl = Math.hypot(cx, cy) || 1;
    for (let k = 0; k < 24 && hit(); k++) { bp.x += cx / cl * 8; bp.y += cy / cl * 8; }
    // ...e non deve coprire le carte comuni ne' il piatto: se le tocca, torna indietro verso il suo giocatore
    const sw = document.querySelector('.seats'), wr = sw && sw.getBoundingClientRect();
    if (wr) {
      const mid = [document.querySelector('.board'), document.querySelector('.pot')].map(el => el && el.getBoundingClientRect()).filter(r => r && r.width > 0)
        .map(r => ({ x0: r.left - wr.left - 4, x1: r.right - wr.left + 4, y0: r.top - wr.top - 4, y1: r.bottom - wr.top + 4 }));
      const hitMid = () => mid.some(r => bp.x + bw / 2 > r.x0 && bp.x - bw / 2 < r.x1 && bp.y + bh / 2 > r.y0 && bp.y - bh / 2 < r.y1);
      for (let k = 0; k < 40 && hitMid(); k++) { if (Math.hypot(bp.x - pos.x, bp.y - pos.y) < 36) break; bp.x -= dx * 5; bp.y -= dy * 5; }
    }
    return bp;
  }
  let resultShown = 0, champShown = false, prevSeatCards = '';
  // scritte stampate sul panno: seguono una linea con la stessa forma del tavolo, un po' all'interno
  // (sotto SOCIALPOKER, sopra il motto), tra i posti e il piatto
  let feltKey = '';
  function renderFeltPrint() {
    const felt = document.querySelector('.felt'), box = document.querySelector('.felt-print');
    if (!felt || !box) return;
    const w = felt.clientWidth, h = felt.clientHeight; if (!w || !h) return;
    const land = matchMedia('(orientation: landscape)').matches;
    const key = `${w}x${h}${land}`; if (key === feltKey) return; feltKey = key;
    const f = n => n.toFixed(1);
    // forma interna: rettangolo con angoli ellittici, come il bordo del panno ma rimpicciolito
    const shape = (ix, iy) => {
      const W = w - 2 * ix, H = h - 2 * iy, rx = (land ? 0.42 : 0.5) * W, ry = (land ? 0.5 : 0.42) * H;
      const L = ix, T = iy, R = ix + W, B = iy + H, my = h / 2;
      return {
        bottom: `M${f(L)},${f(my)} L${f(L)},${f(Math.max(my, B - ry))} A${f(rx)},${f(ry)} 0 0 0 ${f(L + rx)},${f(B)} L${f(R - rx)},${f(B)} A${f(rx)},${f(ry)} 0 0 0 ${f(R)},${f(Math.max(my, B - ry))} L${f(R)},${f(my)}`,
        top: `M${f(L)},${f(my)} L${f(L)},${f(Math.min(my, T + ry))} A${f(rx)},${f(ry)} 0 0 1 ${f(L + rx)},${f(T)} L${f(R - rx)},${f(T)} A${f(rx)},${f(ry)} 0 0 1 ${f(R)},${f(Math.min(my, T + ry))} L${f(R)},${f(my)}`,
      };
    };
    const kb = land ? 0.27 : 0.2, kt = land ? 0.24 : 0.19;
    const sb = shape(w * 0.08, h * kb), st = shape(w * 0.08, h * kt);
    let nameSize = Math.max(18, Math.min(46, Math.min(w, h) * 0.085)), mottoSize = Math.max(12, Math.min(22, Math.min(w, h) * 0.046));
    box.innerHTML = `<svg class="fp-svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
      <defs><path id="fpB" d="${sb.bottom}"/><path id="fpT" d="${st.top}"/></defs>
      <text class="fp-name" dominant-baseline="central"><textPath href="#fpB" startOffset="50%" text-anchor="middle">SOCIALPOKER</textPath></text>
      <text class="fp-motto" dominant-baseline="central"><textPath href="#fpT" startOffset="50%" text-anchor="middle">Il coro canta anche d'inverno</textPath></text>
    </svg>`;
    // le lettere si adattano: la scritta occupa al massimo una parte della curva
    const fit = (sel, pathSel, size, share, spacing) => {
      const t = box.querySelector(sel), p = box.querySelector(pathSel);
      t.style.fontSize = size + 'px'; t.style.letterSpacing = spacing;
      try {
        const len = p.getTotalLength(), tl = t.getComputedTextLength();
        if (tl > len * share) t.style.fontSize = Math.max(11, size * len * share / tl) + 'px';
      } catch {}
    };
    fit('.fp-name', '#fpB', nameSize, land ? 0.34 : 0.42, w < 420 ? '.12em' : '.22em');
    fit('.fp-motto', '#fpT', mottoSize, land ? 0.4 : 0.5, '.08em');
  }

  function renderSeats() {
    const wrap = $('seats'); wrap.innerHTML = '';
    const g = geometry(); if (!g.W) return;
    const compact = S.seats.filter(Boolean).length >= 7, small = g.W < 520;
    wrap.classList.toggle('compact', compact);
    const winners = new Set();
    if (S.result) S.result.pots.forEach(p => p.winners.forEach(w => winners.add(w)));
    const newResult = S.result && resultShown !== S.handNo;
    const winCards = new Set();
    if (S.result && S.result.showdown) S.result.pots.forEach(q => q.winners.forEach(w => { const sh = S.seats[w] && S.seats[w].shown; if (sh) sh.cards.forEach(c => winCards.add(c)); }));
    const meSeat = S.you >= 0 ? S.seats[S.you] : null, myKey = meSeat ? meSeat.cards.join() : '';
    const myDeal = myKey !== prevSeatCards; prevSeatCards = myKey;
    if (newResult) resultShown = S.handNo;
    const freshDeal = S.phase !== 'waiting' && S.handNo && S.handNo !== dealtHand; if (freshDeal) dealtHand = S.handNo;
    let dealIdx = 0;
    const lead = leaderSeat();
    S.seats.forEach((p, i) => {
      if (!p) return;
      const pos = seatXY(i, g, 1.0);
      // direzione verso il centro (per carte, mazziere e puntate)
      let dx = g.cx - pos.x, dy = g.cy - pos.y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
      const el = document.createElement('div');
      el.className = 'seat' + (compact ? ' compact' : '') + (S.toAct === i ? ' turn' : '') + (p.inHand && p.folded && S.phase !== 'waiting' ? ' folded' : '')
        + (!p.connected ? ' away' : '') + (p.sitOut && p.stack > 0 ? ' sitout' : (p.sittingOut ? (p.stack > 0 ? ' waiting' : ' out') : '')) + (winners.has(i) ? ' winner' : '') + (p.allIn && p.inHand && ['preflop', 'flop', 'turn', 'river'].includes(S.phase) ? ' allin' : '');
      el.style.left = pos.x + 'px'; el.style.top = pos.y + 'px';
      el.classList.add(pos.x > g.cx + 8 ? 'sr' : 'sl');          // lato dell'avatar nello stile Stars: i posti a destra lo hanno a sinistra
      el.dataset.seat = i;
      const ava = document.createElement('div'); ava.className = 'ava'; if (!vcAttach(ava, i, p)) ava.appendChild(avImg(p.avatar));
      if (S.toAct === i && S.phase !== 'showdown') { const ar = document.createElement('div'); ar.className = 'turn-arrow'; ar.setAttribute('aria-label', 'Tocca a ' + p.name); el.appendChild(ar); }
      const plate = document.createElement('div'); plate.className = 'plate';
      const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = (i === S.you ? 'Tu' : p.name) + (p.host ? ' ★' : '');
      const st = document.createElement('div'); st.className = 'st'; st.textContent = p.allIn && ['preflop', 'flop', 'turn', 'river'].includes(S.phase) ? 'All-in' : fmt(p.stack);
      plate.append(nm, st);
      el.append(ava, plate);
      if (i === S.you && navigator.mediaDevices && window.RTCPeerConnection) {
        const vb = document.createElement('button'); vb.type = 'button'; vb.className = 'seat-cam' + (VC.on && !VC.cam ? ' on' : ''); vb.textContent = VC.on && !VC.cam ? '🎤' : '🔇';
        vb.title = VC.on && !VC.cam ? 'Microfono acceso: tocca per spegnerlo' : 'Tocca per accendere il microfono e parlare'; vb.setAttribute('aria-label', vb.title);
        vb.addEventListener('click', e => { e.stopPropagation(); vcMode(false); });
        el.appendChild(vb);
        const cb = document.createElement('button'); cb.type = 'button'; cb.className = 'seat-cam seat-vid' + (VC.on && VC.cam ? ' on' : ''); cb.textContent = VC.on && VC.cam ? '📹' : '🎥';
        cb.title = VC.on && VC.cam ? 'Videochat accesa: tocca per spegnerla' : 'Tocca per accendere la videochat (video e voce)'; cb.setAttribute('aria-label', cb.title);
        cb.addEventListener('click', e => { e.stopPropagation(); vcMode(true); });
        el.appendChild(cb);
      }
      if (i !== S.you && p.video) { const mi = document.createElement('div'); mi.className = 'seat-mic'; mi.textContent = '🎤'; el.appendChild(mi); }
      // pulsante ben visibile per lanciare un oggetto a questo giocatore
      if (S.you >= 0 && i !== S.you) {
        const tb = document.createElement('button'); tb.type = 'button'; tb.className = 'seat-throw'; tb.textContent = '🎯';
        tb.title = 'Lancia un oggetto a ' + p.name; tb.setAttribute('aria-label', 'Lancia un oggetto a ' + p.name);
        tb.addEventListener('click', e => { e.stopPropagation(); openThrowMenu(el, i); });
        el.appendChild(tb);
      }
      // il mio pulsante lanciabili: ultimo oggetto usato; si sceglie l'oggetto e poi si mira (mirino che segue il dito/mouse)
      if (S.you >= 0 && i === S.you) {
        const lk = store.get('pta_lastthr', ''), li = throwInfo[lk];
        const tb = document.createElement('button'); tb.type = 'button'; tb.className = 'seat-throw mine'; if (li) glyph(tb, li); else tb.textContent = '🎯';
        tb.title = 'Scegli un oggetto e mira a un giocatore'; tb.setAttribute('aria-label', tb.title);
        tb.addEventListener('click', e => { e.stopPropagation(); if (AIM) endAim(); openThrowMenu(el, i, true); });
        el.appendChild(tb);
      }
      // chipleader del momento: aureola, angioletti e striscione (sopra le carte, senza coprire il gioco)
      if (i === lead) {
        el.classList.add('is-leader');
        let ox = -dx, oy = -dy;                                    // verso l'esterno del tavolo
        if (Math.abs(oy) > 0.75) { ox = (pos.x >= g.cx ? 1 : -1) * 0.95; oy = Math.sign(oy) * 0.25; }   // posti in alto/in basso: di lato
        const ol = Math.hypot(ox, oy) || 1; ox /= ol; oy /= ol;
        const trc = $('table').getBoundingClientRect(), axp = trc.left + pos.x;          // il gruppo resta sempre dentro lo schermo
        const lxv = Math.max(44 - axp, Math.min(innerWidth - 44 - axp, ox * 48));
        el.style.setProperty('--lx', Math.round(lxv) + 'px'); el.style.setProperty('--ly', Math.round(oy * 52) + 'px');
        const ld = document.createElement('div'); ld.className = 'leader'; ld.setAttribute('aria-label', p.name + ' è il chipleader');
        ld.innerHTML = '<i class="l-ribbon">CHIPLEADER</i><i class="l-halo"></i><b class="l-ang a1">👼</b><b class="l-ang a2">👼</b><b class="l-ang a3">👼</b>';
        el.appendChild(ld);
      }
      // valore della mano, ben visibile sotto la targhetta del giocatore
      let hv = '', tag = '';
      if (i === S.you && p.cards.length === 2 && !(p.folded && S.phase !== 'waiting')) hv = p.shown ? p.shown.name : handName(p.cards.concat(S.board));
      else if (p.shown) hv = p.shown.name;
      else if ((p.showed || p.exposed) && p.cards.length === 2 && p.cards[0] !== '??') { hv = handName(p.cards.concat(S.board)); if (p.showed) tag = 'Mostra'; }
      if (hv || tag) {
        const s = document.createElement('div'); s.className = 'hv' + (i === S.you ? ' mine' : '');
        if (tag) { const t = document.createElement('span'); t.className = 'showtag'; t.textContent = tag; s.appendChild(t); }
        if (hv) { const t = document.createElement('span'); t.textContent = hv; s.appendChild(t); }
        el.appendChild(s);
      }
      // carte: al centro, sopra l'avatar del giocatore (anche le tue)
      if (p.cards.length) {
        el.classList.add('has-cards');
        const c = document.createElement('div'); c.className = 'hole' + (i === S.you ? ' mine' : '');
        const dim = p.inHand && p.folded && S.phase !== 'waiting';
        p.cards.forEach((cc, ci) => {
          const ce = cardEl(cc, (dim ? 'dim' : '') + (winCards.size && winCards.has(cc) ? ' win' : '') + ((i === S.you && myDeal) || freshDeal ? ' deal' : ''));
          if (freshDeal || (i === S.you && myDeal)) {            // le carte partono dal centro/mazziere e volano al giocatore
            ce.style.setProperty('--dx', Math.round(g.cx - pos.x) + 'px'); ce.style.setProperty('--dy', Math.round(g.cy - pos.y) + 'px');
            ce.style.animationDelay = (dealIdx * 70 + ci * 40) + 'ms';
          }
          c.appendChild(ce);
        });
        dealIdx++;
        el.appendChild(c);
      }
      const bd = badges.get(i);
      if (bd && bd.until > Date.now() && !winners.has(i)) { const x = document.createElement('div'); x.className = 'badge ' + (bd.cls || ''); x.textContent = bd.text; el.appendChild(x); }
      if (newResult && winners.has(i)) {
        const amt = S.result.pots.filter(q => q.winners.includes(i)).reduce((a, q) => a + Math.floor(q.amount / q.winners.length), 0);
        const gn = document.createElement('div'); gn.className = 'gain'; gn.textContent = 'Vinto ' + fmt(amt); el.appendChild(gn);
      }
      wrap.appendChild(el);
      if (S.dealer === i && S.handNo) {
        const d = document.createElement('div'); d.className = 'dbtn'; d.textContent = 'D';
        const D = compact ? 44 : 56, px = -dy, py = dx;           // di lato rispetto alla direzione del centro
        d.style.left = pos.x + dx * D + px * (compact ? 34 : 44) + 'px'; d.style.top = pos.y + dy * D + py * (compact ? 26 : 34) + 'px';
        wrap.appendChild(d);
      }
      if (p.bet > 0) {
        const bp = betXY(i, g, compact);
        const bet = document.createElement('div'); bet.className = 'bet';
        bet.style.left = bp.x + 'px'; bet.style.top = bp.y + 'px';
        if (p.bet > (prevBets[i] || 0)) { bet.classList.add('slide'); bet.style.setProperty('--bx', Math.round(pos.x - bp.x) + 'px'); bet.style.setProperty('--by', Math.round(pos.y - bp.y) + 'px'); }
        bet.append(chipStack(p.bet), document.createTextNode(fmt(p.bet)));
        wrap.appendChild(bet);
      }
    });
    // fine giro: le puntate convergono nel piatto; a fine mano il piatto scivola dal vincitore
    const pxy = potXY();
    if (newResult) {
      let k = 0;
      winners.forEach(w => {
        const amt = S.result.pots.filter(q => q.winners.includes(w)).reduce((a, q) => a + Math.floor(q.amount / q.winners.length), 0);
        if (amt > 0 && S.seats[w]) flyChips(pxy, seatXY(w, g, 1.0), amt, { ms: 800, delay: 250 + (k++) * 120, scale: 1 });
      });
    } else {
      Object.keys(prevBets).forEach(k => { const i = +k; if (prevBets[i] > 0 && !((S.seats[i] || {}).bet > 0) && S.seats[i] && S.handNo === prevBetHand) flyChips(betXY(i, g, compact), pxy, prevBets[i], { ms: 520 }); });
    }
    prevBets = {}; S.seats.forEach((p, i) => { if (p && p.bet > 0) prevBets[i] = p.bet; }); prevBetHand = S.handNo;
    bubbles.forEach((b, name) => showBubble(name, b.text, b.until));
    renderFeltPrint();
  }

  function renderMe() {
    const me = S.you >= 0 ? S.seats[S.you] : null;
    $('myCards').hidden = true;                 // le tue carte ora sono sul tuo posto al tavolo
    const info = $('myInfo');
    if (!me) {
      info.innerHTML = '<b>Spettatore</b><span class="net"></span>';
      info.querySelector('.net').textContent = S.canSit ? 'Puoi tornare a sederti quando vuoi.' : 'Stai guardando la partita.';
      if (S.canSit) {
        const sb = document.createElement('button'); sb.type = 'button'; sb.className = 'sitout on';
        sb.textContent = '🪑 Torna a sederti';
        sb.onclick = sitDown; info.appendChild(sb);
      }
    } else {
      const net = me.net;
      info.innerHTML = `<b>${fmt(me.stack)}</b>` +
        `<span class="net">${net >= 0 ? '+' : ''}${fmt(net)} nella serata</span>`;
      const so = document.createElement('button'); so.type = 'button';
      so.className = 'sitout' + (me.sitOut || me.sittingOut ? ' on' : '');
      so.textContent = me.sitOut ? '▶ Torna a giocare' : '⏸ Sit-out (salta le prossime mani)';
      so.onclick = () => { socket.emit('sitout', !me.sitOut); Sfx.click(); };
      if (me.stack > 0) info.appendChild(so);
      if (me.sitOut && me.stack > 0) {
        const n = document.createElement('span'); n.className = 'sitout-note';
        n.textContent = me.autoSitOut ? 'Sit-out per inattività: non ricevi carte, ma paghi i bui.' : 'Sei in sit-out: non ricevi carte, ma paghi i bui.';
        info.insertBefore(n, so);
      }
    }
    const act = $('actions'); act.innerHTML = ''; act.classList.remove('pre-mode');
    const L = S.legal, myTurn = !!L;
    if (myTurn && !prevTurn) { try { navigator.vibrate && navigator.vibrate(120); } catch {} Sfx.turn(); }
    prevTurn = myTurn;
    if (!myTurn) $('raisePanel').hidden = true;
    $('me').classList.toggle('raising', !$('raisePanel').hidden);
    if (!$('raisePanel').hidden) { act.hidden = true; layoutFooter(); return; }
    act.hidden = false;
    if (!me) { act.appendChild(waitEl(S.toAct >= 0 && S.seats[S.toAct] ? `Stai guardando · tocca a ${S.seats[S.toAct].name}` : 'Stai guardando la partita.')); return layoutFooter(); }
    if (me.stack === 0 && !me.inHand || (me.stack === 0 && S.phase === 'showdown')) {
      if (S.blinds && !S.blinds.rebuyOpen) { act.appendChild(waitEl('Hai finito le fiches: dalla prossima mano guardi la partita da spettatore.')); return layoutFooter(); }
      const b = btn(`Rientra con ${fmt(S.blinds.rebuyAmount)} fiches`, 'act-raise', () => socket.emit('rebuy')); b.style.gridColumn = '1 / -1';
      act.appendChild(b); return layoutFooter();
    }
    // a fine mano: puoi mostrare le tue carte a tutti (bluff o no)
    if (S.phase === 'showdown' && me.inHand && me.cards.length === 2) {
      const visible = me.showed || (S.result && S.result.showdown && !me.folded);
      if (!visible) {
        act.appendChild(btn('👁 Mostra le carte', 'act-show', () => { socket.emit('show'); Sfx.flip(); }));
        return layoutFooter();
      }
    }
    if (!myTurn) {
      const inPlay = me.inHand && !me.folded && !me.allIn && ['preflop', 'flop', 'turn', 'river'].includes(S.phase);
      if (inPlay) { act.classList.add('pre-mode'); renderPre(act, me); return layoutFooter(); }
      let msg = '';
      if (S.started && me.sitOut) msg = 'Sei in sit-out: tocca «Torna a giocare» per ricevere di nuovo le carte.';
      else if (S.started && me.sittingOut) msg = 'Rientri alla prossima mano.';
      else if (S.started && S.toAct >= 0 && S.seats[S.toAct]) msg = `Tocca a ${S.seats[S.toAct].name}`;
      act.appendChild(waitEl(msg));
      if (S.started && me.stack > 0) act.appendChild(sitButton(me));
      return layoutFooter();
    }
    // è il mio turno: se avevo preselezionato una mossa, la eseguo
    if (pre && pre.hand === S.handNo) {
      const p = pre; pre = null;
      if (p.type === 'fold') return setTimeout(() => send('fold'), 250);
      if (p.type === 'checkfold') return setTimeout(() => send(L.canCheck ? 'check' : 'fold'), 250);
      if (p.type === 'check' && L.canCheck) return setTimeout(() => send('check'), 250);
      if (p.type === 'call' && !L.canCheck && L.toCall === p.amount) return setTimeout(() => send('call'), 250);
    }
    pre = null;
    act.appendChild(btn('Passa', 'act-fold', () => send('fold')));
    act.appendChild(L.canCheck ? btn('Check', 'act-call', () => send('check'))
      : btn(L.toCall >= me.stack ? `All-in ${fmt(L.toCall)}` : `Chiama ${fmt(L.toCall)}`, 'act-call', () => send('call')));
    if (L.canRaise && me.stack > L.toCall) act.appendChild(btn(S.currentBet ? 'Rilancia' : 'Punta', 'act-raise', openRaise));
    layoutFooter();
  }
  // pulsante "IN SITOUT": salta le prossime mani (paghi solo i bui) e si ritorna a giocare con lo stesso pulsante
  function sitButton(me) {
    const b = btn(me.sitOut ? '▶ TORNA A GIOCARE' : 'IN SITOUT', 'pre sitout-btn' + (me.sitOut ? ' on' : ''), () => { socket.emit('sitout', !me.sitOut); Sfx.click(); });
    return b;
  }
  const waitEl = t => { const d = document.createElement('div'); d.className = 'wait'; d.textContent = t; return d; };
  // preselezioni: si scelgono prima del proprio turno e partono da sole
  let pre = null;
  function renderPre(act, me) {
    const toCall = Math.min((S.currentBet || 0) - me.bet, me.stack);
    if (pre && pre.hand !== S.handNo) pre = null;
    if (pre && pre.type === 'check' && toCall > 0) pre = null;          // qualcuno ha puntato: annullo
    if (pre && pre.type === 'call' && pre.amount !== toCall) pre = null; // la puntata è cambiata: annullo
    const opt = (type, label, amount) => {
      const on = pre && pre.type === type;
      const b = btn((on ? '☑ ' : '☐ ') + label, 'pre' + (on ? ' on' : ''), () => {
        pre = on ? null : { type, amount, hand: S.handNo }; Sfx.click(); renderMe();
      });
      act.appendChild(b);
    };
    opt('checkfold', 'Check/Passa');
    if (toCall <= 0) opt('check', 'Check');
    else opt('call', (toCall >= me.stack ? 'All-in ' : 'Chiama ') + fmt(toCall), toCall);
    opt('fold', 'Passa');
    act.appendChild(sitButton(me));
    const who = S.toAct >= 0 && S.seats[S.toAct] ? `Tocca a ${S.seats[S.toAct].name}` : '';
    const w = waitEl(who); w.classList.add('small'); act.appendChild(w);
  }
  function btn(t, cls, fn) { const b = document.createElement('button'); b.className = 'btn ' + cls; b.textContent = t; b.onclick = fn; return b; }
  const send = (type, amount) => { $('raisePanel').hidden = true; $('me').classList.remove('raising'); socket.emit('action', { type, amount }); };
  // altezza del piede riservata una volta per tutte (come col pannello di rilancio aperto): il tavolo non si muove quando compaiono i pulsanti
  let footNormal = 0;
  function layoutFooter() {
    const me = $('me'), rp = $('raisePanel'); me.style.minHeight = '';
    let rh = 0;
    if (getComputedStyle(rp).position === 'absolute') rh = 0; else if (rp.hidden) { rp.style.visibility = 'hidden'; rp.hidden = false; rh = rp.offsetHeight; rp.hidden = true; rp.style.visibility = ''; } else rh = rp.offsetHeight;
    const cs = getComputedStyle(me), pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    if (!me.classList.contains('raising')) footNormal = Math.max(footNormal, me.offsetHeight);
    me.style.minHeight = Math.ceil(Math.max(rh + pad, footNormal)) + 'px';
    document.documentElement.style.setProperty('--footer-h', me.offsetHeight + 'px');
  }
  window.addEventListener('resize', () => { footNormal = 0; layoutFooter(); if (S) renderSeats(); });

  // ---------- rilancio ----------
  const range = $('raiseRange');
  function openRaise() {
    const L = S.legal; if (!L) return;
    range.min = L.minTo; range.max = L.maxTo; range.value = L.minTo;
    $('raiseLabel').textContent = S.currentBet ? 'Rilancia a' : 'Punta';
    $('raisePanel').hidden = false; $('actions').hidden = true;
    const rc = $('raiseCards'); rc.innerHTML = '';
    const me = S.seats[S.you]; if (me) me.cards.forEach(c => rc.appendChild(cardEl(c)));
    $('me').classList.add('raising');
    updRaise(); layoutFooter(); Sfx.click();
  }
  function updRaise() {
    const v = +range.value, L = S.legal;
    $('raiseVal').textContent = fmt(v);
    $('raiseOk').textContent = v >= L.maxTo ? `All-in ${fmt(v)}` : `${S.currentBet ? 'Rilancia a' : 'Punta'} ${fmt(v)}`;
  }
  range.addEventListener('input', updRaise);
  document.querySelectorAll('.presets button').forEach(b => b.addEventListener('click', () => {
    const L = S.legal; if (!L) return;
    const me = S.seats[S.you], potAfterCall = L.pot + L.toCall;
    const target = { min: L.minTo, half: S.currentBet + Math.round(potAfterCall / 2), pot: S.currentBet + potAfterCall, all: L.maxTo }[b.dataset.p];
    range.value = Math.max(L.minTo, Math.min(L.maxTo, target || me.bet)); updRaise(); Sfx.click();
  }));
  $('raiseCancel').addEventListener('click', () => { $('raisePanel').hidden = true; $('me').classList.remove('raising'); render(); });
  $('raiseOk').addEventListener('click', () => send('raise', +range.value));

  // ---------- anello del tempo e scritte che scadono ----------
  (function loop() {
    if (S && S.deadline && S.toAct >= 0) {
      const left = S.deadline - (Date.now() + clockOffset);
      const ava = document.querySelector('.seat.turn .ava');
      if (ava) { ava.style.setProperty('--t', Math.max(0, Math.min(100, left / 300))); ava.classList.toggle('urgent', left > 0 && left < 5000); }
      if (S.legal && left < 5500 && left > 0) {
        const sec = Math.ceil(left / 1000);
        if (sec !== lastTick) { lastTick = sec; if (sec <= 5) Sfx.alarm(); else Sfx.tick(); }
      }
    }
    requestAnimationFrame(loop);
  })();
  setInterval(() => {
    let changed = false;
    badges.forEach((b, k) => { if (b.until < Date.now()) { badges.delete(k); changed = true; } });
    if (changed && S) renderSeats();
  }, 500);

  // ---------- lobby / menu ----------
  $('startBtn').addEventListener('click', () => socket.emit('start'));
  function invite() {
    if (S.blinds && !S.blinds.regOpen) return toast('Le iscrizioni sono chiuse: nuovi giocatori non possono più entrare.');
    const text = `Ti invito al mio tavolo di Texas Hold'em su Poker tra Amici (SOCIALPOKER).\nCodice del tavolo: ${S.code}\nDa iPhone o dal browser apri: ${serverUrl()}/?t=${S.code}`;
    if (navigator.share) navigator.share({ title: 'Poker tra Amici', text }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast('Invito copiato: incollalo su WhatsApp'));
    else toast('Codice: ' + S.code);
  }
  $('inviteBtn').addEventListener('click', invite);
  $('menuInvite').addEventListener('click', invite);
  $('menuLook').addEventListener('click', openLook);
  $('menuBtn').addEventListener('click', () => {
    openSheet('menu');
    $('resetRankBtn').hidden = !(hasPerm('resetRanking') && !$('liveBoard').hidden);
  });
  function sitDown() {
    socket.emit('sit', null, res => { if (res && res.ok) { toast('Sei di nuovo al tavolo'); Sfx.join(); } else toast((res && res.error) || 'Non puoi sederti adesso'); });
    closeSheets();
  }
  $('sitDownBtn').addEventListener('click', sitDown);
  // permessi temporanei dell'organizzatore
  const PERM_LABELS = { start: 'Inizia la partita', newGame: 'Nuova partita', kick: 'Allontana giocatori', closeTable: 'Chiudi il tavolo', resetRanking: 'Azzera la classifica generale', look: 'Aspetto del tavolo per tutti' };
  let depDraft = null;          // scelte in corso nel menu (per non perderle a ogni aggiornamento)
  function renderDeputy() {
    const box = $('deputyBox'); box.hidden = !S.host;
    if (!S.host) return;
    const others = [...new Set(S.seats.filter((p, i) => p && i !== S.you).map(p => p.name)
      .concat((S.spectators || []).map(x => x.name).filter(n => n !== S.myName)))];
    const cur = S.deputy;
    $('deputyNow').textContent = cur ? `Ora: ${cur.name} — ${cur.perms.map(k => PERM_LABELS[k]).join(', ')}` : 'Nessun vice al momento.';
    $('deputyRevoke').hidden = !cur;
    if (!depDraft) depDraft = { name: cur ? cur.name : '', perms: new Set(cur ? cur.perms : []) };
    const sel = $('deputyName'); const keep = depDraft.name;
    if (document.activeElement === sel) return;          // non disturbare mentre si sceglie
    sel.innerHTML = '<option value="">— scegli un giocatore —</option>';
    others.forEach(n => { const o = document.createElement('option'); o.value = n; o.textContent = n; sel.appendChild(o); });
    sel.value = others.includes(keep) ? keep : '';
    const pl = $('deputyPerms'); pl.innerHTML = '';
    Object.entries(PERM_LABELS).forEach(([k, l]) => {
      const lab = document.createElement('label'); const cb = document.createElement('input'); cb.type = 'checkbox';
      cb.checked = depDraft.perms.has(k);
      cb.onchange = () => { cb.checked ? depDraft.perms.add(k) : depDraft.perms.delete(k); };
      lab.append(cb, document.createTextNode(' ' + l)); pl.appendChild(lab);
    });
  }
  $('deputyName').addEventListener('change', e => { depDraft = depDraft || { perms: new Set() }; depDraft.name = e.target.value; });
  $('deputyGrant').addEventListener('click', () => {
    if (!depDraft || !depDraft.name) return toast('Scegli prima il giocatore');
    if (!depDraft.perms.size) return toast('Scegli almeno una funzione');
    socket.emit('deputy', { name: depDraft.name, perms: [...depDraft.perms] }, res => {
      toast(res && res.ok ? `Permessi dati a ${depDraft.name}` : (res && res.error) || 'Operazione non riuscita'); depDraft = null;
    });
  });
  $('deputyRevoke').addEventListener('click', () => {
    socket.emit('deputy', { name: '' }, res => { toast(res && res.ok ? 'Permessi tolti' : (res && res.error) || 'Operazione non riuscita'); depDraft = null; });
  });
  // l'organizzatore (e chi ha i suoi permessi) vede chi sta guardando la partita da spettatore
  function renderSpec() {
    const P = (S && S.perms) || [], list = ((S && S.spectators) || []).filter(x => x.name !== S.myName);
    const show = !!(S && P.length && list.length);
    $('specBtn').hidden = !show; $('specN').textContent = show ? list.length : '';
    if ($('specSheet').hidden || !S) return;
    const ol = $('specList'); ol.innerHTML = '';
    if (!list.length) { ol.innerHTML = '<li class="empty"><span>Nessuno sta guardando.</span></li>'; return; }
    list.forEach(x => {
      const li = boardRow(x.name + (x.host ? ' ★' : ''), 0, '', x.avatar);
      li.querySelector('.v').remove();
      if (P.includes('kick') && !x.host) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'spec-kick'; b.textContent = 'Allontana';
        b.onclick = () => { if (!confirm(`Allontanare ${x.name}? Non potrà rientrare in questo tavolo.`)) return;
          socket.emit('kick', x.name, res => toast(res && res.ok ? `${x.name} è stato allontanato` : (res && res.error) || 'Operazione non riuscita')); };
        li.appendChild(b);
      }
      ol.appendChild(li);
    });
  }
  $('specBtn').addEventListener('click', () => { openSheet('specSheet'); renderSpec(); });
  function renderMenu() {
    renderSpec();
    const ol = $('tableBoard'); ol.innerHTML = '';
    S.seats.filter(Boolean).sort((a, b) => b.net - a.net)
      .forEach(p => ol.appendChild(boardRow(p.name, p.net, `${fmt(p.stack)} fiches` + (p.buyins > 1 ? ` · ${p.buyins - 1} ${p.buyins > 2 ? 'rientri' : 'rientro'}` : ''), p.avatar)));
    if (S.spectators && S.spectators.length) {
      const li = document.createElement('li'); li.className = 'empty';
      li.innerHTML = '<span class="spect">👀 Spettatori: <b></b></span>';
      li.querySelector('b').textContent = S.spectators.map(x => x.name + (x.host ? ' ★' : '')).join(', ');
      ol.appendChild(li);
    }
    const me = S.you >= 0 ? S.seats[S.you] : null;
    $('rebuyBtn').disabled = !me || me.stack > 0 || (S.blinds && !S.blinds.rebuyOpen);
    $('rebuyBtn').textContent = S.blinds && S.blinds.rebuy ? `Rientra con ${fmt(S.blinds.rebuyAmount)} fiches (fino ai bui ${fmt(S.blinds.rebuyBB / 2)}/${fmt(S.blinds.rebuyBB)})` : 'Rientri non ammessi';
    const P = S.perms || [];
    $('hostBox').hidden = !P.length;
    $('hostTitle').textContent = S.host ? 'Solo per l\'organizzatore' + (S.you < 0 ? ' (anche da spettatore)' : '') : 'Permessi avuti dall\'organizzatore';
    $('newGameBtn').hidden = !P.includes('newGame');
    $('closeTableBtn').hidden = !P.includes('closeTable');
    $('kickWrap').hidden = !P.includes('kick');
    $('standBtn').hidden = !me;
    $('sitDownBtn').hidden = !S.canSit;
    $('sitBtn').hidden = !me;
    $('rebuyBtn').hidden = !me;
    renderDeputy();
    $('newGameBtn').disabled = !!(S.blinds && S.blinds.pendingReset);
    $('sitBtn').textContent = me && me.sitOut ? 'Torna a giocare' : 'Sit-out (salta le prossime mani)';
    const kl = $('kickList'); kl.innerHTML = '';
    if (P.includes('kick')) {
      const people = S.seats.filter((p, i) => p && i !== S.you && !p.host).map(p => ({ name: p.name, avatar: p.avatar }))
        .concat((S.spectators || []).filter(x => x.name !== S.myName && !x.host))
        .filter((x, i, a) => a.findIndex(y => y.name === x.name) === i);       // chi si è appena alzato non compare due volte
      people.forEach(x => {
        const b = document.createElement('button'); b.type = 'button';
        b.append(avImg(x.avatar), document.createTextNode('✕ ' + x.name));
        b.onclick = () => {
          if (!confirm(`Allontanare ${x.name} dal tavolo? Non potrà rientrare in questo tavolo.`)) return;
          socket.emit('kick', x.name, res => toast(res && res.ok ? `${x.name} è stato allontanato` : (res && res.error) || 'Operazione non riuscita'));
        };
        kl.appendChild(b);
      });
      if (!people.length) kl.innerHTML = '<span class="hint">Nessun altro al tavolo.</span>';
    }
    $('sitBtn').disabled = !me || me.stack === 0;
  }
  $('rebuyBtn').addEventListener('click', () => { socket.emit('rebuy'); closeSheets(); });
  $('resetRankBtn').addEventListener('click', () => {
    if (!confirm('Azzerare la classifica generale? Saldo, mani e serate di tutti tornano a zero (nomi e avatar restano). Una copia della classifica attuale viene salvata.')) return;
    socket.emit('resetRanking', null, res => toast(res && res.ok ? 'Classifica azzerata' : (res && res.error) || 'Operazione non riuscita'));
  });
  $('newGameBtn').addEventListener('click', () => {
    if (!confirm('Iniziare una nuova partita? Le fiches di tutti tornano a quelle iniziali e i bui ripartono dal primo livello. I giocatori restano seduti.')) return;
    socket.emit('newGame'); closeSheets();
  });
  $('closeTableBtn').addEventListener('click', () => {
    if (!confirm('Chiudere il tavolo? La serata finisce per tutti e ognuno torna alla schermata iniziale.')) return;
    socket.emit('closeTable');
  });
  $('sitBtn').addEventListener('click', () => { const me = S.seats[S.you]; socket.emit('sitout', !(me && me.sitOut)); closeSheets(); });
  // alzarsi: si resta a guardare (le fiches restano da parte se si torna a sedersi)
  $('standBtn').addEventListener('click', () => {
    if (!confirm('Lasci il tuo posto e resti a guardare la partita? Le tue fiches restano da parte: potrai tornare a sederti.')) return;
    socket.emit('leave', { exit: false }); closeSheets();
  });
  // uscire: si torna alla schermata iniziale, ma si può rientrare a guardare quando si vuole
  $('leaveBtn').addEventListener('click', () => {
    const seated = S && S.you >= 0;
    if (!confirm((seated ? 'Lasci il tuo posto ed esci dal tavolo. ' : 'Esci dal tavolo. ') + 'Potrai rientrare a guardare quando vuoi dalla schermata iniziale (anche dopo aver chiuso il browser).')) return;
    socket.emit('leave', { exit: true }); roomCode = ''; store.del('pta_room'); S = null; showHome();
  });

  // ---------- chat in basso a sinistra ----------
  const bubbles = new Map();
  const chatOpen = () => !$('chatPanel').hidden;
  function openChat() {
    $('chatPanel').hidden = false; $('chatTicker').innerHTML = ''; unread = 0; $('unread').hidden = true;
    const l = $('chatList'); l.scrollTop = l.scrollHeight;
  }
  function closeChat() { $('chatPanel').hidden = true; $('chatInput').blur(); }
  $('chatBtn').addEventListener('click', () => chatOpen() ? closeChat() : openChat());
  $('chatClose').addEventListener('click', closeChat);
  function addChat(m, isLive) {
    const li = document.createElement('li');
    if (m.sys) { li.className = 'sys'; li.textContent = m.text; }
    else { const b = document.createElement('b'); b.textContent = m.name; li.append(avImg(m.avatar || 1, 'xs'), b, document.createTextNode(m.text)); }
    const list = $('chatList'); list.appendChild(li); list.scrollTop = list.scrollHeight;
    if (!isLive || m.sys) return;
    bubbles.set(m.name, { text: m.text, until: Date.now() + 4500 });
    showBubble(m.name, m.text, Date.now() + 4500);
    const mine = S && S.you >= 0 && S.seats[S.you] && S.seats[S.you].name === m.name;
    if (!mine) Sfx.chat();
    if (!chatOpen()) {
      if (!mine) { unread++; $('unread').textContent = unread > 9 ? '9+' : unread; $('unread').hidden = false; }
      // anteprima in basso a sinistra, sparisce da sola
      const t = document.createElement('li');
      const b = document.createElement('b'); b.textContent = m.name;
      t.append(avImg(m.avatar || 1, 'xs'), b, document.createTextNode(' ' + m.text));
      const tk = $('chatTicker'); tk.appendChild(t);
      while (tk.children.length > 3) tk.firstChild.remove();
      setTimeout(() => t.remove(), 5600);
    }
  }
  function showBubble(name, text, until) {
    if (!S || Date.now() > until) { bubbles.delete(name); return; }
    const i = S.seats.findIndex(p => p && p.name === name);
    const seat = document.querySelector(`.seat[data-seat="${i}"]`);
    if (!seat) return;
    seat.querySelectorAll('.bubble').forEach(e => e.remove());
    const b = document.createElement('div'); b.className = 'bubble'; b.textContent = text;
    (seat.querySelector('.plate') || seat).appendChild(b);     // sulla targhetta del nome: non copre piu' le carte
    setTimeout(() => b.remove(), until - Date.now());
  }
  // dopo l'invio la chat si richiude da sola
  const sendChat = t => { t = t.trim(); if (!t) return; socket.emit('chat', t); setTimeout(closeChat, 250); };
  $('chatForm').addEventListener('submit', e => { e.preventDefault(); sendChat($('chatInput').value); $('chatInput').value = ''; });
  // frasi rapide (le prime cinque sono quelle del coro)
  const PHRASES = [
    'BOIA CHE CULO', "POPÒ DI BUOROTTO", "POPÒ DI PRETE", "CHIAMATELI 'ULI", "O DOVE VAI A CAA?",
    "MA COSA CI SEI VENUTO A FA'?", "C'HO DA ACCENDE IR BOLLITORE", 'ORA ENTRO IN UN GINEPRAIO', 'MARIOOO BUTTA', 'ORA STAI SUL RAMO?',
    'DEVI SCENDE DAL RAMO', 'O PIANGI!!', "PREGA DELL'ALTRO", "ORA TI CAA L'ORSO", 'E PUPPERESTI UN PELO',
    'Bella mano! 👏', 'Dai, muoviti 😄', 'Che fortuna…', 'Ciao a tutti 👋', 'Il coro canta! 🎶', 'Ultima mano e vado',
    'Tutto dentro! 🔥', 'Pago per vedere 👀', 'Bluffi, eh? 🤨', 'Fortunello! 🍀', 'Così non vale!',
    'Che sfortuna…', 'Mi hai fregato!', 'Bravo! 👏', 'Torno subito', 'Sto pensando… 🤔', 'Ehi, ci sei? 😴',
    'Ancora tu?!', 'Buona fortuna 🍀', 'Ma che mano è questa?! 😱', 'Rilancio e prego 🙏', 'Hai il colore, lo sento 🎨',
    'Vai, vai, vai! 🚀', 'Oggi pago io 🍷', 'Zitto e gioca 🤫', 'Che botta di fortuna!', 'Il fiume è crudele…', 'Sono in tilt 🤯',
    'Fammi vedere le carte 🃏', 'Non è colpa mia 😇', 'Ci vuole un caffè ☕', 'Un altro giro! 🍻', 'Sei troppo forte 👑', 'Chi perde paga la cena 🍝', 'Offro io il caffè ☕', 'Grazie e arrivederci 👋',
  ];
  PHRASES.forEach(t => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; $('quick').appendChild(b); });
  document.querySelectorAll('.quick button').forEach(b => b.addEventListener('click', () => sendChat(b.textContent)));

  // ---------- oggetti da lanciare agli avversari (tocca un giocatore al tavolo) ----------

  // oggetti disegnati da noi, in stile cartoon lucido con contorno scuro (come quelli del tavolo PokerStars)
  const SV = (body) => '<svg viewBox="0 0 64 64" width="1em" height="1em" style="display:block;overflow:visible" stroke-linejoin="round" stroke-linecap="round">' + body + '</svg>';
  const SVGS = {
    rosa: SV('<defs><radialGradient id="gR" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#ff6a7a"/><stop offset=".55" stop-color="#d4112e"/><stop offset="1" stop-color="#7a0818"/></radialGradient></defs><path d="M33 34 C30 44 36 52 31 62" fill="none" stroke="#1d5a24" stroke-width="4"/><path d="M33 47 C24 44 20 48 18 52 C26 55 31 53 33 47Z" fill="#2f9e44" stroke="#1d5a24" stroke-width="1.5"/><path d="M33 52 C41 48 46 50 48 54 C40 58 35 57 33 52Z" fill="#37b24d" stroke="#1d5a24" stroke-width="1.5"/><path d="M14 22 C12 10 24 3 34 5 C46 4 54 13 50 26 C47 36 38 40 30 38 C20 37 15 30 14 22Z" fill="url(#gR)" stroke="#5a0614" stroke-width="2.2"/><path d="M22 16 C28 8 40 10 41 20 C42 28 33 31 28 27 C24 24 30 19 34 21" fill="none" stroke="#ff9aa6" stroke-width="2.2" opacity=".85"/><path d="M20 28 C26 34 38 34 44 26" fill="none" stroke="#7a0818" stroke-width="2" opacity=".7"/>'),
    secchio: SV('<defs><linearGradient id="gB" x1="0" x2="1"><stop offset="0" stop-color="#8fa4b8"/><stop offset=".45" stop-color="#e3edf6"/><stop offset="1" stop-color="#6b7d8f"/></linearGradient></defs><path d="M14 22 C14 4 50 4 50 22" fill="none" stroke="#3a4654" stroke-width="3"/><path d="M12 22 L18 58 C18 61 46 61 46 58 L52 22Z" fill="url(#gB)" stroke="#2d3742" stroke-width="2.4"/><ellipse cx="32" cy="22" rx="20" ry="6" fill="#4cc9f0" stroke="#2d3742" stroke-width="2.4"/><ellipse cx="29" cy="21" rx="9" ry="2.2" fill="#c9f2ff" opacity=".9"/><path d="M17 31 H47 M19 42 H45" stroke="#6b7d8f" stroke-width="2" opacity=".7"/><path d="M52 24 q4 8 1 14" fill="none" stroke="#4cc9f0" stroke-width="3"/>'),
    mattone: SV('<defs><linearGradient id="gM" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8744a"/><stop offset="1" stop-color="#a73a1c"/></linearGradient></defs><path d="M6 24 L16 14 H60 L50 24Z" fill="#f09a74" stroke="#5a1f0e" stroke-width="2.2"/><path d="M60 14 V40 L50 50 V24Z" fill="#8a2f14" stroke="#5a1f0e" stroke-width="2.2"/><rect x="6" y="24" width="44" height="26" rx="2" fill="url(#gM)" stroke="#5a1f0e" stroke-width="2.4"/><g fill="#7a2a12" opacity=".55"><circle cx="15" cy="33" r="1.8"/><circle cx="30" cy="40" r="1.5"/><circle cx="41" cy="31" r="1.7"/><circle cx="22" cy="44" r="1.2"/></g><path d="M9 27 H40" stroke="#ffd0b8" stroke-width="2" opacity=".6"/>'),
    sveglia: SV('<defs><radialGradient id="gS" cx=".4" cy=".3" r=".9"><stop offset="0" stop-color="#ff7a6a"/><stop offset="1" stop-color="#b3150c"/></radialGradient></defs><path d="M12 14 C16 4 26 4 28 10Z M52 14 C48 4 38 4 36 10Z" fill="#f2c14e" stroke="#7a5a10" stroke-width="2"/><path d="M14 56 L10 62 M50 56 L54 62" stroke="#3a2a10" stroke-width="3.5"/><circle cx="32" cy="34" r="25" fill="url(#gS)" stroke="#5a0a06" stroke-width="2.6"/><circle cx="32" cy="34" r="18.5" fill="#fffaf0" stroke="#7a1a10" stroke-width="2"/><g stroke="#3a2a20" stroke-width="2"><path d="M32 18 V21 M32 47 V50 M16 34 H19 M45 34 H48"/></g><path d="M32 34 V23 M32 34 L40 39" stroke="#1a1a1a" stroke-width="3"/><circle cx="32" cy="34" r="2.2" fill="#c0261b"/><path d="M17 20 C19 15 24 12 29 11" fill="none" stroke="#fff" stroke-width="2.4" opacity=".6"/>'),
    bastone: SV('<defs><clipPath id="cC"><path d="M22 60 V24 C22 10 30 6 38 6 C48 6 52 14 50 22 L42 22 C43 17 41 14 38 14 C34 14 31 17 31 24 V60Z"/></clipPath></defs><g clip-path="url(#cC)"><rect x="0" y="0" width="64" height="64" fill="#fff"/><g stroke="#e0262b" stroke-width="7.5"><path d="M10 66 L60 38 M10 56 L60 28 M10 46 L60 18 M10 36 L60 8 M10 26 L60 -2 M10 76 L60 48 M10 16 L60 -12"/></g></g><path d="M22 60 V24 C22 10 30 6 38 6 C48 6 52 14 50 22 L42 22 C43 17 41 14 38 14 C34 14 31 17 31 24 V60Z" fill="none" stroke="#7a1010" stroke-width="2.4"/><path d="M26 40 V26 C26 17 31 11 38 10" fill="none" stroke="#fff" stroke-width="1.8" opacity=".7"/><path d="M42 14 q6 -2 8 4" fill="none" stroke="#2f9e44" stroke-width="0"/>'),
    fazzoletti: SV('<defs><linearGradient id="gF" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#7fc4f2"/><stop offset="1" stop-color="#2d7fc0"/></linearGradient></defs><path d="M22 28 C20 12 28 6 31 18 C33 8 42 8 42 28Z" fill="#fff" stroke="#8aa0b4" stroke-width="2"/><path d="M26 24 C27 16 30 14 31 20" fill="none" stroke="#c9d8e6" stroke-width="1.5"/><path d="M8 28 H56 L52 58 H12Z" fill="url(#gF)" stroke="#1d4f7a" stroke-width="2.4"/><ellipse cx="32" cy="29" rx="16" ry="3.2" fill="#0f3a5e" stroke="#1d4f7a" stroke-width="1.5"/><circle cx="32" cy="44" r="7" fill="#e8f4ff" stroke="#1d4f7a" stroke-width="1.6"/><path d="M29 44 h6 M32 41 v6" stroke="#2d7fc0" stroke-width="2"/>'),
    ghiaccio: SV('<defs><linearGradient id="gG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8f9ff"/><stop offset=".6" stop-color="#8fdcff"/><stop offset="1" stop-color="#3fa9e0"/></linearGradient></defs><path d="M10 20 L24 8 H56 L44 20Z" fill="#f4fdff" stroke="#2d7fb0" stroke-width="2.4"/><path d="M56 8 V40 L44 54 V20Z" fill="#5fbcec" stroke="#2d7fb0" stroke-width="2.4"/><rect x="10" y="20" width="34" height="34" rx="3" fill="url(#gG)" stroke="#2d7fb0" stroke-width="2.4"/><path d="M15 26 L24 26 M15 26 V36" stroke="#fff" stroke-width="3" opacity=".85"/><circle cx="36" cy="42" r="2" fill="#fff" opacity=".7"/>'),
    crostata: SV('<defs><linearGradient id="gC" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#d8dde4"/><stop offset="1" stop-color="#8a929c"/></linearGradient></defs><path d="M8 38 H56 L50 56 C49 59 15 59 14 56Z" fill="url(#gC)" stroke="#4a525c" stroke-width="2.4"/><path d="M10 40 Q32 46 54 40" fill="none" stroke="#fff" stroke-width="2" opacity=".6"/><path d="M10 38 C6 28 14 22 18 26 C18 16 30 12 34 20 C40 12 52 18 48 28 C56 26 58 36 54 38Z" fill="#fffdf6" stroke="#b9ae92" stroke-width="2.2"/><path d="M20 30 q4 -6 9 -2 M36 27 q5 -5 9 1" fill="none" stroke="#e8dfc4" stroke-width="2"/><circle cx="32" cy="14" r="5.5" fill="#d4112e" stroke="#7a0818" stroke-width="1.8"/><path d="M32 9 q3 -6 7 -6" fill="none" stroke="#2f7a2c" stroke-width="2"/><circle cx="30.5" cy="12.5" r="1.6" fill="#ff9aa6"/>'),
    pesce: SV('<defs><linearGradient id="gP" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#4f86c6"/><stop offset=".55" stop-color="#bcd8f2"/><stop offset="1" stop-color="#f4f9ff"/></linearGradient></defs><path d="M50 32 L62 20 V44Z" fill="#3f6fa8" stroke="#1d3d66" stroke-width="2.2"/><path d="M22 12 L30 4 L40 12Z" fill="#3f6fa8" stroke="#1d3d66" stroke-width="2"/><path d="M4 32 C12 14 36 10 52 32 C36 54 12 50 4 32Z" fill="url(#gP)" stroke="#1d3d66" stroke-width="2.4"/><path d="M34 52 L42 60 L26 54Z" fill="#3f6fa8" stroke="#1d3d66" stroke-width="2"/><g fill="none" stroke="#6f9bd0" stroke-width="1.6"><path d="M34 20 q4 12 0 24 M42 24 q3 8 0 16 M26 20 q3 12 0 24"/></g><circle cx="14" cy="28" r="4.2" fill="#fff" stroke="#1d3d66" stroke-width="1.6"/><circle cx="13.5" cy="28.5" r="2" fill="#111"/><path d="M5 34 q5 3 9 1" fill="none" stroke="#1d3d66" stroke-width="1.8"/>'),
  };
  SVGS.ferrocavallo = SV('<defs><linearGradient id="gH" x1="0" x2="1"><stop offset="0" stop-color="#8e949e"/><stop offset=".5" stop-color="#f1f3f6"/><stop offset="1" stop-color="#7a808a"/></linearGradient></defs><path d="M8 6 V34 C8 62 56 62 56 34 V6 H42 V34 C42 46 22 46 22 34 V6Z" fill="url(#gH)" stroke="#3a3f47" stroke-width="2.6"/><g fill="#3a3f47"><circle cx="15" cy="14" r="2.3"/><circle cx="15" cy="26" r="2.3"/><circle cx="19" cy="45" r="2.3"/><circle cx="49" cy="14" r="2.3"/><circle cx="49" cy="26" r="2.3"/><circle cx="45" cy="45" r="2.3"/></g><path d="M11 8 V32" stroke="#fff" stroke-width="2" opacity=".7"/>');
  const THROWS = [
    ['bomba', '💣', '#ff7a1a'], ['mitra', '🔫', '#ffd54a'], ['dinamite', '🧨', '#e0261b'], ['pomodoro', '🍅', '#d6322a'], ['uovo', '🥚', '#f4c542'], ['torta', '🎂', '#fff1d8'], ['banana', '🍌', '#f6d84c'],
    ['cacca', '💩', '#6b4423'], ['scarpa', '👟', '#9aa7b5'], ['pugno', '🥊', '#e8e8e8'], ['pizza', '🍕', '#e07a2e'],
    ['birra', '🍺', '#e0a526'], ['rosa', '🌹', '#e0527a', SVGS.rosa], ['bacio', '💋', '#ff6fa5'], ['spaghetti', '🍝', '#e8a33d'],
    ['gelato', '🍦', '#ffc1d6'], ['anguria', '🍉', '#e0394a'], ['martello', '🔨', '#9aa7b5'], ['padella', '🍳', '#6b6f76'], ['ciabatta', '🩴', '#e0a526'],
    ['neve', '❄️', '#dff3ff'], ['cuore', '💘', '#ff4d7d'], ['caffe', '☕', '#6b4423'], ['razzo', '🚀', '#ff7a1a'], ['ragno', '🕷️', '#2a2a2a'],
    ['sveglia', '⏰', '#ff5a3c', SVGS.sveglia], ['fazzoletti', '🧻', '#ffffff', SVGS.fazzoletti], ['ferro', '🧲', '#d4af37'], ['ghiaccio', '🧊', '#7fd6ff', SVGS.ghiaccio], ['fuochi', '🎆', '#ff4fd8'],
    ['secchio', '🪣', '#4cc9f0', SVGS.secchio], ['mattone', '🧱', '#c4552d', SVGS.mattone], ['bastone', '🍭', '#e0262b', SVGS.bastone], ['ferrocavallo', '🐴', '#b8bcc4', SVGS.ferrocavallo],
    ['crostata', '🥧', '#fff1d8', SVGS.crostata], ['pesce', '🐟', '#7fb7e6', SVGS.pesce],
    ['spazzatura', '🗑️', '#4fb36a'], ['maialino', '🐷', '#ff9fb7'], ['gallina', '🐔', '#fff4d6'],
  ];
  THROWS.forEach(t => { const art = (window.THROWART || {})[t[0]]; if (art) t[3] = art; });     // sprite cartoon (throwart.js)
  const throwInfo = Object.fromEntries(THROWS.map(([k, e, c, svg]) => [k, { e, c, svg }]));
  const glyph = (el, info, fallback) => { if (info.svg) el.innerHTML = info.svg; else el.textContent = fallback || info.e; return el; };
  function closeThrowMenu() { $('throwMenu').hidden = true; }
  function openThrowMenu(seatEl, i, aim) {
    if (store.get('pta_thr', '1') !== '1') { toast('I lanciabili sono disattivati (Aspetto e suoni).'); return; }
    const target = S && S.seats[i]; if (!aim && !target) return;
    const m = $('throwMenu'); m.innerHTML = '';
    const h = document.createElement('div'); h.className = 'tm-head'; h.textContent = aim ? 'Scegli l\'oggetto, poi mira' : 'Lancia a ' + target.name;
    const grid = document.createElement('div'); grid.className = 'tm-grid';
    THROWS.forEach(([k, e, , svg]) => {
      const b = document.createElement('button'); b.type = 'button'; glyph(b, { svg, e }); b.setAttribute('aria-label', k);
      b.addEventListener('click', ev => { ev.stopPropagation(); closeThrowMenu(); if (aim) startAim(k); else { store.set('pta_lastthr', k); socket.emit('throw', { to: i, item: k }); } });
      grid.appendChild(b);
    });
    m.append(h, grid); m.hidden = false;
    const r = seatEl.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
    let x = r.left + r.width / 2 - mw / 2, y = r.top - mh - 8;
    if (y < 8) y = r.bottom + 8;
    m.style.left = Math.max(8, Math.min(innerWidth - mw - 8, x)) + 'px';
    m.style.top = Math.max(8, Math.min(innerHeight - mh - 8, y)) + 'px';
    Sfx.click();
  }
  $('seats').addEventListener('click', e => {
    const el = e.target.closest('.seat'); if (!el || !S || S.you < 0) return;
    const i = +el.dataset.seat;
    if (i === S.you || !S.seats[i]) return;
    e.stopPropagation(); openThrowMenu(el, i);
  });
  document.addEventListener('click', e => { if (!$('throwMenu').hidden && !e.target.closest('#throwMenu')) closeThrowMenu(); });

  // ---- mira: mirino scuro che segue il dito/mouse, verde sopra un giocatore, con la traiettoria tratteggiata dal mio posto ----
  let AIM = null;
  function endAim() { if (AIM) { AIM.stop(); AIM = null; } }
  function startAim(k) {
    if (!S || S.you < 0) return;
    const me = document.querySelector(`.seat[data-seat="${S.you}"] .ava`), info = throwInfo[k]; if (!me || !info) return;
    endAim();
    const r = me.getBoundingClientRect(), x0 = r.left + r.width / 2, y0 = r.top + r.height / 2;
    const ret = document.createElement('div'); ret.className = 'fx-reticle'; ret.style.left = x0 + 'px'; ret.style.top = (y0 - 70) + 'px'; document.body.appendChild(ret);
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'fx-traj aimline'); svg.style.animation = 'none';
    svg.innerHTML = '<path class="dots" stroke="#fff"/>'; document.body.appendChild(svg);
    const chip = document.createElement('div'); chip.className = 'fx-aimchip'; glyph(chip, info); chip.append(' Tocca un giocatore per lanciare · Esc = annulla'); document.body.appendChild(chip);
    document.body.classList.add('aiming');
    const seatAt = (x, y) => { const el = document.elementFromPoint(x, y), s = el && el.closest && el.closest('.seat'); if (!s) return null; const i = +s.dataset.seat; return i !== S.you && S.seats[i] ? i : null; };
    const aimTo = (X, Y) => {
      ret.style.left = X + 'px'; ret.style.top = Y + 'px'; ret.classList.toggle('ok', seatAt(X, Y) != null);
      const H = Math.min(150, Math.hypot(X - x0, Y - y0) * .35 + 40);
      svg.querySelector('path').setAttribute('d', `M${x0},${y0} Q${(x0 + X) / 2},${(y0 + Y) / 2 - 2 * H} ${X},${Y}`);
    };
    aimTo(x0, y0 - 70);
    const move = e => aimTo(e.clientX, e.clientY);
    const click = e => { e.preventDefault(); e.stopPropagation(); const t = seatAt(e.clientX, e.clientY); if (t != null) { store.set('pta_lastthr', k); socket.emit('throw', { to: t, item: k }); endAim(); } else if (!e.target.closest('.seat')) endAim(); };
    const key = e => { if (e.key === 'Escape') endAim(); };
    document.addEventListener('pointermove', move); document.addEventListener('click', click, true); document.addEventListener('keydown', key);
    AIM = { stop() { document.removeEventListener('pointermove', move); document.removeEventListener('click', click, true); document.removeEventListener('keydown', key); ret.remove(); svg.remove(); chip.remove(); document.body.classList.remove('aiming'); } };
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeThrowMenu(); });

  // ---- effetti speciali dei lanci (come su PokerStars) ----
  // word: scritta a fumetto · sound: suono · bits: schizzi del colpo · icons: simboli che schizzano · stain: macchia sul viso che cola
  // stuck: l'oggetto resta appiccicato · hit: forza del colpo (l'avatar trema) · explode: esplosione · fuse: miccia accesa prima di scoppiare · gun: raffica
  const FX = {
    bomba:     { word: 'BOOM!',   sound: 'boom', bits: ['#ffb300', '#ff5a1f', '#3a3a3a', '#ffd54a'], stain: true, stainColor: '#262626', stuckEmoji: '💫', hit: 3, explode: 1, icons: ['💨', '⭐'] },
    dinamite:  { word: 'KABOOM!', sound: 'boom', bits: ['#ff3b1f', '#ffd54a', '#7a1f10', '#ffffff'], stain: true, stainColor: '#2a1a14', stuckEmoji: '💫', hit: 3, explode: 2, fuse: true, icons: ['💥', '💨'] },
    mitra:     { word: 'RATATATA!', sound: 'gun', bits: ['#ffd54a', '#ffffff'], hit: 2, gun: true },
    pomodoro:  { word: 'SPLAT!', sound: 'wet',    bits: ['#d6322a', '#b3201a', '#ff6b5e'], stain: true, stuck: true,  hit: 1 },
    uovo:      { word: 'CRACK!', sound: 'wet',    bits: ['#ffffff', '#f4c542', '#fff3b0'], stain: true, stuck: true,  hit: 1 },
    torta:     { word: 'SPLAT!', sound: 'wet',    bits: ['#fff1d8', '#ffc1d6', '#ffffff'], stain: true, stuck: true,  hit: 1, icons: ['🍒'] },
    banana:    { word: 'PLOP!',  sound: 'plop',   bits: ['#f6d84c', '#e0b82a'],            stain: false, stuck: true, hit: 1, icons: ['💫'] },
    cacca:     { word: 'PLOP!',  sound: 'plop',   bits: ['#6b4423', '#8a5a2e', '#4d2f17'], stain: true, stuck: true,  hit: 1, icons: ['🪰'] },
    scarpa:    { word: 'BONK!',  sound: 'thud',   bits: ['#ffffff', '#ffd54a'],            stain: false, stuck: false, hit: 2, icons: ['⭐', '💫'] },
    pugno:     { word: 'POW!',   sound: 'thud',   bits: ['#ffffff', '#ff5a3c', '#ffd54a'], stain: false, stuck: false, hit: 3, icons: ['⭐', '💥'] },
    pizza:     { word: 'SPLAT!', sound: 'wet',    bits: ['#e07a2e', '#f2c14e', '#c0392b'], stain: true, stuck: true,  hit: 1 },
    birra:     { word: 'SPLASH!', sound: 'splash', bits: ['#e0a526', '#fff3c4', '#ffffff'], stain: true, stuck: true, hit: 1, icons: ['🫧'] },
    rosa:      { word: 'OH!',    sound: 'chime',  bits: ['#e0527a', '#ff8fb1'],            stain: false, stuck: true, hit: 1, petals: '#d61f3c', icons: ['💖'] },
    bacio:     { word: 'MUAH!',  sound: 'kiss',   bits: ['#ff6fa5', '#ff9ec4'],            stain: false, stuck: true, hit: 0, icons: ['💖', '💗'] },
    spaghetti: { word: 'SPLAT!', sound: 'wet',    bits: ['#e8a33d', '#c0392b', '#f2d27a'], stain: true, stuck: true,  hit: 1 },
    gelato:    { word: 'SPLAT!', sound: 'wet',    bits: ['#ffc1d6', '#fff1d8', '#ffffff'], stain: true, stuck: true,  hit: 1, icons: ['🍓'] },
    anguria:   { word: 'SPLASH!', sound: 'splash', bits: ['#e0394a', '#2f9e44', '#ffffff'], stain: true, stuck: true, hit: 1, icons: ['🍉'] },
    martello:  { word: 'BONK!',  sound: 'thud',   bits: ['#ffffff', '#ffd54a'],            stain: false, stuck: false, hit: 3, icons: ['⭐', '💫'] },
    padella:   { word: 'CLANG!', sound: 'thud',   bits: ['#ffffff', '#c0c4cc'],            stain: false, stuck: false, hit: 3, icons: ['⭐', '💫'] },
    ciabatta:  { word: 'SBAM!',  sound: 'thud',   bits: ['#ffffff', '#e0a526'],            stain: false, stuck: false, hit: 2, icons: ['💫'] },
    neve:      { word: 'FLOP!',  sound: 'plop',   bits: ['#ffffff', '#dff3ff'],            stain: true, stainColor: '#f4fbff', stuck: true, hit: 1, icons: ['❄️'] },
    cuore:     { word: 'AWW!',   sound: 'chime',  bits: ['#ff4d7d', '#ff9ec4'],            stain: false, stuck: true, hit: 0, icons: ['💖', '💗'] },
    caffe:     { word: 'SPLASH!', sound: 'splash', bits: ['#6b4423', '#c69c6d', '#ffffff'], stain: true, stuck: true, hit: 1, icons: ['♨️'] },
    razzo:     { word: 'FIUUU... BOOM!', sound: 'boom', bits: ['#ff7a1a', '#ffd54a', '#ff3b5c', '#ffffff'], stain: false, stuck: false, hit: 3, explode: 1, icons: ['🎆', '✨'] },
    sveglia:   { word: 'DRIIIN! SVEGLIA!', sound: 'chime', bits: ['#ff5a3c', '#ffd54a', '#ffffff'], stain: false, stuck: true, hit: 3, icons: ['🔔', '⏰', '💢'] },
    fazzoletti: { word: 'ATCIÙ!', sound: 'plop', bits: ['#ffffff', '#e8eef5'], stain: false, stuck: true, hit: 0, icons: ['🤧', '🤍', '🤍'] },
    ferro:     { word: 'FORTUNA!', sound: 'chime', bits: ['#ffd54a', '#fff3b0', '#ffffff'], stain: false, stuck: true, hit: 0, icons: ['🍀', '✨', '🌟'] },
    ghiaccio:  { word: 'BRRR!', sound: 'splash', bits: ['#7fd6ff', '#dff3ff', '#ffffff'], stain: true, stainColor: '#5ec4f2', stuck: true, hit: 2, icons: ['🧊', '💧', '❄️'] },
    fuochi:    { word: 'EVVIVA!', sound: 'boom', bits: ['#ff4fd8', '#ffd54a', '#4cc9f0', '#7dff9a', '#ffffff'], stain: false, stuck: false, hit: 1, explode: 1, icons: ['🎆', '✨', '🎇'] },
    secchio:   { word: 'SPLASH!', sound: 'splash', bits: ['#4cc9f0', '#8fe3ff', '#ffffff'], stain: true, stainColor: '#4cc9f0', stuck: true, hit: 2, water: true, icons: ['💧', '💦'] },
    mattone:   { word: 'BONK!', sound: 'thud', bits: ['#c4552d', '#e08a5a', '#ffffff'], stain: false, stuck: false, hit: 3, icons: ['⭐', '💫', '🧱'] },
    bastone:   { word: 'DOLCE!', sound: 'plop', bits: ['#e0262b', '#ffffff', '#ff7a8a'], stain: false, stuck: true, hit: 1, icons: ['🍬', '✨'] },
    ferrocavallo: { word: 'FORTUNA!', sound: 'chime', bits: ['#c9ced6', '#ffd54a', '#ffffff'], stain: false, stuck: true, hit: 1, icons: ['🍀', '✨', '🌟'] },
    crostata:  { word: 'SPLAT!', sound: 'wet', bits: ['#fffdf0', '#ffe9b0', '#ffffff'], stain: true, stainColor: '#fffdf0', stuck: true, hit: 1, icons: ['🍒', '☁️'] },
    pesce:     { word: 'SLAP!', sound: 'wet', bits: ['#7fb7e6', '#cfe8ff', '#ffffff'], hit: 2, water: true, act: 'pesce' },
    spazzatura:{ word: 'BLEAH!', sound: 'plop', bits: ['#5a8a3a', '#e8dcc4', '#ffe14d'], hit: 1, act: 'spazzatura' },
    maialino:  { word: 'OINK!',  sound: 'plop', bits: ['#ffb3c6', '#ffffff'], hit: 1, act: 'maialino' },
    gallina:   { word: 'COCCODÈ!', sound: 'plop', bits: ['#ffffff', '#ffe3a0'], hit: 1, act: 'gallina' },
    ragno:     { word: 'BRR!',   sound: 'plop',   bits: ['#2a2a2a', '#555555'],            stain: false, stuck: true, hit: 1, icons: ['🕸️', '😱'] },
  };
  const STAR = 'polygon(50% 0%,60% 18%,78% 6%,76% 27%,97% 24%,85% 42%,100% 55%,82% 62%,90% 82%,70% 76%,62% 96%,50% 80%,38% 96%,30% 76%,10% 82%,18% 62%,0% 55%,15% 42%,3% 24%,24% 27%,22% 6%,40% 18%)';

  // l'oggetto parte da chi lo lancia (che si vede bene: nome, anello e traiettoria) e colpisce l'altro giocatore con un effetto speciale
  function onThrow({ from, to, item, fromName, toName }) {
    if (store.get('pta_thr', '1') !== '1') return;     // lanciabili disattivati: nessun lancio, né inviato né visto
    const info = throwInfo[item], fx = FX[item]; if (!info || !fx) return;
    const a = document.querySelector(`.seat[data-seat="${from}"] .ava`), b = document.querySelector(`.seat[data-seat="${to}"] .ava`);
    addChat({ sys: true, text: `${fromName} lancia ${info.e} a ${toName}` }, false);
    if (!a || !b) return;
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
    const x0 = ra.left + ra.width / 2, y0 = ra.top + ra.height / 2, x1 = rb.left + rb.width / 2, y1 = rb.top + rb.height / 2;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const R = (lo, hi) => lo + Math.random() * (hi - lo);
    const put = (cls, x, y, txt) => { const d = document.createElement('div'); d.className = cls; if (txt) d.textContent = txt; d.style.left = x + 'px'; d.style.top = y + 'px'; document.body.appendChild(d); return d; };
    const gone = (el, ms) => setTimeout(() => el.remove(), ms);
    const size = rb.width;

    const bits = (x, y, n, spread, cols) => {
      for (let k = 0; k < n; k++) {
        const bit = put('fx-bit', x, y), d = R(6, 14);
        bit.style.width = bit.style.height = d + 'px'; bit.style.background = cols[k % cols.length];
        const ang = (k / n) * Math.PI * 2 + R(-.3, .3), dist = R(spread * .5, spread), t = R(550, 950);
        bit.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
          { transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist + 30}px)) scale(.4)`, opacity: 0 }],
          { duration: t, easing: 'cubic-bezier(.1,.7,.4,1)', fill: 'forwards' });
        gone(bit, t + 50);
      }
    };
    const word = (txt, dy) => {
      const w = put('fx-word', x1, y1 - size * (dy || .75), txt); w.style.setProperty('--c', info.c);
      const wb = document.createElement('i'); wb.style.clipPath = STAR; w.prepend(wb);
      w.animate([
        { transform: 'translate(-50%,-50%) scale(0) rotate(-20deg)', opacity: 0 },
        { transform: 'translate(-50%,-50%) scale(1.35) rotate(-8deg)', opacity: 1, offset: .25 },
        { transform: 'translate(-50%,-50%) scale(1) rotate(-6deg)', opacity: 1, offset: .75 },
        { transform: 'translate(-50%,-70%) scale(1.05) rotate(-6deg)', opacity: 0 },
      ], { duration: 1300, easing: 'ease-out', fill: 'forwards' });
      gone(w, 1350);
    };
    const shake = (el, amp, ms) => { if (!el || !el.isConnected) return; const m = amp, kf = [];       // vibrazione orizzontale che si smorza
      for (let i = 0; i <= 10; i++) { const d = 1 - i / 10; kf.push({ transform: `translateX(${(i % 2 ? -m : m) * d}px) rotate(${(i % 2 ? -m : m) * d / 6}deg)` }); }
      kf.push({ transform: 'translateX(0)' }); el.animate(kf, { duration: ms, easing: 'linear' }); };
    const hitYou = () => {
      if (!(S && to === S.you)) return;
      const hit = document.createElement('div'); hit.className = 'fx-hit'; hit.style.setProperty('--c', info.c); document.body.appendChild(hit); gone(hit, 700);
      try { navigator.vibrate && navigator.vibrate(fx.hit > 1 ? [60, 40, 80] : 70); } catch {}
    };

    // effetti cartoon: gelatina sul bersaglio, nuvolette bianche, stelline che girano, "giramento" di testa
    const jelly = el => { if (!el || !el.isConnected) return; el.animate([{ transform: 'scale(1,1)' }, { transform: 'scale(1.35,.65)', offset: .15 }, { transform: 'scale(.75,1.3)', offset: .32 },
      { transform: 'scale(1.18,.85)', offset: .5 }, { transform: 'scale(.93,1.08)', offset: .7 }, { transform: 'scale(1,1)' }], { duration: 750, easing: 'ease-out' }); };
    const puff = (x, y, sz, t = 600, col) => { const p = put('fx-puff', x, y); p.style.width = p.style.height = sz + 'px'; if (col) p.style.background = col;
      p.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: .95 }, { transform: `translate(calc(-50% + ${R(-14, 14)}px), calc(-50% + ${R(-26, -6)}px)) scale(1.5)`, opacity: 0 }], { duration: t, easing: 'ease-out', fill: 'forwards' }); gone(p, t + 80); };
    const dizzy = (x, y) => { const w = put('fx-dizzy', x, y - size * .55); w.innerHTML = '<s>⭐</s><s>✨</s><s>⭐</s>'; gone(w, 2000); };
    const starburst = (x, y, rad) => { for (let k = 0; k < 10; k++) { const e = put('fx-icon', x, y, k % 2 ? '⭐' : '✨'), ang = k / 10 * Math.PI * 2 + R(-.2, .2), dd = R(rad * .7, rad * 1.3);
      e.style.fontSize = R(16, 28) + 'px';
      e.animate([{ transform: 'translate(-50%,-50%) scale(.2) rotate(0)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(ang) * dd}px), calc(-50% + ${Math.sin(ang) * dd}px)) scale(1.3) rotate(${R(180, 540)}deg)`, opacity: 1, offset: .6 },
        { transform: `translate(calc(-50% + ${Math.cos(ang) * dd * 1.15}px), calc(-50% + ${Math.sin(ang) * dd * 1.15 + 18}px)) scale(.3) rotate(${R(540, 720)}deg)`, opacity: 0 }], { duration: R(800, 1100), easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' }); gone(e, 1300); } };

    // ---- scene dei personaggi: durano 1,8 s e poi svaniscono ----
    const actor = (svg, w, x, y) => { const d = put('fx-actor', x, y); d.style.width = d.style.height = w + 'px'; d.style.margin = `${-w / 2}px 0 0 ${-w / 2}px`; d.innerHTML = svg; return d; };
    const fade = (el, delay, t = 350) => { el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: t, delay, fill: 'forwards' }); gone(el, delay + t + 80); };
    const hold = (el, ms) => { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, fill: 'forwards' }); fade(el, ms - 350); };
    const acts = {
      spazzatura() {            // il secchio si capovolge: bucce, lische e mosche sull'avatar
        const bin = actor(info.svg, size * 1.2, x1, y1 - size * .9);
        bin.animate([{ transform: 'translateY(-34px) rotate(0) scale(.6)', opacity: 0 }, { transform: 'translateY(0) rotate(0) scale(1)', opacity: 1, offset: .15 },
          { transform: 'translateY(0) rotate(-155deg) scale(1.05)', offset: .34 }, { transform: 'translateY(-5px) rotate(-170deg) scale(1)', offset: .85 }, { transform: 'translateY(-14px) rotate(-170deg) scale(.9)', opacity: 0 }], { duration: 1800, easing: 'ease-out', fill: 'forwards' }); gone(bin, 1900);
        ['🍌', '🐟', '🦴', '🍎', '🥫', '🧦', '🍌', '🦴', '🐟', '🍞'].forEach((e, k) => {
          const it = put('fx-icon', x1 + R(-size * .15, size * .15), y1 - size * .75, e); it.style.fontSize = R(20, 30) + 'px';
          const dx = R(-size * .55, size * .55), dy = R(size * .15, size * .75), t = R(1000, 1300), d0 = 340 + k * 80;
          it.animate([{ transform: 'translate(-50%,-50%) scale(.4) rotate(0)', opacity: 0 }, { transform: `translate(calc(-50% + ${dx * .5}px), calc(-50% - 14px)) scale(1.1) rotate(${R(-90, 90)}deg)`, opacity: 1, offset: .2 },
            { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1) rotate(${R(-200, 200)}deg)`, opacity: 1, offset: .75 }, { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 12}px)) scale(.9) rotate(${R(-200, 200)}deg)`, opacity: 0 }],
            { duration: t, delay: d0, easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'both' }); gone(it, t + d0 + 100);
        });
        for (let k = 0; k < 5; k++) {                       // nuvolette di cattivo odore
          const st = put('fx-stink', x1 + R(-size * .4, size * .4), y1 + R(-size * .1, size * .3)); st.style.width = st.style.height = R(size * .4, size * .7) + 'px';
          st.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 }, { opacity: .75, offset: .3 }, { transform: `translate(calc(-50% + ${R(-18, 18)}px), calc(-50% - ${R(40, 80)}px)) scale(1.5)`, opacity: 0 }], { duration: 1600, delay: 500 + k * 150, fill: 'both' }); gone(st, 2300);
        }
        for (let k = 0; k < 4; k++) {                       // mosche che girano attorno all'avatar
          const fl = put('fx-icon', x1, y1, '🪰'), ph = R(0, 6.28), rx = size * R(.55, .8), ry = size * R(.35, .55), kf = [];
          for (let i = 0; i <= 36; i++) { const t = i / 36, ang = ph + t * 6.28 * 2.2; kf.push({ transform: `translate(calc(-50% + ${Math.cos(ang) * rx}px), calc(-50% + ${Math.sin(ang * 1.3) * ry - size * .2}px)) rotate(${Math.sin(ang * 3) * 20}deg)`, opacity: t > .85 ? (1 - t) / .15 : 1 }); }
          fl.animate(kf, { duration: 1800, delay: 450, fill: 'both' }); gone(fl, 2400);
        }
        setTimeout(() => shake(b, 5, 260), 330);
      },
      pesce() {                 // il pesce schiaffeggia l'avatar dimenandosi e gocciolando
        const f = actor(info.svg, size * 1.3, x1, y1 - size * .1);
        const kf = [{ transform: 'translateY(-30px) scale(.5) rotate(0)', opacity: 0 }];
        for (let i = 1; i <= 18; i++) kf.push({ transform: `translate(${(i % 2 ? -1 : 1) * 6}px, ${-Math.abs(Math.sin(i)) * 8}px) rotate(${(i % 2 ? -1 : 1) * (28 - i)}deg) scale(${1.05 + (i % 3) * .03})`, opacity: i > 15 ? (18 - i) / 3 : 1 });
        f.animate(kf, { duration: 1800, easing: 'linear', fill: 'both' }); gone(f, 1900);
        for (let k = 0; k < 30; k++) {
          const dr = put('fx-drop', x1 + R(-size * .45, size * .45), y1 - R(0, size * .3)), t = R(600, 950), d0 = k * 55, ox = R(-30, 30);
          dr.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: .95 }, { transform: `translate(calc(-50% + ${ox}px), calc(-50% + ${R(size * .6, size * 1.3)}px)) scale(.6)`, opacity: 0 }], { duration: t, delay: d0, easing: 'cubic-bezier(.4,0,1,1)', fill: 'both' }); gone(dr, t + d0 + 100);
        }
        [0, 450, 900].forEach(d => setTimeout(() => shake(b, 4, 200), d));
      },
      maialino() {              // atterra e saltella sul posto muovendo il muso, con sbuffi di polvere
        const p = actor(info.svg, size * 1.25, x1, y1 - size * .1);
        const kf = [{ transform: 'translateY(-70px) scale(.8,1.1)', opacity: 0, offset: 0 }, { transform: 'translateY(0) scale(1.25,.75)', opacity: 1, offset: .12 }];
        [[.3, -22], [.5, -16], [.68, -10]].forEach(([t, h], i) => { kf.push({ transform: `translateY(${h}px) scale(.92,1.1) rotate(${i % 2 ? 5 : -5}deg)`, offset: t - .08 }); kf.push({ transform: 'translateY(0) scale(1.15,.85)', offset: t }); });
        kf.push({ transform: 'translateY(0) scale(1)', offset: .85 }, { transform: 'translateY(0) scale(1)', opacity: 0, offset: 1 });
        p.animate(kf, { duration: 1800, easing: 'ease-in-out', fill: 'both' }); gone(p, 1900);
        [.12, .3, .5, .68].forEach(t => setTimeout(() => { for (let k = 0; k < 5; k++) { const d = put('fx-puff', x1 + R(-size * .5, size * .5), y1 + size * .42); d.style.width = d.style.height = R(10, 18) + 'px'; d.style.background = 'radial-gradient(circle at 35% 35%, #fff, #e8d9c4)';
          d.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: .9 }, { transform: `translate(calc(-50% + ${R(-26, 26)}px), calc(-50% - ${R(8, 24)}px)) scale(1.6)`, opacity: 0 }], { duration: 600, fill: 'forwards' }); gone(d, 700); } if (t > .1) Sfx.impact('plop'); }, t * 1800));
        setTimeout(() => shake(b, 3, 200), 200);
      },
      gallina() {               // starnazza su e giù perdendo piume che scendono lente
        const h = actor(info.svg, size * 1.3, x1, y1 - size * .15);
        const kf = [{ transform: 'translateY(-60px) scale(.7) rotate(-20deg)', opacity: 0 }, { transform: 'translateY(0) scale(1.1,.9)', opacity: 1, offset: .1 }];
        for (let i = 1; i <= 14; i++) kf.push({ transform: `translateY(${i % 2 ? -18 : 0}px) rotate(${(i % 2 ? -1 : 1) * 9}deg) scale(${i % 2 ? .95 : 1.05},${i % 2 ? 1.08 : .94})`, offset: .1 + i * .062 });
        kf.push({ transform: 'translateY(0) scale(1)', opacity: 0, offset: 1 });
        h.animate(kf, { duration: 1800, easing: 'ease-in-out', fill: 'both' }); gone(h, 1900);
        for (let k = 0; k < 16; k++) {
          const fe = put('fx-feather', x1 + R(-size * .6, size * .6), y1 - R(size * .1, size * .7)), t = R(1700, 2600), d0 = 120 + k * 90, sw = R(18, 40), fall = R(size * .9, size * 1.8);
          fe.animate([{ transform: 'translate(-50%,-50%) rotate(0)', opacity: 0 }, { opacity: 1, offset: .12 }, { transform: `translate(calc(-50% + ${sw}px), calc(-50% + ${fall * .5}px)) rotate(${R(60, 160)}deg)`, offset: .5 },
            { transform: `translate(calc(-50% - ${sw * .6}px), calc(-50% + ${fall}px)) rotate(${R(180, 320)}deg)`, opacity: 0 }], { duration: t, delay: d0, easing: 'ease-in-out', fill: 'both' }); gone(fe, t + d0 + 100);
        }
        [0, 300, 600, 900].forEach(d => setTimeout(() => shake(b, 3, 180), d));
      },
    };

    // 1) si vede chi sta lanciando: anello, nome e traiettoria tratteggiata fino al bersaglio
    const ringAt = (x, y, w) => { const r = put('fx-ring', x, y); r.style.setProperty('--c', info.c); r.style.width = r.style.height = w + 'px'; gone(r, 650); };
    const who = put('fx-who', x0, y0 - ra.height * .95, `${fromName} ${info.e}`); who.style.setProperty('--c', info.c);
    who.animate([{ opacity: 0, transform: 'translate(-50%,0) scale(.6)' }, { opacity: 1, transform: 'translate(-50%,-8px) scale(1)', offset: .15 },
      { opacity: 1, transform: 'translate(-50%,-8px) scale(1)', offset: .8 }, { opacity: 0, transform: 'translate(-50%,-18px) scale(1)' }], { duration: 1700, fill: 'forwards' });
    gone(who, 1750);
    const dist = Math.hypot(x1 - x0, y1 - y0), H = fx.gun ? 0 : Math.min(150, dist * .35 + 40);
    if (!still) {
      ringAt(x0, y0, ra.width);
      const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'fx-traj');
      const d = `M${x0},${y0} Q${(x0 + x1) / 2},${(y0 + y1) / 2 - 2 * H} ${x1},${y1}`;
      svg.innerHTML = `<path class="glow" d="${d}" stroke="${info.c}"/><path class="dots" d="${d}" stroke="#fff"/>`;
      document.body.appendChild(svg);
      const aim = put('fx-aim', x1, y1); aim.style.setProperty('--c', info.c); aim.style.width = aim.style.height = size * 1.1 + 'px';
      gone(svg, 2300); gone(aim, 2300);
    }

    // 2) impatto comune: onda, schizzi, scritta, colpo all'avatar, macchia che cola
    const impact = () => {
      Sfx.impact(fx.sound);
      ringAt(x1, y1, size); setTimeout(() => ringAt(x1, y1, size * 1.5), 110);
      bits(x1, y1, 16, size * 1.7, fx.bits);
      jelly(b); starburst(x1, y1, size * 1.2);
      for (let k = 0; k < 6; k++) setTimeout(() => puff(x1 + R(-size * .5, size * .5), y1 + R(-size * .4, size * .4), R(size * .5, size * .9)), k * 40);
      if (fx.hit) setTimeout(() => dizzy(x1, y1), 250);
      (fx.icons || []).forEach((ic, k) => {
        for (let j = 0; j < 3; j++) {
          const e = put('fx-icon', x1, y1, ic), ang = R(0, Math.PI * 2), dd = R(size * .6, size * 1.5), t = R(900, 1500);
          e.animate([{ transform: 'translate(-50%,-50%) scale(.4) rotate(0)', opacity: 1 },
            { transform: `translate(calc(-50% + ${Math.cos(ang) * dd}px), calc(-50% + ${Math.sin(ang) * dd - 30}px)) scale(1.2) rotate(${R(-90, 90)}deg)`, opacity: 0 }],
            { duration: t, easing: 'ease-out', fill: 'forwards', delay: j * 90 + k * 60 });
          gone(e, t + 400);
        }
      });
      word(fx.word, fx.act ? 1.9 : undefined);
      if (fx.act && acts[fx.act]) acts[fx.act]();
      if (fx.petals) for (let k = 0; k < 16; k++) {        // rosa: i petali si staccano e scendono ondeggiando sul tavolo
        const pt = put('fx-petal', x1 + R(-size * .5, size * .5), y1 - R(0, size * .5)), sw = R(18, 46), fall = R(size * 1.2, size * 2.8), t = R(2000, 3400);
        pt.style.background = fx.petals; pt.style.setProperty('--r', R(0, 90) + 'deg');
        pt.animate([{ transform: 'translate(-50%,-50%) rotate(0)', opacity: 1 }, { transform: `translate(calc(-50% + ${sw}px), calc(-50% + ${fall * .45}px)) rotate(${R(120, 240)}deg)`, opacity: 1, offset: .45 },
          { transform: `translate(calc(-50% - ${sw * .6}px), calc(-50% + ${fall}px)) rotate(${R(300, 560)}deg)`, opacity: 0 }], { duration: t, delay: k * 60, easing: 'ease-in-out', fill: 'forwards' });
        gone(pt, t + k * 60 + 100);
      }
      if (fx.water) for (let k = 0; k < 18; k++) {         // acqua: gocce che colano giù per gravità
        const dr = put('fx-drop', x1 + R(-size * .6, size * .6), y1 - R(size * .2, size * .7)), fall = R(size * 1.1, size * 2.4), t = R(700, 1400);
        dr.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: .95 }, { transform: `translate(calc(-50% + ${R(-20, 20)}px), calc(-50% + ${fall}px)) scale(.6)`, opacity: 0 }], { duration: t, delay: k * 35, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
        gone(dr, t + k * 35 + 100);
      }
      if (fx.hit) shake(b, fx.hit * 7, 150 + fx.hit * 130);
      if (fx.stain || fx.stuck) {
        const st = put('fx-stain', x1, y1); st.style.setProperty('--c', fx.stainColor || fx.bits[0]); st.style.width = st.style.height = size + 'px';
        if (fx.stain) { st.innerHTML = '<i class="blob"></i><i class="drip d1"></i><i class="drip d2"></i><i class="drip d3"></i>'; st.querySelector('.blob').style.setProperty('--c2', fx.stainColor ? '#4a4a4a' : (fx.bits[1] || fx.bits[0])); }
        if (fx.stuck || fx.stuckEmoji) { const sk = document.createElement('span'); sk.className = 'stuck'; glyph(sk, fx.stuckEmoji ? { e: fx.stuckEmoji } : info); st.appendChild(sk); }
        gone(st, 5200);
      }
      hitYou();
    };

    // 3) esplosione (bomba e dinamite): palla di fuoco, lampo, fumo e tutto il tavolo che trema
    const explode = () => {
      const big = fx.explode === 2, fb = put('fx-fireball', x1, y1); fb.style.width = fb.style.height = size * (big ? 3.4 : 2.8) + 'px';
      fb.animate([{ transform: 'translate(-50%,-50%) scale(.15)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: .95, offset: .35 }, { transform: 'translate(-50%,-50%) scale(1.25)', opacity: 0 }],
        { duration: 650, easing: 'ease-out', fill: 'forwards' });
      gone(fb, 700);
      const fl = document.createElement('div'); fl.className = 'fx-flash'; document.body.appendChild(fl); gone(fl, 450);
      ringAt(x1, y1, size * 1.4); setTimeout(() => ringAt(x1, y1, size * 2), 120);
      for (let k = 0; k < (big ? 7 : 5); k++) {
        const sm = put('fx-icon smoke', x1 + R(-size * .5, size * .5), y1 + R(-size * .3, size * .3), '💨'), t = R(1000, 1700);
        sm.animate([{ transform: 'translate(-50%,-50%) scale(.5)', opacity: .9 }, { transform: `translate(calc(-50% + ${R(-40, 40)}px), calc(-50% - ${R(50, 110)}px)) scale(${R(1.4, 2.4)})`, opacity: 0 }], { duration: t, easing: 'ease-out', fill: 'forwards', delay: k * 50 });
        gone(sm, t + 400);
      }
      bits(x1, y1, big ? 30 : 22, size * 2.4, fx.bits);
      const g = $('game'); if (g) g.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-9px,5px)' }, { transform: 'translate(8px,-6px)' }, { transform: 'translate(-6px,-3px)' }, { transform: 'translate(4px,3px)' }, { transform: 'translate(0,0)' }], { duration: big ? 520 : 420, easing: 'ease-out' });
    };

    // 4) mitra: raffica di proiettili in linea retta, con i buchi che restano sul viso
    const shoot = () => {
      const ang = Math.atan2(y1 - y0, x1 - x0), ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
      const gx = x0 + ux * ra.width * .8, gy = y0 + uy * ra.width * .8;
      const gun = put('fx-gun', gx, gy, '🔫'); gone(gun, 1500);
      gun.animate([{ transform: 'translate(-50%,-50%) scale(.3)' }, { transform: 'translate(-50%,-50%) scale(1.2)', offset: .15 }, { transform: 'translate(-50%,-50%) scale(1)', offset: .85 }, { transform: 'translate(-50%,-50%) scale(.2)' }], { duration: 1500 });
      Sfx.impact('gun');
      const st = put('fx-stain', x1, y1); st.style.width = st.style.height = size + 'px'; gone(st, 5600);
      const N = 14;
      for (let k = 0; k < N; k++) setTimeout(() => {
        const fl = put('fx-muzzle', gx, gy); gone(fl, 120);
        const off = R(-size * .32, size * .32), tx = x1 + nx * off, ty = y1 + ny * off;
        const tr = put('fx-tracer', gx, gy); tr.style.setProperty('--a', ang + 'rad');
        const an = tr.animate([{ transform: `translate(-50%,-50%) rotate(${ang}rad)`, opacity: 1 }, { transform: `translate(calc(-50% + ${tx - gx}px), calc(-50% + ${ty - gy}px)) rotate(${ang}rad)`, opacity: 1 }],
          { duration: 170, easing: 'ease-in', fill: 'forwards' });
        an.onfinish = () => {
          tr.remove(); bits(tx, ty, 4, size * .6, fx.bits); shake(b, 3, 90);
          if (k < 9) { const h = document.createElement('i'); h.className = 'hole'; h.style.left = (50 + (off / size) * 100) + '%'; h.style.top = (50 + R(-32, 32)) + '%'; st.appendChild(h); }
        };
      }, k * 70);
      setTimeout(() => { word(fx.word, .85); hitYou(); }, 320);
    };

    if (still) { if (fx.explode) { Sfx.impact(fx.sound); } return impact(); }
    if (fx.gun) return shoot();
    Sfx.whoosh();
    // chi lancia fa un piccolo scatto
    a.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
    // traiettoria ad arco: l'oggetto si ingrandisce a metà volo (come se venisse verso di te) e gira su se stesso
    const dur = 600;
    const spin = (Math.random() < .5 ? -1 : 1) * R(540, 900), STEPS = 14;
    const path = alpha => Array.from({ length: STEPS + 1 }, (_, k) => {
      const t = k / STEPS, x = (x1 - x0) * t, y = (y1 - y0) * t - 4 * H * t * (1 - t), sc = t < .14 ? .8 + .35 * (t / .14) : 1.15 + .65 * Math.sin(Math.PI * t) ** 2;
      const sq = .22 * Math.sin(t * Math.PI * 6), end = t > .93 ? 1 - (t - .93) * 5 : 1;      // gomma: si schiaccia e si allunga mentre vola
      return { transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(${sc * (1 + sq) * end}, ${sc * (1 - sq) * (t > .93 ? 1 + (t - .93) * 5 : 1)}) rotate(${spin * t}deg)`, opacity: alpha };
    });
    let last = null;
    for (let k = 1; k <= 8; k++) setTimeout(() => { const t = k / 9, px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t - 4 * H * t * (1 - t); puff(px, py, 18 + 10 * Math.sin(Math.PI * t), 520); }, dur * k / 9);
    [3, 2, 1, 0].forEach(k => {                    // scia: tre copie sbiadite che inseguono l'oggetto
      const f = put(k ? 'flyer ghost' : 'flyer', x0, y0); glyph(f, info);
      const an = f.animate(path(k ? .38 - k * .1 : 1), { duration: dur, delay: k * 45, easing: 'cubic-bezier(.35,.05,.65,.95)', fill: 'both' });
      an.onfinish = () => f.remove();
      if (!k) last = an;
    });
    last.onfinish = () => {
      document.querySelectorAll('.flyer').forEach(f => f.remove());
      if (fx.fuse) {                                // dinamite: resta attaccata con la miccia che sfrigola, poi scoppia
        Sfx.fuse();
        const stk = put('fx-stick', x1, y1, info.e); gone(stk, 1000);
        const sp = document.createElement('span'); sp.textContent = '✨'; stk.appendChild(sp);
        stk.animate([{ transform: 'translate(-50%,-50%) scale(1.5) rotate(-15deg)' }, { transform: 'translate(-50%,-50%) scale(1.2) rotate(10deg)', offset: .3 }, { transform: 'translate(-50%,-50%) scale(1.35) rotate(-8deg)', offset: .6 }, { transform: 'translate(-50%,-50%) scale(1.5) rotate(6deg)' }], { duration: 900 });
        setTimeout(() => { explode(); impact(); }, 900);
      } else { if (fx.explode) explode(); impact(); }
    };
  }

  // ---- barra con codice e bui: verticale a sinistra, la si sposta trascinandola (doppio tocco: torna a sinistra) ----
  (function () {
    const el = document.querySelector('.topinfo'); if (!el) return;
    const KEY = 'pta_infopos';
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    function place(x, y) {
      const w = el.offsetWidth, h = el.offsetHeight;
      el.style.left = clamp(x, 0, innerWidth - w) + 'px'; el.style.top = clamp(y, 0, innerHeight - h) + 'px';
    }
    function home() { if (innerWidth <= 480 && innerHeight > innerWidth) place(54, 6); else if (innerHeight <= 520 && innerWidth > innerHeight) place((innerWidth - el.offsetWidth) / 2, 3); else place(6, Math.round(innerHeight * .34)); }
    function load() {
      let p = null; try { p = JSON.parse(store.get(KEY, 'null')); } catch {}
      if (p && typeof p.x === 'number') place(p.x * innerWidth, p.y * innerHeight); else home();
    }
    let drag = null;
    el.addEventListener('pointerdown', e => { drag = { dx: e.clientX - el.offsetLeft, dy: e.clientY - el.offsetTop }; el.setPointerCapture(e.pointerId); el.classList.add('dragging'); });
    el.addEventListener('pointermove', e => { if (drag) place(e.clientX - drag.dx, e.clientY - drag.dy); });
    const end = () => { if (!drag) return; drag = null; el.classList.remove('dragging'); store.set(KEY, JSON.stringify({ x: el.offsetLeft / innerWidth, y: el.offsetTop / innerHeight })); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('dblclick', () => { store.set(KEY, 'null'); home(); });
    window.addEventListener('resize', load);
    new MutationObserver(load).observe(el, { childList: true, subtree: true, characterData: true });
    load();
  })();

  // ---- chipleader del momento (si aggiorna a ogni mano, non durante la mano) ----
  let leaderCache = -1, leaderHand = -1;
  function leaderSeat() {
    if (!S || !S.started || !S.handNo) { leaderCache = -1; return -1; }
    if (S.phase === 'waiting' || S.phase === 'showdown' || leaderHand !== S.handNo) {
      leaderHand = S.handNo;
      const alive = S.seats.map((p, i) => (p && p.stack + (p.bet || 0) > 0 ? { i, v: p.stack + (p.bet || 0) } : null)).filter(Boolean);
      leaderCache = -1;
      if (alive.length >= 2) { const mx = Math.max(...alive.map(a => a.v)), top = alive.filter(a => a.v === mx); if (top.length === 1) leaderCache = top[0].i; }
    }
    return leaderCache >= 0 && S.seats[leaderCache] ? leaderCache : -1;
  }

  // ---- particelle: pioggia di soldi e carte, coriandoli, stelle filanti, fuochi d'artificio ----
  const fxc = $('fxCanvas'), cx2 = fxc.getContext('2d');
  let parts = [], spawners = [], raf = 0, lastT = 0;
  const MONEY = ['💵', '💰', '🪙', '💶', '🃏', '♠️', '♥️', '♦️', '♣️'];
  const COLS = ['#ffd54a', '#ff4d6d', '#4dd2ff', '#7dff6b', '#c77dff', '#ff9f1c', '#ffffff'];
  const rnd = (lo, hi) => lo + Math.random() * (hi - lo), pick = a => a[Math.floor(Math.random() * a.length)];
  function fxSize() { const d = Math.min(2, devicePixelRatio || 1); fxc.width = innerWidth * d; fxc.height = innerHeight * d; cx2.setTransform(d, 0, 0, d, 0, 0); }
  window.addEventListener('resize', () => { if (raf) fxSize(); });
  const spawn = {
    money: () => parts.push(Math.random() < .5
      ? { k: 'coin', x: rnd(0, innerWidth), y: -30, vx: rnd(-25, 25), vy: rnd(170, 300), r: rnd(9, 15), ph: rnd(0, 6.3), sp: rnd(4, 9) }
      : { k: 'note', x: rnd(0, innerWidth), y: -30, vx: rnd(-30, 30), vy: rnd(120, 220), w: rnd(34, 48), a: rnd(-.6, .6), va: rnd(-1.6, 1.6), ph: rnd(0, 6.3) }),
    confetti: () => parts.push({ k: 'conf', c: pick(COLS), x: rnd(0, innerWidth), y: -10, vx: rnd(-30, 30), vy: rnd(90, 210), w: rnd(6, 11), a: rnd(0, 6.3), va: rnd(-8, 8), ph: rnd(0, 6.3) }),
    streamer: () => parts.push({ k: 'stream', c: pick(COLS), x: rnd(0, innerWidth), y: -20, vy: rnd(70, 140), len: rnd(90, 170), ph: rnd(0, 6.3), amp: rnd(8, 18) }),
    rocket: () => parts.push({ k: 'rocket', x: rnd(innerWidth * .12, innerWidth * .88), y: innerHeight + 10, vx: rnd(-40, 40), vy: -rnd(480, 680), ty: rnd(innerHeight * .12, innerHeight * .45), c: pick(COLS) }),
    star: () => { const l = Math.random() < .5; parts.push({ k: 'shoot', x: l ? rnd(-40, innerWidth * .4) : rnd(innerWidth * .6, innerWidth + 40), y: rnd(-20, innerHeight * .35), vx: (l ? 1 : -1) * rnd(380, 560), vy: rnd(180, 300), life: rnd(.9, 1.4), age: 0 }); },
  };
  function explodeRocket(r) {
    Sfx.firework();
    const n = 64, col2 = pick(COLS), sp = rnd(120, 300);
    for (let i = 0; i < n; i++) { const an = (i / n) * Math.PI * 2, v = sp * rnd(.55, 1); parts.push({ k: 'spark', x: r.x, y: r.y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, c: i % 3 ? r.c : col2, life: rnd(1.1, 1.9), age: 0 }); }
  }
  function fxLoop(now) {
    const dt = Math.min(.05, (now - lastT) / 1000 || .016); lastT = now;
    cx2.clearRect(0, 0, innerWidth, innerHeight);
    spawners = spawners.filter(sp => { sp.left -= dt; if (sp.left <= 0) return false; sp.acc += dt; while (sp.acc >= sp.every) { sp.acc -= sp.every; sp.fn(); } return true; });
    const keep = [];
    for (const q of parts) {
      let alive = true;
      if (q.k === 'emoji') { q.ph += dt * 2; q.x += (q.vx + Math.sin(q.ph) * 30) * dt; q.y += q.vy * dt; q.a += q.va * dt; alive = q.y < innerHeight + 40;
        cx2.save(); cx2.translate(q.x, q.y); cx2.rotate(q.a); cx2.font = q.s + 'px serif'; cx2.textAlign = 'center'; cx2.textBaseline = 'middle'; cx2.fillText(q.t, 0, 0); cx2.restore(); }
      else if (q.k === 'coin') { q.ph += dt * q.sp; q.x += q.vx * dt; q.y += q.vy * dt; alive = q.y < innerHeight + 30;
        const sx = Math.abs(Math.cos(q.ph)) * .9 + .1;
        cx2.save(); cx2.translate(q.x, q.y); cx2.scale(sx, 1);
        const g = cx2.createRadialGradient(-q.r * .3, -q.r * .3, 1, 0, 0, q.r); g.addColorStop(0, '#fff3a8'); g.addColorStop(.6, '#f2b705'); g.addColorStop(1, '#a86f00');
        cx2.fillStyle = g; cx2.beginPath(); cx2.arc(0, 0, q.r, 0, 7); cx2.fill();
        cx2.strokeStyle = '#8a5a00'; cx2.lineWidth = 1.5; cx2.beginPath(); cx2.arc(0, 0, q.r * .72, 0, 7); cx2.stroke();
        cx2.fillStyle = '#8a5a00'; cx2.font = '700 ' + q.r + 'px sans-serif'; cx2.textAlign = 'center'; cx2.textBaseline = 'middle'; cx2.fillText('$', 0, 1); cx2.restore(); }
      else if (q.k === 'note') { q.ph += dt * 2.2; q.x += (q.vx + Math.sin(q.ph) * 36) * dt; q.y += q.vy * dt; q.a += q.va * dt; alive = q.y < innerHeight + 40;
        const h = q.w * .48, sy = Math.abs(Math.cos(q.ph * .8)) * .75 + .25;
        cx2.save(); cx2.translate(q.x, q.y); cx2.rotate(q.a); cx2.scale(1, sy);
        cx2.fillStyle = '#6fbf73'; cx2.strokeStyle = '#2f7d3a'; cx2.lineWidth = 2; cx2.beginPath(); cx2.roundRect(-q.w / 2, -h / 2, q.w, h, 3); cx2.fill(); cx2.stroke();
        cx2.strokeStyle = 'rgba(255,255,255,.55)'; cx2.lineWidth = 1; cx2.strokeRect(-q.w / 2 + 4, -h / 2 + 4, q.w - 8, h - 8);
        cx2.fillStyle = '#2f7d3a'; cx2.beginPath(); cx2.arc(0, 0, h * .28, 0, 7); cx2.fill();
        cx2.fillStyle = '#d8f5da'; cx2.font = '700 ' + h * .4 + 'px sans-serif'; cx2.textAlign = 'center'; cx2.textBaseline = 'middle'; cx2.fillText('$', 0, 1); cx2.restore(); }
      else if (q.k === 'conf') { q.ph += dt * 3; q.x += (q.vx + Math.sin(q.ph) * 40) * dt; q.y += q.vy * dt; q.a += q.va * dt; alive = q.y < innerHeight + 20;
        cx2.save(); cx2.translate(q.x, q.y); cx2.rotate(q.a); cx2.scale(1, Math.cos(q.a * 2)); cx2.fillStyle = q.c; cx2.fillRect(-q.w / 2, -q.w / 4, q.w, q.w / 2); cx2.restore(); }
      else if (q.k === 'stream') { q.y += q.vy * dt; q.ph += dt * 4; alive = q.y - q.len < innerHeight;
        cx2.save(); cx2.strokeStyle = q.c; cx2.lineWidth = 4; cx2.lineCap = 'round'; cx2.beginPath();
        for (let i = 0; i <= q.len; i += 6) { const x = q.x + Math.sin(q.ph + i * .06) * q.amp, y = q.y - i; i ? cx2.lineTo(x, y) : cx2.moveTo(x, y); }
        cx2.stroke(); cx2.restore(); }
      else if (q.k === 'rocket') { q.x += q.vx * dt; q.y += q.vy * dt; q.vy *= .985;
        cx2.save(); cx2.fillStyle = '#fff'; cx2.shadowColor = q.c; cx2.shadowBlur = 10; cx2.beginPath(); cx2.arc(q.x, q.y, 2.6, 0, 7); cx2.fill(); cx2.restore();
        if (q.y <= q.ty || q.vy > -70) { explodeRocket(q); alive = false; } }
      else if (q.k === 'spark') { q.age += dt; q.vy += 140 * dt; q.vx *= .985; q.vy *= .985; q.x += q.vx * dt; q.y += q.vy * dt; alive = q.age < q.life;
        cx2.save(); cx2.globalCompositeOperation = 'lighter'; cx2.globalAlpha = Math.max(0, 1 - q.age / q.life); cx2.fillStyle = q.c; cx2.beginPath(); cx2.arc(q.x, q.y, 2.6, 0, 7); cx2.fill(); cx2.restore(); }
      else if (q.k === 'shoot') { q.age += dt; q.x += q.vx * dt; q.y += q.vy * dt; alive = q.age < q.life;
        const tx = q.x - q.vx * .12, ty = q.y - q.vy * .12, gr = cx2.createLinearGradient(tx, ty, q.x, q.y); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,240,170,.95)');
        cx2.save(); cx2.strokeStyle = gr; cx2.lineWidth = 3; cx2.lineCap = 'round'; cx2.beginPath(); cx2.moveTo(tx, ty); cx2.lineTo(q.x, q.y); cx2.stroke();
        cx2.font = '20px serif'; cx2.textAlign = 'center'; cx2.textBaseline = 'middle'; cx2.fillText('⭐', q.x, q.y); cx2.restore(); }
      if (alive) keep.push(q);
    }
    parts = keep;
    if (parts.length || spawners.length) raf = requestAnimationFrame(fxLoop);
    else { raf = 0; cx2.clearRect(0, 0, innerWidth, innerHeight); fxc.hidden = true; }
  }
  function fxStart() { if (raf) return; fxc.hidden = false; fxSize(); lastT = performance.now(); raf = requestAnimationFrame(fxLoop); }
  const every = (fn, per, sec) => { spawners.push({ fn, every: per, left: sec, acc: 0 }); fxStart(); };
  const moneyRain = sec => every(spawn.money, .055, sec);                   // soldi e carte che piovono
  function celebrate(sec) {                                                  // fuochi, soldi, coriandoli e stelle filanti
    every(spawn.rocket, .42, sec); every(spawn.money, .1, sec); every(spawn.confetti, .018, sec); every(spawn.streamer, .22, sec); every(spawn.star, 1.1, sec);
  }

  // ---- tavolo dei finalisti (restano 2 giocatori) e premiazione del vincitore ----
  let finalOn = false, champKey = '', champTimer = 0;
  function closeChamp() { $('champ').hidden = true; clearTimeout(champTimer); spawners = []; $('spots').hidden = !(S && S.final && !S.champion); }
  $('champ').addEventListener('click', closeChamp);

  // ---- video dei festeggiamenti: lo disegniamo noi su un canvas e lo registriamo (verticale, ~7 secondi) per condividerlo su WhatsApp ----
  async function victoryVideo(name, avatar) {
    const W = 540, H = 960, FPS = 30, DUR = 7;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
    let avBmp = null;
    try { const r = await fetch(new URL(avSrc(avatar), location.href).href); avBmp = await createImageBitmap(await r.blob()); } catch {}
    let stream = cv.captureStream(FPS), actx = null;
    try {                                                   // fanfara sintetica registrata insieme al video
      actx = new (window.AudioContext || window.webkitAudioContext)(); const dest = actx.createMediaStreamDestination(), g = actx.createGain(); g.gain.value = .5; g.connect(dest);
      const t0 = actx.currentTime + .1;
      [[523, 0], [659, .18], [784, .36], [1047, .56], [784, 1.0], [1047, 1.2], [1319, 1.5]].forEach(([f, t], i) => {
        const o = actx.createOscillator(), e = actx.createGain(); o.type = i > 3 ? 'triangle' : 'square'; o.frequency.value = f;
        e.gain.setValueAtTime(0, t0 + t); e.gain.linearRampToValueAtTime(.4, t0 + t + .03); e.gain.exponentialRampToValueAtTime(.001, t0 + t + (i === 6 ? 1.6 : .4));
        o.connect(e); e.connect(g); o.start(t0 + t); o.stop(t0 + t + 1.8);
      });
      for (let k = 0; k < 9; k++) {                          // scoppi dei fuochi d'artificio
        const t = t0 + 1.4 + k * .55, n = actx.createBufferSource(), b = actx.createBuffer(1, actx.sampleRate * .35, actx.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
        n.buffer = b; const e = actx.createGain(); e.gain.value = .35; n.connect(e); e.connect(g); n.start(t);
      }
      dest.stream.getAudioTracks().forEach(tr => stream.addTrack(tr));
    } catch { actx = null; }
    const mimes = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    const mime = (window.MediaRecorder && mimes.find(m => MediaRecorder.isTypeSupported(m))) || '';
    if (!mime) throw new Error('nessun formato video disponibile');
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2500000 }), chunks = [];
    rec.ondataavailable = e => e.data && e.data.size && chunks.push(e.data);
    const done = new Promise(ok => { rec.onstop = ok; });

    const P = [];                                            // coriandoli e scintille
    const R = (a, b) => a + Math.random() * (b - a), COLORS = ['#ffd54a', '#ff4d6d', '#4dd2ff', '#7dff6b', '#c77dff', '#ff9f1c', '#ffffff'];
    const burst = (x, y) => { const col = COLORS[Math.floor(R(0, COLORS.length))]; for (let i = 0; i < 70; i++) { const a = i / 70 * 6.283, v = R(80, 260); P.push({ k: 's', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: i % 3 ? col : '#fff', life: R(1, 1.8), age: 0 }); } };
    const shortName = String(name || '').toUpperCase();
    let last = performance.now(), start = last, nextBurst = .8, confAcc = 0;
    rec.start(200);
    await new Promise(ok => {
      const frame = now => {
        const t = (now - start) / 1000, dt = Math.min(.05, (now - last) / 1000); last = now;
        // sfondo con raggi di luce che girano
        const bg = c.createRadialGradient(W / 2, H * .42, 40, W / 2, H * .42, H * .75); bg.addColorStop(0, '#5a1a2a'); bg.addColorStop(1, '#0d0608'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
        c.save(); c.translate(W / 2, H * .42); c.rotate(t * .25);
        for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.fillStyle = 'rgba(255,213,74,.07)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-60, -H); c.lineTo(60, -H); c.fill(); } c.restore();
        // fuochi e coriandoli
        if (t > nextBurst && t < DUR - .8) { burst(R(W * .15, W * .85), R(H * .12, H * .4)); nextBurst += R(.45, .7); }
        confAcc += dt * 60; while (confAcc >= 1) { confAcc--; P.push({ k: 'c', x: R(0, W), y: -10, vx: R(-30, 30), vy: R(120, 260), c: COLORS[Math.floor(R(0, COLORS.length))], w: R(6, 12), a: R(0, 6.3), va: R(-8, 8) }); }
        for (let i = P.length - 1; i >= 0; i--) {
          const q = P[i]; q.x += q.vx * dt; q.y += q.vy * dt;
          if (q.k === 's') { q.vy += 120 * dt; q.age += dt; if (q.age > q.life) { P.splice(i, 1); continue; } c.globalAlpha = 1 - q.age / q.life; c.fillStyle = q.c; c.fillRect(q.x - 2, q.y - 2, 4, 4); c.globalAlpha = 1; }
          else { q.a += q.va * dt; if (q.y > H + 20) { P.splice(i, 1); continue; } c.save(); c.translate(q.x, q.y); c.rotate(q.a); c.fillStyle = q.c; c.fillRect(-q.w / 2, -q.w / 4, q.w, q.w / 2); c.restore(); }
        }
        // testi che entrano uno dopo l'altro
        const pop = (t0, f) => { const u = Math.max(0, Math.min(1, (t - t0) / .5)); return u ? f(u, 1 + .35 * Math.sin(u * Math.PI) * (1 - u)) : null; };
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 12;
        pop(.1, (u, sc) => { c.save(); c.translate(W / 2, H * .17); c.scale(sc * u, sc * u); c.font = '120px serif'; c.fillText('🏆', 0, 0); c.restore(); });
        pop(.5, (u, sc) => { c.save(); c.translate(W / 2, H * .30); c.scale(sc, sc); c.globalAlpha = u; c.fillStyle = '#ffd54a'; c.font = '700 54px system-ui, sans-serif'; c.fillText('VINCITORE', 0, 0); c.restore(); });
        pop(.9, (u, sc) => {
          const cy = H * .46, r = 92; c.save(); c.translate(W / 2, cy); c.scale(sc * u, sc * u);
          c.beginPath(); c.arc(0, 0, r + 8, 0, 6.283); c.fillStyle = '#ffd54a'; c.fill();
          c.save(); c.beginPath(); c.arc(0, 0, r, 0, 6.283); c.clip(); if (avBmp) c.drawImage(avBmp, -r, -r, r * 2, r * 2); else { c.fillStyle = '#7a1f1f'; c.fillRect(-r, -r, r * 2, r * 2); c.font = '90px serif'; c.fillText('🃏', 0, 0); } c.restore(); c.restore(); });
        pop(1.3, (u, sc) => { c.save(); c.translate(W / 2, H * .64); c.scale(sc, sc); c.globalAlpha = u; c.fillStyle = '#fff'; let fs = 76; c.font = `800 ${fs}px system-ui, sans-serif`; while (c.measureText(shortName).width > W - 60 && fs > 24) { fs -= 4; c.font = `800 ${fs}px system-ui, sans-serif`; } c.fillText(shortName, 0, 0); c.restore(); });
        pop(1.9, (u) => { c.globalAlpha = u; c.fillStyle = '#ffe9a8'; c.font = '600 34px system-ui, sans-serif'; c.fillText('ha vinto la partita! 🎉', W / 2, H * .73); c.globalAlpha = 1; });
        c.shadowBlur = 0; c.fillStyle = 'rgba(255,255,255,.75)'; c.font = '600 26px system-ui, sans-serif'; c.fillText('♠ ♥  SOCIALPOKER  ♦ ♣', W / 2, H * .93);
        if (t >= DUR) return ok(); requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    rec.stop(); await done; stream.getTracks().forEach(t => t.stop()); if (actx) actx.close().catch(() => {});
    const blob = new Blob(chunks, { type: mime.split(';')[0] });
    return { blob, ext: /mp4/.test(mime) ? 'mp4' : 'webm' };
  }
  window.__ptaTest = { victoryVideo, onThrow, get S() { return S; } };   // solo per i collaudi automatici
  async function shareVictory() {
    const ch = S && S.champion; if (!ch) return;
    const btn = $('champVideo'); btn.disabled = true; btn.textContent = '🎬 Preparo il video…';
    try {
      const { blob, ext } = await victoryVideo(ch.name, ch.avatar);
      const file = new File([blob], `Vincitore-${ch.name.replace(/[^\w]+/g, '_')}.${ext}`, { type: blob.type });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'SOCIALPOKER', text: `🏆 ${ch.name} ha vinto la partita!` }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      toast('Video salvato (cartella Download): invialo su WhatsApp dal tuo telefono o da WhatsApp Web.');
    } catch (e) { toast('Non riesco a creare il video su questo dispositivo.'); }
    finally { btn.disabled = false; btn.textContent = '🎬 Video per WhatsApp'; }
  }
  $('champVideo').addEventListener('click', e => { e.stopPropagation(); clearTimeout(champTimer); shareVictory(); });
  function endgameFx(first) {
    const final = !!(S && S.final), ch = S && S.champion ? S.champion : null;
    $('finalBanner').hidden = !(final && !ch);
    if (!ch && !$('champ').hidden) closeChamp();
    $('spots').hidden = !(final || ch);                                     // riflettori sul tavolo fino alla fine della partita
    if (final && !finalOn) { finalOn = true; if (!first) { Sfx.gong(); moneyRain(15); } }
    else if (!final) finalOn = false;
    const key = ch ? S.code + '|' + ch.name + '|' + S.handNo : '';
    if (ch && champKey !== key) {
      champKey = key;
      if (!first) {
        $('champName').textContent = ch.name.toUpperCase(); $('champ').hidden = false; Sfx.triumph(); celebrate(16);
        clearTimeout(champTimer); champTimer = setTimeout(closeChamp, 22000);
      }
    } else if (!ch) champKey = '';
  }

  document.querySelectorAll('.emoji button').forEach(b => b.addEventListener('click', () => { $('chatInput').value += b.textContent; $('chatInput').focus(); }));

  // ---------- varie ----------
  let toastT;
  function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 2600); }

  renderBack();
  if (roomCode) { $('home').hidden = true; $('game').hidden = false; }
  connect();
})();
