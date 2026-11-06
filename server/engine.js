// Motore Texas Hold'em No-Limit — logica autorevole lato server
const crypto = require('crypto');

const RANKS = '23456789TJQKA';
const SUITS = 'shdc';
const HAND_NAMES = ['Carta alta', 'Coppia', 'Doppia coppia', 'Tris', 'Scala',
  'Colore', 'Full', 'Poker', 'Scala colore'];

function newDeck() {
  const d = [];
  for (const r of RANKS) for (const s of SUITS) d.push(r + s);
  for (let i = d.length - 1; i > 0; i--) {            // Fisher-Yates con RNG crittografico
    const j = crypto.randomInt(i + 1);
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

const rv = c => RANKS.indexOf(c[0]) + 2;

// Punteggio di 5 carte: array confrontabile [categoria, ...spareggi]
function eval5(cards) {
  const v = cards.map(rv).sort((a, b) => b - a);
  const flush = cards.every(c => c[1] === cards[0][1]);
  const uniq = [...new Set(v)];
  let straightHigh = 0;
  if (uniq.length === 5) {
    if (v[0] - v[4] === 4) straightHigh = v[0];
    else if (v[0] === 14 && v[1] === 5) straightHigh = 5;   // A-2-3-4-5
  }
  const cnt = {};
  v.forEach(x => cnt[x] = (cnt[x] || 0) + 1);
  const groups = Object.entries(cnt).map(([r, n]) => [n, +r])
    .sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const byGroup = groups.map(g => g[1]);
  if (straightHigh && flush) return [8, straightHigh];
  if (groups[0][0] === 4) return [7, ...byGroup];
  if (groups[0][0] === 3 && groups[1][0] === 2) return [6, ...byGroup];
  if (flush) return [5, ...v];
  if (straightHigh) return [4, straightHigh];
  if (groups[0][0] === 3) return [3, ...byGroup];
  if (groups[0][0] === 2 && groups[1][0] === 2) return [2, ...byGroup];
  if (groups[0][0] === 2) return [1, ...byGroup];
  return [0, ...v];
}

function cmp(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] || 0) - (b[i] || 0);
    if (d) return d;
  }
  return 0;
}

function best7(cards) {
  let best = null, bestCards = null;
  const n = cards.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    const five = cards.filter((_, i) => i !== a && i !== b);
    const s = eval5(five);
    if (!best || cmp(s, best) > 0) { best = s; bestCards = five; }
  }
  let name = HAND_NAMES[best[0]];
  if (best[0] === 8 && best[1] === 14) name = 'Scala reale';
  return { score: best, cards: bestCards, name };
}

class Table {
  constructor(opts = {}) {
    this.maxSeats = opts.maxSeats || 9;
    this.seats = Array(this.maxSeats).fill(null);
    this.sb = opts.sb || 10;
    this.bb = opts.bb || 20;
    this.startStack = opts.startStack || 1000;
    this.dealer = -1;
    this.phase = 'waiting';
    this.board = [];
    this.handNo = 0;
    this.result = null;
    this.log = [];
    this.dead = 0;          // bui pagati da chi è in sit-out (soldi morti nel piatto)
    this.vDealer = -1;      // giro dei bui che comprende anche chi è in sit-out
  }

