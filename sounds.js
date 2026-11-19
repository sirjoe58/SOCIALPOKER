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
    fold() { tone({ type: 'sine', f0: 1400, f1: 260, dur: 0.45, vo
 
   
