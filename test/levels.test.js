/* Run: node test/levels.test.js
   Plays every stage to the end through the same commands as the browser, then plays badly on purpose. */
const assert = require('node:assert');
const path = require('node:path');
for (const f of ['rules', 'solver', 'levels', 'scales', 'game']) require(path.join(__dirname, '..', 'js', f + '.js'));
const { rules: R, levels, solve, createGame, KINDS } = globalThis.PT;
let seed = 5;
const rnd = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
const free = s => s.slots.reduce((n, x) => n + (x.type === 'rack' && !x.sealed ? x.cap - x.items.length : 0), 0);
const count = s => s.slots.reduce((n, x) => n + x.items.length, 0);

for (const l of levels) {
  const s = R.create(l), all = s.slots.flatMap(x => x.items), n = {};
  all.forEach(p => { n[p] = (n[p] || 0) + 1; });
  assert(free(s) >= l.height, `${l.name}: needs one rack of free space, or a pushed rack may not empty`);
  assert(s.slots.length - 1 <= 10, `${l.name}: more than 10 slots`);
  if (l.route) assert.deepEqual(all.slice().sort(), s.route.slice().sort(), `${l.name}: racks and route differ`);
  assert(!s.slots.some((_, i) => R.canSend(s, i)), `${l.name}: starts with a rack that could already leave`);
  for (const [p, c] of Object.entries(n)) {
    const van = (l.vans || []).find(v => v.kind === KINDS[R.kindOf(+p)]);
    if (!l.route) assert.equal(c % (van ? van.cap : l.height), 0, `${l.name}: ${KINDS[R.kindOf(+p)]}${R.labelOf(+p) + 1} does not fill whole loads`);
  }
}

// A full run without a single mistake.
const game = createGame(levels), g = game.state, press = i => game.send('press', i);
levels.forEach((l, n) => {
  assert.equal(g.level, n);
  const path = solve(g.state);
  assert(path, `${l.name}: cannot be finished cleanly`);
  for (const [, a, b] of path) { press(a); press(b); }
  assert(g.won && g.state.done.every(d => d.clean), `${l.name}: solution did not win`);
  console.log(`ok  stage ${n + 1} "${l.name}": ${path.length} moves, ${path.count} states searched`);
  game.send('next');
});
assert(g.arrived);
assert.equal(g.best, R.COST.startDelay, 'a clean run is only the first day late');

// Random play, then hints only: must always reach the end, whatever mess was made.
const tally = { games: 0, stuck: 0, pushes: 0, late: 0, broke: 0, hints: 0, slowest: 0 };
levels.forEach((l, n) => {
  for (let run = 0; run < 60; run++) {
    const fresh = createGame(levels), f = fresh.state;
    let stuck = 0;
    fresh.on(e => { if (e.type === 'stuck') stuck = 1; });
    fresh.send('level', n);
    const total = count(f.state);
    for (let i = 0; i < 80 && !f.won && !f.bankrupt; i++) {
      const r = rnd(40), slot = rnd(f.state.slots.length);
      if (r === 0) {
        const can = R.canPush(f.state, slot), done = f.state.done.length;
        fresh.send('push', slot);
        if (can && f.state.done.length === done) assert.equal(f.state.slots[slot].items.length, 0, 'a pushed rack must end up empty');
      } else if (r === 1) fresh.send('throwOut'); else if (r === 2) fresh.send('send'); else fresh.send('press', slot);
    }
    const now = JSON.stringify([f.state, f.won, f.bankrupt]), copy = createGame(levels);
    copy.load(JSON.parse(JSON.stringify(fresh.save())));
    assert.equal(JSON.stringify([copy.state.state, copy.state.won, copy.state.bankrupt]), now, 'save and load changed the state');
    if (!l.vans && !l.route) assert.equal(count(f.state), total, 'parcels got lost');
    tally.games++; tally.stuck += stuck;
    if (f.bankrupt) { tally.broke++; continue; }
    let hint;
    fresh.on(e => { if (e.type === 'hint') hint = e; });
    for (let i = 0; !f.won; i++) {
      assert(i < 200, `${l.name}: hints did not finish the stage`);
      hint = null;
      const t = Date.now();
      fresh.send('hint');
      tally.slowest = Math.max(tally.slowest, Date.now() - t);
      assert(hint, `${l.name}: no hint`);
      if (hint.act === 'push') { fresh.send('push', hint.from); tally.pushes++; }
      else if (hint.act === 'send') { fresh.send('send'); tally.late++; }
      else { fresh.send('press', hint.from); fresh.send('press', hint.to); }
      tally.hints++;
    }
  }
});
console.log(`ok  ${tally.games} messy games: ${tally.stuck} got stuck, ${tally.broke} went bankrupt, all others finished on hints alone`);
console.log(`    ${tally.hints} hints, ${tally.pushes} pushes, ${tally.late} mixed loads, slowest hint ${tally.slowest} ms`);

// Money: throwing out until it runs dry.
const poor = createGame(levels);
for (let i = 0; i < 4; i++) { poor.send('press', i % 4); poor.send('throwOut'); }
assert(poor.state.bankrupt);
poor.send('undo'); assert(poor.state.bankrupt, 'undo must not refund');
poor.send('next'); assert(!poor.state.bankrupt && poor.state.level === 0 && poor.state.state.money === R.COST.startMoney);

// Scales cost money once, survive undo, restart, saving and a new run, and are never refunded.
const shop = createGame(levels), h = shop.state, eur = () => h.state.money;
shop.send('press', 0); shop.send('press', 4);
shop.send('scale', 1); assert.equal(eur(), R.COST.startMoney - 5); assert(h.scale === 1 && h.owned[1]);
shop.send('undo'); assert.equal(eur(), R.COST.startMoney - 5);
const again = createGame(levels); again.load(JSON.parse(JSON.stringify(shop.save())));
assert(again.state.owned[1] && again.state.scale === 1 && again.state.state.money === eur());
shop.send('restart'); assert.equal(eur(), R.COST.startMoney - 5);
shop.send('scale', 0); shop.send('scale', 1); assert.equal(eur(), R.COST.startMoney - 5, 'choosing an owned scale is free');
shop.send('scale', 6); assert(!h.owned[6] && h.scale === 1 && eur() >= 0, 'too expensive');
shop.send('level', 2); assert.equal(eur(), R.COST.startMoney - 5);
shop.send('level', 0); assert.equal(eur(), R.COST.startMoney - 5);
console.log('ok  scales are paid once and kept');

for (const bad of [null, {}, { v: 1, level: 0, moves: [] }, { v: 2, level: 9, acts: [], starts: [] }, { v: 2, level: 0, acts: [['constructor', 0], 7], starts: [null, 3] }, { v: 2, level: 0, acts: [['move', 0, 99]], starts: [] }]) {
  const x = createGame(levels); x.load(bad); assert.equal(x.state.acts.length, 0); x.send('press', 0);
}
console.log('ok  bankruptcy, no refunds, broken saves ignored');