  // ---------- giocatori ----------
  addPlayer(p, seat) {
    if (seat == null) seat = this.seats.findIndex(s => !s);
    if (seat < 0 || this.seats[seat]) return -1;
    this.seats[seat] = Object.assign({
      stack: this.startStack, invested: p.stack != null ? p.stack : this.startStack, buyins: 1, hole: [], bet: 0, total: 0,
      folded: true, allIn: false, acted: false, inHand: false, sittingOut: false,
    }, p);
    return seat;
  }
  removePlayer(seat) {
    const p = this.seats[seat];
    if (!p) return;
    if (p.inHand && !p.folded && this.inProgress()) {
      p.leaving = true;
      if (this.toAct === seat) this.act(seat, 'fold');
      else {
        p.folded = true;
        if (this.live().length === 1) this.finishFold();
        else if (this.toAct >= 0 && this.roundComplete()) this.endStreet();
      }
    }
    if (!(p.inHand && this.inProgress())) this.seats[seat] = null;
    else p.leaving = true;
  }
  rebuy(seat, amount = this.startStack) {
    const p = this.seats[seat];
    if (!p || p.stack > 0 || (p.inHand && this.inProgress())) return false;
    p.stack = amount; p.buyins++; p.invested = (p.invested || 0) + amount; p.sittingOut = false;
    return true;
  }
  inProgress() { return ['preflop', 'flop', 'turn', 'river'].includes(this.phase); }
  eligible() {
    return this.seats.map((p, i) => p && p.stack > 0 && !p.sittingOut && !p.leaving ? i : -1)
      .filter(i => i >= 0);
  }
  nextFrom(i, pred) {
    for (let k = 1; k <= this.maxSeats; k++) {
      const j = (i + k) % this.maxSeats;
      if (this.seats[j] && pred(this.seats[j], j)) return j;
    }
    return -1;
  }
  canAct(p) { return p && p.inHand && !p.folded && !p.allIn; }
  live() { return this.seats.map((p, i) => p && p.inHand && !p.folded ? i : -1).filter(i => i >= 0); }

  // ---------- mano ----------
  startHand() {
    const elig = this.eligible();
    if (elig.length < 2) return false;
    this.seats.forEach(p => {
      if (!p) return;
      Object.assign(p, { hole: [], bet: 0, total: 0, folded: true, allIn: false, acted: false, inHand: false, shown: null, showReq: false, deadPaid: 0 });
    });
    elig.forEach(i => Object.assign(this.seats[i], { inHand: true, folded: false, startStack: this.seats[i].stack }));
    // sit-out: niente carte, ma quando il giro dei bui passa da loro li pagano (soldi morti nel piatto)
    this.dead = 0;
    const seated = (p, j) => p && p.stack > 0 && !p.leaving && (p.inHand || p.sitOut);
    this.vDealer = this.nextFrom(this.vDealer < 0 ? this.maxSeats - 1 : this.vDealer, seated);
    const vSb = this.nextFrom(this.vDealer, seated), vBb = this.nextFrom(vSb, seated);
    [[vSb, this.sb], [vBb, this.bb]].forEach(([i, amt], k) => {
      const p = this.seats[i];
      if (i < 0 || !p || p.inHand || !p.sitOut || (k === 1 && vBb === vSb)) return;
      const a = Math.min(amt, p.stack);
      p.stack -= a; p.deadPaid += a; this.dead += a;
      this.addLog(`${p.name} (sit-out) paga il ${k ? 'big' : 'small'} blind di ${a}`);
    });
    this.handNo++;
    this.dealer = this.nextFrom(this.dealer < 0 ? this.maxSeats - 1 : this.dealer, p => p.inHand);
    this.deck = newDeck();
    this.board = [];
    this.result = null;
    this.autoRunout = false;
    const headsUp = elig.length === 2;
    const sbSeat = headsUp ? this.dealer : this.nextFrom(this.dealer, p => p.inHand);
    const bbSeat = this.nextFrom(sbSeat, p => p.inHand);
    this.sbSeat = sbSeat; this.bbSeat = bbSeat;
    this.post(sbSeat, this.sb);
    this.post(bbSeat, this.bb);
    this.currentBet = this.bb;
    this.minRaise = this.bb;
    for (let r = 0; r < 2; r++) {
      let i = sbSeat;
      do { this.seats[i].hole.push(this.deck.pop()); i = this.nextFrom(i, p => p.inHand); } while (i !== sbSeat);
    }
    this.phase = 'preflop';
    this.toAct = this.nextFrom(bbSeat, p => this.canAct(p));
    this.addLog(`— Mano n. ${this.handNo} —`);
    this.checkRoundEnd(true);
    return true;
  }
  post(seat, amt) {
    const p = this.seats[seat];
    const a = Math.min(amt, p.stack);
    p.stack -= a; p.bet += a; p.total += a;
    if (p.stack === 0) p.allIn = true;
  }

