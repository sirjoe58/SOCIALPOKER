// Collaudo del motore: valutazione mani + migliaia di mani giocate da bot casuali
const assert = require('assert');
const { Table, best7, cmp } = require('./engine');

const B = s => best7(s.split(' '));
const cases = [
  ['As Ks Qs Js Ts 2d 3c', 'Scala reale'],
  ['9h 8h 7h 6h 5h Ad Ac', 'Scala colore'],
  ['Ad Ac Ah As 2d 3c 4h', 'Poker'],
  ['Kd Kc Kh 2s 2d 3c 4h', 'Full'],
  ['2h 7h 9h Jh Kh Ad Ac', 'Colore'],
  ['Ah 2d 3c 4s 5h Kd Qc', 'Scala'],
  ['7h 7d 7c As Kd 2c 4h', 'Tris'],
  ['7h 7d 5c 5s Kd 2c 4h', 'Doppia coppia'],
  ['7h 7d 5c 9s Kd 2c 4h', 'Coppia'],
  ['Ah Jd 5c 9s Kd 2c 4h', 'Carta alta'],
];
cases.forEach(([c, n]) => assert.strictEqual(B(c).name, n, c));
// confronti
assert(cmp(B('Ah 2d 3c 4s 5h Kd Qc').score, B('6h 2d 3c 4s 5h Kd Qc').score) < 0, 'scala ruota < scala al 6');
assert(cmp(B('Ah Ad Kc Ks 2h 3d 9c').score, B('Ah Ad Qc Qs Kh 3d 9c').score) > 0, 'doppia coppia AK > AQ');
assert(cmp(B('Ah Ad Kc 7s 2h 3d 9c').score, B('Ah Ad Qc 7s 2h 3d 9c').score) > 0, 'kicker');
assert(cmp(B('As Ks 2c 3d 4h 8h 9h').score, B('Ac Kc 2c 3d 4h 8h 9h').score) === 0, 'pareggio');
console.log('Valutazione mani: OK');

// ---- simulazione ----
function bot(t) {
  const s = t.toAct, L = t.legal(s);
  const r = Math.random();
  if (L.canRaise && r < 0.18) return t.act(s, 'raise', L.minTo + Math.floor(Math.random() * (L.maxTo - L.minTo + 1) * (Math.random() < 0.3 ? 1 : 0.2)));
  if (r < 0.15 && !L.canCheck) return t.act(s, 'fold');
  return t.act(s, L.canCheck ? 'check' : 'call');
}

let hands = 0, showdowns = 0, splits = 0, sidepots = 0;
for (let game = 0; game < 300; game++) {
  const n = 2 + (game % 10);
  const t0 = n > 9;
  const t = new Table({ maxSeats: 11, sb: 5, bb: 10, startStack: 200 + Math.floor(Math.random() * 800) });
  for (let i = 0; i < n; i++) t.addPlayer({ name: 'G' + i });
  let invested = t.seats.reduce((s, p) => s + (p ? p.stack : 0), 0);
  for (let h = 0; h < 60; h++) {
    t.seats.forEach(p => { if (p) p.sitOut = p.stack > 0 && Math.random() < 0.15; if (p) p.sittingOut = p.stack === 0 || p.sitOut; });
    if (!t.startHand()) {
      if (t.seats.some(p => p && p.sitOut)) { t.seats.forEach(p => { if (p) { p.sitOut = false; p.sittingOut = p.stack === 0; } }); continue; }
      // ricarica qualcuno per continuare
      const broke = t.seats.findIndex(p => p && p.stack === 0);
      if (broke < 0) break;
      t.rebuy(broke); invested += t.startStack; continue;
    }
    hands++;
    let guard = 0;
    while (t.inProgress()) {
      if (t.autoRunout) t.dealNext();
      else { assert(t.toAct >= 0, 'toAct valido'); assert(bot(t), 'azione legale'); }
      if (++guard > 500) throw new Error('mano infinita');
      // conservazione durante la mano
      const tot = t.seats.reduce((s, p) => s + (p ? p.stack + p.total : 0), 0) + (t.dead || 0);
      assert.strictEqual(tot, invested, 'fiches conservate in mano');
    }
    assert.strictEqual(t.phase, 'showdown');
    const tot = t.seats.reduce((s, p) => s + (p ? p.stack : 0), 0);
    assert.strictEqual(tot, invested, 'fiches conservate a fine mano');
    if (t.result.showdown) showdowns++;
    if (t.result.pots.some(p => p.winners.length > 1)) splits++;
    if (t.result.pots.length > 1) sidepots++;
    assert.strictEqual(t.board.length === 5 || !t.result.showdown, true);
    // occasionalmente un giocatore se ne va a metà
    if (Math.random() < 0.02) { const i = t.seats.findIndex(p => p); t.removePlayer(i); invested -= 0; }
    invested = t.seats.reduce((s, p) => s + (p ? p.stack : 0), 0);
  }
}
console.log(`Simulazione OK: ${hands} mani, ${showdowns} showdown, ${splits} piatti divisi, ${sidepots} con side pot`);

// ---- caso pilota: side pot ----
const t = new Table({ sb: 5, bb: 10, startStack: 1000 });
['A', 'B', 'C'].forEach(n => t.addPlayer({ name: n }));
t.seats[0].stack = 50; t.seats[1].stack = 200; t.seats[2].stack = 1000;
t.startHand();
// truccato: A miglior mano, B seconda, C peggiore
t.seats[0].hole = ['As', 'Ah']; t.seats[1].hole = ['Ks', 'Kh']; t.seats[2].hole = ['7c', '2d'];
{ const L = ['9s', '3c', '4d', '8h', '6c', 'Jd', '2s', 'Qc'];
  const used = new Set(L.concat(['As', 'Ah', 'Ks', 'Kh', '7c', '2d']));
  t.deck = t.deck.filter(c => !used.has(c)).concat(L.reverse()); }
while (t.inProgress()) {
  if (t.autoRunout) { t.dealNext(); continue; }
  const L = t.legal(t.toAct);
  if (L.canRaise) t.act(t.toAct, 'raise', L.maxTo); else t.act(t.toAct, 'call');
}
assert.strictEqual(t.seats[0].stack, 150, 'A vince il piatto principale 3x50');
assert.strictEqual(t.seats[1].stack, 300, 'B vince il side pot 2x150');
assert.strictEqual(t.seats[2].stack, 800, 'C perde 200');
console.log('Side pot: OK');
