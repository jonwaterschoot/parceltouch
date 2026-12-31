/* Plays the duck throw of the bug hunt without a browser. Run: npm test */
const assert = require('node:assert');
const path = require('node:path');
for (const f of ['deal', 'bugs', 'throw']) require(path.join(__dirname, '..', 'js', f + '.js'));
const { createHunt, replayHunt, fly, throwView, random, FILES, THROW, BUGS, ALONE } = globalThis.PT;

// Every kind of view can be hit, and is drawn inside the picture.
const tells = new Set(), winds = new Set(), sizes = new Set();
for (let seed = 1; seed <= 6; seed++) for (const file of FILES) for (const release of [0, 1, 2, 3, 9]) for (const windy of [false, true]) for (let step = 0; step < 4; step++) {
  const v = throwView(random(seed * 7919 + step), { file, step, release, windy });
  assert.equal(v.out.filter(c => c.bug).length, 1, 'one bug in every view');
  assert(v.out.every(c => THROW.FLOOR - c.stack * THROW.BOX - 22 > 20), 'the highest creature stays in the picture');
  assert.equal(!!v.wind, windy);
  winds.add(Math.abs(v.wind)); sizes.add(v.out.length);
  if (v.tell) {
    const [bug, a, ...rest] = [...v.out].sort((a, b) => b.bug - a.bug).map(({ place, stack, bug, ...c }) => c);
    rest.forEach(c => assert.deepEqual(c, a));
    assert.deepEqual(Object.keys(a).filter(k => a[k] !== bug[k]), [v.tell]);
    tells.add(v.tell);
  } else for (const c of v.out) { assert.equal(file.bug(c, v.types[c.place]), c.bug); assert(!file.typed || c.stack > 1, 'boxes show the head'); }
  const { events } = fly(v, ...v.best);
  assert(events.at(-1).type === 'bug' && !events.some(e => e.type === 'feature'), 'the best throw hits the bug alone');
}
assert.equal(tells.size, 4);
assert.deepEqual([...sizes].sort(), [2, 4]);
assert(Math.max(...winds) >= 13);

// Whole rounds, with misses and hit features on the way.
let rounds = 0, ducks = 0;
for (let seed = 1; seed <= 6; seed++) for (const merged of [0, 4, 7, 13]) {
  const h = createHunt(seed * 31, merged), g = h.state;
  h.send('throw', 60, 60); assert.equal(g.hits.length, 0, 'no throw before the start');
  h.send('next');
  let hurt = 0, kinds = '';
  while (g.phase === 'hunt') {
    if (h.kind() !== 'throw') { h.send('beat'); if (g.out.length) h.send('hit', g.out.find(c => c.bug).place); continue; }
    kinds = 'throw';
    assert(g.ducks < 80, 'a round must end');
    assert.equal(!!g.wind, merged >= FILES.length, 'wind from the second release on');
    const beat = g.beat; h.send('beat'); assert.equal(g.beat, beat, 'beats do not count while ducks fly');
    h.send('hit', 0); assert.equal(g.hits.at(-1).length, g.ducks ? 3 : 2);
    let t = h.best();
    if (g.ducks % 5 === seed % 5) t = [64, 0];
    else if (hurt < seed % 3) search: for (let a = 0; a < 128; a += 3) for (let f = 0; f < 128; f += 3) if (h.fly(a, f).events.some(e => e.type === 'feature')) { t = [a, f]; break search; }
    const { events, path } = h.fly(...t), first = g.tries === 0, need = g.need[1], hits = events.filter(e => e.type === 'feature').length, caught = events.some(e => e.type === 'bug'), firsts = g.firsts;
    assert(path.length < 900 && path.every(([, y]) => y <= THROW.FLOOR), 'a duck comes to rest above the ground');
    h.send('throw', ...t);
    hurt += hits; ducks++;
    assert.equal(g.need[1], Math.min(BUGS[1] + 4, need + hits));
    assert.equal(g.firsts, firsts + (caught && first && !hits));
    assert.equal(g.due, caught);
    if (caught) { const n = g.ducks; h.send('throw', ...t); assert.equal(g.ducks, n, 'the next one waits until this one has settled'); }
    h.send('settle');
  }
  assert.equal(kinds, 'throw');
  assert.equal(g.broken, hurt);
  assert.deepEqual(replayHunt(seed * 31, merged, g.hits), { broken: hurt, firsts: g.firsts, away: 0, took: g.took }, 'the same throws fill the same PR');
  const cut = g.hits.findIndex(x => x.length === 3);
  assert(!replayHunt(seed * 31, merged, g.hits.filter((_, i) => i !== cut)) || g.hits[cut][2] === 0, 'a throw short'); // only a miss may be left out
  assert(!replayHunt(seed * 31, merged, g.hits.map((x, i) => i === cut ? [x[0] + 1e5, x[1], x[2]] : x)), 'a throw at another beat');
  rounds++;
}
const h = createHunt(5, 5, 1), g = h.state; h.send('next');
for (const t of [[-1, 5], [5, 128], [1.5, 5], [NaN, 5], ['5', 5], []]) h.send('throw', ...t);
h.send('pause'); h.send('throw', 5, 5); h.send('beat'); h.send('hit', 1); assert.equal(g.hits.length, 0);
h.send('next'); assert(!g.paused, 'next goes on after a pause');
assert.equal(g.need[1], ALONE[1]); assert(!g.wind);
const few = createHunt(5, 0, 1, true, 3); few.send('next'); assert(few.state.wind && few.state.need[1] === 3);
console.log(`Duck throw: ${rounds} rounds, ${Math.round(ducks / rounds)} ducks each on average.`);
