/* Plays the day and night shift of the warehouse duel without a browser. Run: npm test */
const assert = require('node:assert');
const path = require('node:path');
for (const f of ['deal', 'duel', 'shifts']) require(path.join(__dirname, '..', 'js', f + '.js'));
const { SHIFTS: S, random } = globalThis.PT, r = random(5), text = JSON.stringify;

// Stacking: whatever is dragged where, everything fits.
let stack = S.shuffle(r);
for (let i = 0; i < 3000; i++) { stack = S.move(stack, r() % 9, r() % 40 - 10); assert(S.goodStack(stack), text(stack)); }
const on = S.move({ x: [0, 3, 5, 8, 10, 13], at: [1, 16, 20] }, 0, 18);
assert(on.at[0] === on.x[0] + 1, 'a copy stays on its rack');

let hits = 0, long = 0;
const matches = 5;
for (let k = 0; k < matches; k++) {
  const match = { seed: r(), visits: [] };
  while (match.visits.length < S.VISITS) {
    match.visits.push(S.visit(match, r));
    const link = S.pack(match), now = S.result(match);
    long = Math.max(long, link.length);
    assert(now && now.over === (match.visits.length === S.VISITS));
    assert.equal(text(S.unpack(link)), text(match), 'the link has the whole match');
  }
  const { points, delay, winner } = S.result(match);
  hits += points[0] + points[1];
  assert(points.every(p => p <= S.TURNS * S.COPIES));
  const best = [0, 1].sort((a, b) => points[b] - points[a] || delay[a] - delay[b])[0];
  if (winner >= 0) assert.equal(winner, best);
  const copy = () => JSON.parse(text(match)), bad = (what, fn) => { const m = copy(); fn(m.visits, m); assert.equal(S.result(m), null, what); };
  bad('a duck too many', v => v[1].throws.push([0, 1, 1], [0, 1, 1], [0, 1, 1], [0, 1, 1]));
  bad('a visit cut short', v => v[1].throws.splice(1));
  bad('too hard', v => { v[1].throws[0][2] = 128; });
  bad('the crane too long', v => { v[1].throws[0][0] = S.WAIT + 1; });
  bad('racks in each other', v => { v[0].stack.x[1] = v[0].stack.x[0]; });
  bad('copies in each other', v => { v[2].stack.at[1] = v[2].stack.at[0]; });
  bad('outside', v => { v[0].stack.at[0] = S.ZONE; });
  bad('ducks on the first day', v => { v[0].throws = [[0, 1, 1]]; });
  const link = S.pack(match);
  for (const t of ['', 'A', link.slice(0, -5), link + 'AAAA', 'Z' + link.slice(1), link.replace(/.$/, '!'), 'AT'.repeat(300), null]) assert.equal(S.unpack(t), null);
}
assert(hits > matches * 6);
console.log(`Day and night shift: ${matches} matches, ${(hits / matches / S.TURNS / 2).toFixed(1)} of ${S.COPIES} copies hit per visit, the longest link has ${long} letters.`);