  legal(seat) {
    const p = this.seats[seat];
    if (!this.inProgress() || this.toAct !== seat || !this.canAct(p)) return null;
    const toCall = Math.min(this.currentBet - p.bet, p.stack);
    const maxTo = p.bet + p.stack;
    const minTo = Math.min(this.currentBet + this.minRaise, maxTo);
    return {
      canCheck: toCall === 0, toCall,
      canRaise: maxTo > this.currentBet && !p.acted,
      minTo, maxTo, pot: this.potTotal(),
    };
  }
  potTotal() { return this.seats.reduce((s, p) => s + (p ? p.total : 0), 0) + (this.dead || 0); }

  act(seat, action, amount) {
    const L = this.legal(seat);
    if (!L) return false;
    const p = this.seats[seat];
    const name = p.name;
    if (action === 'fold') {
      p.folded = true; this.addLog(`${name} passa`);
    } else if (action === 'check') {
      if (!L.canCheck) return false;
      this.addLog(`${name} fa check`);
    } else if (action === 'call') {
      if (L.toCall === 0) { this.addLog(`${name} fa check`); }
      else { this.post(seat, L.toCall); this.addLog(`${name} chiama ${L.toCall}${p.allIn ? ' (all-in)' : ''}`); }
    } else if (action === 'raise') {
      if (!L.canRaise) return false;
      let to = Math.floor(Number(amount));
      if (!Number.isFinite(to)) return false;
      to = Math.max(L.minTo, Math.min(to, L.maxTo));
      const raiseSize = to - this.currentBet;
      const wasBet = this.currentBet === 0;
      this.post(seat, to - p.bet);
      if (raiseSize >= this.minRaise) {
        this.minRaise = raiseSize;
        this.seats.forEach((q, j) => { if (q && j !== seat && this.canAct(q)) q.acted = false; });
      }
      this.currentBet = Math.max(this.currentBet, to);
      this.addLog(`${name} ${wasBet ? 'punta' : 'rilancia a'} ${to}${p.allIn ? ' (all-in)' : ''}`);
    } else return false;
    p.acted = true;
    this.afterAction(seat);
    return true;
  }

  afterAction(seat) {
    if (this.live().length === 1) return this.finishFold();
    this.checkRoundEnd(false, seat);
  }

  roundComplete() {
    const can = this.seats.filter(p => this.canAct(p));
    if (can.length === 0) return true;
    if (can.length === 1) {
      const p = can[0];
      const others = this.seats.filter(q => q && q.inHand && !q.folded && q !== p);
      const maxOther = Math.max(0, ...others.map(q => q.bet));
      if (p.bet >= this.currentBet && (p.acted || p.bet >= maxOther)) return true;
    }
    return can.every(p => p.acted && p.bet === this.currentBet);
  }

  checkRoundEnd(initial, from) {
    if (!this.roundComplete()) {
      if (!initial) this.toAct = this.nextFrom(from, p => this.canAct(p));
      return;
    }
    this.endStreet();
  }

  returnUncalled() {
    const inv = this.seats.filter(p => p && p.inHand && p.bet > 0);
    if (!inv.length) return;
    const sorted = [...inv].sort((a, b) => b.bet - a.bet);
    const top = sorted[0], second = sorted[1] ? sorted[1].bet : 0;
    if (top.bet > second) {
      const d = top.bet - second;
      top.bet -= d; top.total -= d; top.stack += d;
      if (top.stack > 0) top.allIn = false;
    }
  }

  endStreet() {
    this.returnUncalled();
    this.seats.forEach(p => { if (p) { p.bet = 0; p.acted = false; } });
    this.currentBet = 0;
    this.minRaise = this.bb;
    const can = this.seats.filter(p => this.canAct(p)).length;
    if (this.phase === 'river') return this.showdown();
    if (can < 2) {                       // nessuno può più puntare: si scoprono le carte
      this.autoRunout = true;
      this.toAct = -1;
      return;                            // il server chiama dealNext() con una pausa
    }
    this.dealNext();
  }

