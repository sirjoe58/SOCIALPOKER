/* Effetti sonori in stile cartone animato, sintetizzati con Web Audio (nessun file esterno) */
window.Sfx = (() => {
  let ctx = null, master = null;
  const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch { return d; } },
               set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
  let enabled = ls.get('pta_sound', '1') === '1';
  let volume = +ls.get('pta_volume', '70') / 100;

  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
      master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  // iOS/Android: l'audio parte solo dopo un tocco
  ['pointerdown', 'keydown', 'touchstart'].forEach(e => window.addEventListener(e, () => ac(), { once: false, passive: true }));

  // ---- mattoncini ----
  function tone({ type = 'sine', f0 = 440, f1 = null, t = 0, dur = 0.2, vol = 0.3, attack = 0.005, curve = 'exp', vib = 0, vibRate = 0 }) {
    const c = ac(); if (!c || !enabled) return;
    const now = c.currentTime + t;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, now);
    if (f1) {
      if (curve === 'exp') o.frequency.exponentialRampToValueAtTime(f1, now + dur);
      else o.frequency.linearRampToValueAtTime(f1, now + dur);
    }
    if (vib) {                                           // vibrato da cartone
      const l = c.createOscillator(), lg = c.createGain();
      l.frequency.value = vibRate; lg.gain.value = vib; l.connect(lg).connect(o.frequency);
      l.start(now); l.stop(now + dur + 0.05);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(vol, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g).connect(master);
    o.start(now); o.stop(now + dur + 0.05);
  }
  function noise({ t = 0, dur = 0.12, vol = 0.25, from = 3000, to = 800, q = 1.2 }) {
    const c = ac(); if (!c || !enabled) return;
    const now = c.currentTime + t;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q;
    bp.frequency.setValueAtTime(from, now); bp.frequency.exponentialRampToValueAtTime(to, now + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(bp).connect(g).connect(master); src.start(now);
  }

  const S = {
    // carta che vola sul tavolo: "fwip"
    card(t = 0) { noise({ t, dur: 0.09, vol: 0.35, from: 5000, to: 1200, q: 0.8 }); },
    deal() { for (let i = 0; i < 4; i++) S.card(i * 0.07); },
    flip() { S.card(0); tone({ type: 'triangle', f0: 1200, f1: 1800, t: 0.03, dur: 0.06, vol: 0.08 }); },
    // fiches: tintinnio
    chips(n = 3) {
      for (let i = 0; i < n; i++) {
        const t = i * 0.045 + Math.random() * 0.02;
        tone({ type: 'sine', f0: 2600 + Math.random() * 900, t, dur: 0.07, vol: 0.12 });
        tone({ type: 'triangle', f0: 5200 + Math.random() * 800, t, dur: 0.04, vol: 0.05 });
      }
    },
    // check: "toc toc" sul tavolo
    check() {
      tone({ type: 'sine', f0: 180, f1: 90, dur: 0.09, vol: 0.5 }); noise({ dur: 0.04, vol: 0.2, from: 900, to: 400 });
      tone({ type: 'sine', f0: 190, f1: 95, t: 0.13, dur: 0.09, vol: 0.45 }); noise({ t: 0.13, dur: 0.04, vol: 0.18, from: 900, to: 400 });
    },
    // passa: fischietto che scende (slide whistle)
    fold() { noise({ dur: 0.34, vol: 0.28, from: 4200, to: 500, q: 0.7 }); noise({ t: 0.08, dur: 0.22, vol: 0.14, from: 2600, to: 380, q: 0.6 }); },
    // punta/rilancia: "boing" a molla
    raise() {
      tone({ type: 'sine', f0: 140, f1: 520, dur: 0.32, vol: 0.32, vib: 40, vibRate: 16 });
      S.chips(4);
    },
    // all-in: fischio che sale + rullo
    allin() {
      tone({ type: 'sine', f0: 300, f1: 1700, dur: 0.6, vol: 0.2, curve: 'lin', vib: 25, vibRate: 10 });
      for (let i = 0; i < 8; i++) noise({ t: 0.05 + i * 0.055, dur: 0.05, vol: 0.18, from: 400, to: 180, q: 0.7 });
      tone({ type: 'square', f0: 98, t: 0.55, dur: 0.25, vol: 0.12 });
      S.chips(6);
    },
    // tocca a te: "din-don" campanello
    turn() {
      tone({ type: 'triangle', f0: 1318.5, dur: 0.35, vol: 0.28 });
      tone({ type: 'triangle', f0: 987.8, t: 0.16, dur: 0.5, vol: 0.28 });
    },
    // ultimi secondi
    tick() { tone({ type: 'square', f0: 1800, dur: 0.03, vol: 0.06 }); },
    // vittoria: fanfara
    win() {
      const notes = [523.3, 659.3, 784, 1046.5];
      notes.forEach((f, i) => tone({ type: 'square', f0: f, t: i * 0.11, dur: 0.18, vol: 0.09 }));
      tone({ type: 'square', f0: 784, t: 0.5, dur: 0.12, vol: 0.09 });
      tone({ type: 'square', f0: 1046.5, t: 0.62, dur: 0.45, vol: 0.11, vib: 12, vibRate: 7 });
      tone({ type: 'triangle', f0: 261.6, t: 0.62, dur: 0.45, vol: 0.12 });
      S.chips(8);
    },
    // piatto vinto da un altro: fiches che scivolano via
    collect() { S.chips(5); noise({ dur: 0.25, vol: 0.12, from: 2000, to: 600, q: 0.6 }); },
    // persa allo showdown: "uaa-uaa" (trombone triste, breve)
    lose() {
      [392, 370, 349.2].forEach((f, i) => tone({ type: 'sawtooth', f0: f, t: i * 0.22, dur: 0.22, vol: 0.06 }));
      tone({ type: 'sawtooth', f0: 329.6, f1: 300, t: 0.66, dur: 0.6, vol: 0.06, vib: 6, vibRate: 6 });
    },
    // oggetto lanciato: "fiuuu" in volo e "splat" all'arrivo
    whoosh() { noise({ dur: 0.3, vol: 0.16, from: 500, to: 3200, q: 0.7 }); },
    // musica trionfale per il vincitore: rullo di timpani, fanfara di ottoni e accordo finale con piatti (circa 10 secondi)
    triumph() {
      for (let k = 0; k < 14; k++) tone({ type: 'sine', f0: 95, f1: 55, t: k * 0.085, dur: 0.16, vol: 0.22 + k * 0.012 });
      const brass = (f, t, d, v = 0.13) => {
        tone({ type: 'sawtooth', f0: f, t, dur: d, vol: v, attack: 0.03, vib: d > 0.5 ? 4 : 0, vibRate: 5 });
        tone({ type: 'square', f0: f * 2, t, dur: d, vol: v * 0.35, attack: 0.03 });
        tone({ type: 'triangle', f0: f / 2, t, dur: d, vol: v * 0.7, attack: 0.03 });
      };
      [[392, 1.3, .16], [392, 1.5, .16], [392, 1.7, .16], [523.25, 1.9, .75], [392, 2.8, .2], [523.25, 3.05, .2], [659.25, 3.3, 1.0],
       [587.33, 4.4, .2], [523.25, 4.65, .2], [587.33, 4.9, .2], [659.25, 5.15, .2], [698.46, 5.4, .2], [783.99, 5.65, 1.3]].forEach(([f, t, d]) => brass(f, t, d));
      [523.25, 659.25, 783.99, 1046.5].forEach(f => brass(f, 7.2, 2.6, 0.12));
      brass(130.81, 7.2, 2.6, 0.2); brass(196, 7.2, 2.6, 0.14);
      noise({ t: 7.2, dur: 2.6, vol: 0.2, from: 9000, to: 2500, q: 0.6 });
      for (let k = 0; k < 6; k++) tone({ type: 'sine', f0: 100, f1: 50, t: 7.2 + k * 0.12, dur: 0.2, vol: 0.4 });
    },
    // finale: gong, fanfara del vincitore e botti dei fuochi d'artificio
    gong() { tone({ type: 'sine', f0: 110, f1: 70, dur: 1.6, vol: 0.4 }); tone({ type: 'triangle', f0: 220, f1: 140, dur: 1.2, vol: 0.15 }); },
    fanfare() { [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, k) => tone({ type: 'triangle', f0: f, t: k * 0.16, dur: k > 3 ? 0.5 : 0.2, vol: 0.2 })); },
    firework() { noise({ dur: 0.35, vol: 0.18, from: 2600, to: 300, q: 0.7 }); tone({ type: 'sine', f0: 200, f1: 60, dur: 0.25, vol: 0.2 }); },
    // miccia che sfrigola (dinamite)
    fuse() { for (let k = 0; k < 9; k++) noise({ t: k * 0.1, dur: 0.07, vol: 0.1, from: 4500, to: 2500, q: 1.4 }); },
    // impatto dell'oggetto, diverso a seconda del tipo
    impact(kind) {
      if (kind === 'boom') { noise({ dur: 0.9, vol: 0.55, from: 1400, to: 90, q: 0.5 }); tone({ type: 'sine', f0: 120, f1: 28, dur: 0.8, vol: 0.55 }); tone({ type: 'sawtooth', f0: 70, f1: 30, t: 0.02, dur: 0.5, vol: 0.18 }); return; }
      if (kind === 'gun') { for (let k = 0; k < 14; k++) { noise({ t: k * 0.07, dur: 0.05, vol: 0.28, from: 3800, to: 600, q: 0.8 }); tone({ type: 'square', f0: 190, f1: 70, t: k * 0.07, dur: 0.04, vol: 0.1 }); } return; }
      if (kind === 'thud') { tone({ type: 'sine', f0: 160, f1: 45, dur: 0.22, vol: 0.45 }); noise({ dur: 0.1, vol: 0.3, from: 900, to: 200, q: 0.8 }); }
      else if (kind === 'splash') { noise({ dur: 0.4, vol: 0.3, from: 3200, to: 500, q: 0.6 }); [0.05, 0.14, 0.22].forEach(t => tone({ type: 'sine', f0: 700 + t * 3000, f1: 300, t, dur: 0.08, vol: 0.1 })); }
      else if (kind === 'plop') { tone({ type: 'sine', f0: 520, f1: 140, dur: 0.14, vol: 0.3 }); tone({ type: 'sine', f0: 400, f1: 110, t: 0.12, dur: 0.14, vol: 0.22 }); }
      else if (kind === 'kiss') { tone({ type: 'sine', f0: 700, f1: 1700, dur: 0.07, vol: 0.2 }); tone({ type: 'sine', f0: 1700, f1: 900, t: 0.07, dur: 0.06, vol: 0.14 }); }
      else if (kind === 'chime') { tone({ type: 'triangle', f0: 880, dur: 0.25, vol: 0.14 }); tone({ type: 'triangle', f0: 1318.5, t: 0.1, dur: 0.35, vol: 0.12 }); }
      else S.splat();
    },
    splat() { noise({ dur: 0.2, vol: 0.32, from: 1800, to: 260, q: 0.9 }); tone({ type: 'sine', f0: 230, f1: 80, dur: 0.18, vol: 0.2 }); },
    // messaggio in chat: "pop" di bolla
    chat() { tone({ type: 'sine', f0: 380, f1: 1100, dur: 0.09, vol: 0.22 }); },
    // nuovo giocatore al tavolo: "toot-toot"
    join() { tone({ type: 'square', f0: 660, dur: 0.08, vol: 0.06 }); tone({ type: 'square', f0: 880, t: 0.1, dur: 0.12, vol: 0.06 }); },
    click() { tone({ type: 'triangle', f0: 900, dur: 0.03, vol: 0.08 }); },
    // i bui salgono: squillo di trombetta
    level() {
      tone({ type: 'sawtooth', f0: 392, dur: 0.14, vol: 0.07 });
      tone({ type: 'sawtooth', f0: 523.3, t: 0.15, dur: 0.14, vol: 0.07 });
      tone({ type: 'sawtooth', f0: 659.3, t: 0.3, dur: 0.4, vol: 0.08, vib: 10, vibRate: 7 });
    },
  };

  return {
    ...S,
    get enabled() { return enabled; },
    setEnabled(v) { enabled = !!v; ls.set('pta_sound', v ? '1' : '0'); },
    get volume() { return volume; },
    setVolume(v) { volume = v; ls.set('pta_volume', Math.round(v * 100)); if (master) master.gain.value = v; },
    demo() { S.deal(); setTimeout(S.check, 400); setTimeout(S.raise, 800); setTimeout(S.fold, 1300); setTimeout(S.win, 1900); },
  };
})();
