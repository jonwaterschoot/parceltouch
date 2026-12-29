/* Plays level 2 and 3 of the bug hunt without a browser. Run: npm test */
const assert = require('node:assert');
const path = require('node:path');
for (const f of ['deal', 'bugs', 'throw']) require(path.join(__dirname, '..', 'js', f + '.js'));
const { createThrow, replayThrow, throwPoints, levelsOpen, FILES, THROW } = globalThis.PT;

let rounds = 0, ducks = 0;
const tells = new Set(), winds = new Set();
for (let seed = 1; seed <= 4; seed++) for (const level of [2, 3]) {
  const h = createThrow(seed * 7919, 10, level === 3), g = h.state, seen = [];
  h.on(e => { seen.push(e.type); });
  for (let n = 10; n < 23; n += 1) {
    const file = FILES[g.file], start = g.seed;
    assert.equal(g.phase, 'issue');
    assert.deepEqual(g.need, THROW.BUGS);
    h.send('throw', 60, 60); assert.equal(g.throws.length, 0, 'no throw before the start');
    h.send('next');
    let hurt = 0;
    while (g.phase === 'hunt') {
      assert(g.throws.length < 80, 'a round must end');
      assert.equal(g.out.filter(c => c.bug).length, 1, 'one bug in every view');
      assert.equal(g.out.length, g.commit ? 4 : 2);
      assert(g.out.every(c => THROW.FLOOR - c.stack * THROW.BOX - 22 > 20), 'the highest creature stays in the picture');
      assert.equal(!!g.wind, level === 3);
      winds.add(Math.abs(g.wind));
      if (g.commit === 1) {
        const [bug, a, ...rest] = [...g.out].sort((a, b) => b.bug - a.bug).map(({ place, stack, bug, ...c }) => c);
        rest.forEach(c => assert.deepEqual(c, a));
        assert.deepEqual(Object.keys(a).filter(k => a[k] !== bug[k]), [g.tell]);
        tells.add(g.tell);
      } else for (const c of g.out) { assert.equal(file.bug(c, g.types[c.place]), c.bug); assert(!file.typed || c.stack > 1, 'boxes show the head'); }
      // Now and then a miss, or a throw at a feature.
      let t = h.best();
      if (g.throws.length % 7 === seed % 7) { t = [64, 0]; }
      else if (hurt < seed % 3 && g.commit) search: for (let a = 0; a < 128; a += 3) for (let f = 0; f < 128; f += 3) { const v = h.fly(a, f).events; if (v.some(e => e.type === 'feature')) { t = [a, f]; break search; } }
      const { events, path } = h.fly(...t), first = g.tries === 0, need = g.need[g.commit], hits = events.filter(e => e.type === 'feature').length;
      assert(path.length < 900 && path.every(([, y]) => y <= THROW.FLOOR), 'a duck comes to rest above the ground');
      const caught = events.some(e => e.type === 'bug'), before = [g.firsts, g.commit];
      h.send('throw', ...t, seed % 2);
      hurt += hits;
      assert.equal(g.need[before[1]], Math.min(THROW.BUGS[before[1]] + 4, need + hits));
      assert.equal(g.firsts, before[0] + (caught && first && !hits));
      assert.equal(g.due, caught);
      h.send('settle'); // replayThrow() leaves it out: the next throw does it too
    }
    assert.equal(g.phase, 'ready');
    assert.equal(g.broken, hurt);
    const { points } = h.result();
    assert.equal(points, throwPoints(g.firsts, !!(seed % 2), hurt));
    assert.deepEqual(replayThrow(start, n, g.throws, level), { broken: hurt, firsts: g.firsts }, 'the same throws fill the same PR');
    assert(!replayThrow(start, n, g.throws.slice(0, -1), level), 'one bug short');
    assert(!replayThrow(start, n, [...g.throws, [1, 1]], level), 'a throw after the last bug');
    ducks += g.throws.length; rounds++;
    let pr; const kept = g.throws; h.on(e => { if (e.type === 'merged') pr = e.pr; });
    h.send('next'); assert.deepEqual(pr, { level, seed: start, merged: n, throws: kept, real: !!(seed % 2) });
    h.send('next');
  }
  assert(seen.includes('commit') && !seen.includes('donated'));
}
assert.equal(tells.size, 4);
assert(Math.max(...winds) >= 13);
assert.deepEqual([[0, false], [6, true], [9, false], [12, true], [12, false, 3], [0, false, 9]].map(x => throwPoints(...x)), [4, 7, 8, 9, 5, 1]);
assert.deepEqual([0, 4, 5, 9, 10, 99].map(levelsOpen), [1, 1, 2, 2, 3, 3]);
assert(!replayThrow(5, 4, [[1, 1]], 2) && !replayThrow(5, 9, [[1, 1]], 3), 'the level is still closed');
const h = createThrow(5, 5), g = h.state; h.send('next');
for (const t of [[-1, 5], [5, 128], [1.5, 5], [NaN, 5], ['5', 5], []]) h.send('throw', ...t);
h.send('pause'); h.send('throw', 5, 5); h.send('beat'); h.send('hit', 1); assert.equal(g.throws.length, 0);
h.send('next'); assert(!g.paused, 'next goes on after a pause');
// A hired developer hits every bug with the first duck, gives no points and never reports a PR for the other title.
const d = createThrow(9, 7), heard = []; d.on(e => heard.push(e.type)); d.send('hire');
for (let i = 0; i < 300 && d.state.phase === 'hunt'; i++) { d.send('beat'); d.send('throw', 1, 1); d.send('settle'); }
assert.deepEqual([d.state.phase, d.state.throws.length, d.state.broken, d.state.firsts], ['ready', 12, 0, 12]);
d.send('next'); assert(heard.includes('donated') && !heard.includes('merged') && d.state.points === 0 && d.state.merged === 8);
// A round for the playground never counts.
for (const windy of [false, true]) {
  const p = createThrow(9, windy ? 12 : 7, windy, true), types = []; p.on(e => types.push(e.type));
  p.send('hire'); assert.equal(p.state.phase, 'issue', 'no developer in the playground');
  for (let round = 0; round < 3; round++) {
    p.send('next');
    while (p.state.phase === 'hunt') { p.send('throw', ...p.best()); p.send('settle'); }
    p.send('next'); assert.deepEqual([p.state.phase, p.state.release, p.state.throws.length], ['issue', windy ? 2 : 1, 0]);
  }
  assert(p.state.points === 0 && !types.includes('merged') && !types.includes('donated'));
}
console.log(`Duck throw: ${rounds} rounds, ${Math.round(ducks / rounds)} ducks each on average.`);