  dealNext() {
    const next = { preflop: 'flop', flop: 'turn', turn: 'river' }[this.phase];
    if (!next) return this.showdown();
    this.deck.pop();                     // carta bruciata
    const n = next === 'flop' ? 3 : 1;
    for (let i = 0; i < n; i++) this.board.push(this.deck.pop());
    this.phase = next;
    this.addLog(`${{ flop: 'Flop', turn: 'Turn', river: 'River' }[next]}: ${this.board.join(' ')}`);
    if (this.autoRunout) {
      if (next === 'river') this.showdown();
      return;
    }
    this.toAct = this.nextFrom(this.dealer, p => this.canAct(p));
    if (this.roundComplete()) this.endStreet();
  }

  finishFold() {
    this.returnUncalled();
    const w = this.live()[0];
    const pot = this.potTotal();
    this.seats[w].stack += pot;
    this.addLog(`${this.seats[w].name} vince ${pot}`);
    this.finish([{ amount: pot, winners: [w], hand: null }], false);
  }

  showdown() {
    this.returnUncalled();
    this.autoRunout = false;
    const liveSeats = this.live();
    const res = {};
    liveSeats.forEach(i => {
      const p = this.seats[i];
      res[i] = best7(p.hole.concat(this.board));
      p.shown = { name: res[i].name, cards: res[i].cards };
    });
    // side pot
    const contrib = this.seats.map(p => (p && p.inHand ? p.total : 0));
    const levels = [...new Set(liveSeats.map(i => contrib[i]))].sort((a, b) => a - b);
    const pots = [];
    let prev = 0;
    levels.forEach((L, k) => {
      let amt = 0;
      contrib.forEach(c => { amt += Math.min(c, L) - Math.min(c, prev); });
      if (k === levels.length - 1) contrib.forEach(c => { amt += Math.max(0, c - L); });
      const elig = liveSeats.filter(i => contrib[i] >= L);
      if (amt > 0) pots.push({ amount: amt, elig });
      prev = L;
    });
    if (this.dead && pots.length) pots[0].amount += this.dead;      // i bui dei sit-out vanno nel piatto principale
    const out = [];
    pots.forEach(pot => {
      let best = null, winners = [];
      pot.elig.forEach(i => {
        const c = best ? cmp(res[i].score, best) : 1;
        if (c > 0) { best = res[i].score; winners = [i]; } else if (c === 0) winners.push(i);
      });
      // ordine dal primo a sinistra del mazziere (per la fiche dispari)
      winners.sort((a, b) => ((a - this.dealer - 1 + this.maxSeats) % this.maxSeats) - ((b - this.dealer - 1 + this.maxSeats) % this.maxSeats));
      const share = Math.floor(pot.amount / winners.length);
      let rest = pot.amount - share * winners.length;
      winners.forEach(i => { this.seats[i].stack += share + (rest-- > 0 ? 1 : 0); });
      out.push({ amount: pot.amount, winners, hand: res[winners[0]].name });
      this.addLog(`${winners.map(i => this.seats[i].name).join(' e ')} ${winners.length > 1 ? 'dividono' : 'vince'} ${pot.amount} con ${res[winners[0]].name}`);
    });
    this.finish(out, true);
  }

  finish(pots, showdown) {
    this.phase = 'showdown';
    this.toAct = -1;
    this.result = { pots, showdown };
    this.seats.forEach(p => { if (p) { p.bet = 0; p.total = 0; } });
    this.deltas = this.seats.map(p => (p && p.inHand ? p.stack - p.startStack : (p && p.deadPaid ? -p.deadPaid : null)));
    this.dead = 0;
    this.seats.forEach((p, i) => {
      if (!p) return;
      if (p.leaving) this.seats[i] = null;
      else if (p.stack === 0) p.sittingOut = true;
    });
  }

  addLog(s) { this.log.push(s); this.logSeq = (this.logSeq || 0) + 1; if (this.log.length > 60) this.log.shift(); }
}

module.exports = { Table, best7, eval5, cmp, newDeck, HAND_NAMES };
