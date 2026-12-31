/* Plays bug hunts without a browser. Run: npm test */
const assert = require('node:assert');
const path = require('node:path');
for (const f of ['deal', 'bugs', 'throw']) require(path.join(__dirname, '..', 'js', f + '.js'));
const { createHunt, replayHunt, huntPoints, FILES, BUGS, ALONE, sharp } = globalThis.PT;

let beats = 0, hunts = 0;
const tells = new Set();
for (let seed = 1; seed <= 40; seed++) {
  const h = createHunt(seed), g = h.state;
  for (let n = 0; n < 16; n++) {
    const file = FILES[g.file], start = g.seed, seen = [0, 0, 0, 0];
    assert.deepEqual(g.need, BUGS);
    assert.equal(g.phase, 'issue');
    h.send('beat'); assert.equal(g.beat, 0, 'nothing moves before the start');
    h.send('next');
    let wrong = 0, away = 0;
    while (g.phase === 'hunt') {
      if (h.kind() === 'throw') { h.send('throw', ...h.best(), seed % 2); assert(g.due); h.send('settle'); seen[1]++; continue; } // more in throw.test.js
      h.send('beat');
      assert(g.beat < 300, 'a hunt must end');
      if (!g.out.length) continue;
      const pads = g.commit === 3;
      assert(g.stay >= 4 && g.until > g.beat && g.until - g.beat <= g.stay, 'the timer line fits');
      if (!away && g.commit !== 1) { while (g.out.length) h.send('beat'); away++; continue; } // the first one gets away
      assert.equal(g.out.filter(c => c.bug).length, 1, 'one bug in every view');
      assert.equal(h.onPads(), pads);
      assert(g.out.every(c => c.place < (pads ? 7 : 2)) && (pads ? new Set(g.out.map(c => c.place)).size === g.out.length : g.out.filter(c => c.place).length * 2 === g.out.length));
      if (g.commit === 2) { // a crowd: all the same, and one detail on the bug
        const [bug, a, ...rest] = [...g.out].sort((a, b) => b.bug - a.bug).map(({ place, bug, ...c }) => c);
        rest.forEach(c => assert.deepEqual(c, a));
        assert.deepEqual(Object.keys(a).filter(k => a[k] !== bug[k]), [g.tell]);
        assert(g.tell !== 'bare' || a.antennae, 'only an antenna can miss its tip');
        assert.equal(g.types.length, 0);
        tells.add(g.tell);
      } else for (const c of g.out) { assert.equal(file.bug(c, g.types[c.place]), c.bug); for (const x of file.plain) assert(!c[x]); }
      seen[g.commit] = g.out.length;
      const bug = g.out.find(c => c.bug).place, need = g.need[g.commit];
      if (wrong < seed % 4) { wrong++; h.send('hit', g.out.find(c => c.place !== bug).place); assert.equal(g.need[g.commit], need + 1); }
      else if (g.beat % 2) h.send('hit', bug, seed % 2);
    }
    const r = Math.floor(n / 5);
    assert.deepEqual(seen, [2, 4, r ? 8 : 6, Math.min(7, 4 + r)], 'crowds grow with the release');
    assert.deepEqual([g.away >= 1, replayHunt(start, n, g.hits).away, replayHunt(start, n, g.hits).took], [true, g.away, g.took]);
    assert.equal(replayHunt(start, n, g.hits).broken, wrong, 'the same hits fill the same PR');
    assert(!replayHunt(start, n, g.hits.slice(0, -1)), 'one bug short');
    assert(!replayHunt(start + 1, n, g.hits), 'hits of another hunt');
    assert(!replayHunt(start, n, [...g.hits, [g.beat + 1, 0]]), 'hits after the last bug');
    assert(sharp(g.firsts), 'every duck hit at once');
    beats += g.beat; hunts++;
    h.send('next'); assert(g.phase === 'merged' && g.merged === n + 1);
    h.send('next');
  }
  assert.equal(g.points, 16 * ((seed % 2 ? 6 : 5) - seed % 4));
}
assert.deepEqual([[40, false], [72, true], [100, false], [200, true], [100, false, 2], [40, false, 9], [140, true, 1, 3], [72, false, 0, 2]].map(x => huntPoints(...x)), [4, 5, 6, 9, 4, 1, 9, 4]);
assert.equal(tells.size, 4);
const h = createHunt(5); h.send('next'); h.send('beat'); h.send('pause'); h.send('beat'); assert.equal(h.state.beat, 1);
h.send('hit', 99); h.send('hit', -1); h.send('throw', 60, 60); assert.equal(h.state.hits.length, 0);
h.send('next'); assert(!h.state.paused, 'next goes on after a pause');
h.send('tempo', 50); h.send('tempo', 200); assert.equal(h.state.slowest, 50, 'the slowest tempo counts');
// The time gets shorter within a commit and with the releases. Older pull requests keep their own times.
const stays = (merged, timed) => { const all = []; for (let s = 1; s < 60; s++) { const x = createHunt(s, merged, -1, false, 0, timed), k = x.state; x.send('next'); while (k.phase === 'hunt' && !k.commit) { x.send('beat'); if (k.out.length) { (all[k.caught] ||= []).push(k.stay); x.send('hit', k.out.find(c => c.bug).place); } } } return all.map(l => [Math.min(...l), Math.max(...l)]); };
assert.deepEqual([stays(0), stays(10), stays(0, false)], [[[6, 8], [5, 7], [5, 7], [4, 6]], [[4, 6], [4, 5], [4, 5], [4, 4]], Array(4).fill([5, 7])]);
// A hired developer finishes by itself, gives no points and never reports a PR for the other title.
const d = createHunt(9), heard = []; d.on(e => heard.push(e.type)); d.send('hire');
for (let i = 0; i < 300 && d.state.phase === 'hunt'; i++) { d.send('beat'); d.send('hit', d.state.out.find(c => !c.bug)?.place ?? 0); d.send('throw', 1, 1); d.send('settle'); }
assert.equal(d.state.phase, 'ready'); assert.equal(d.state.broken, 0, 'taps do not disturb the developer'); assert.equal(d.state.firsts, BUGS[1]);
d.send('next'); assert(heard.includes('donated') && !heard.includes('merged') && d.state.points === 0 && d.state.merged === 1);
d.send('next'); assert(d.state.phase === 'issue' && !d.state.hired);
// One part, for the playground: only that commit, again and again, and it never counts.
for (const part of [0, 1, 2, 3]) {
  const p = createHunt(9, 3, part), types = []; p.on(e => types.push(e.type));
  p.send('hire'); assert.equal(p.state.phase, 'issue', 'no developer for one part');
  for (let round = 0; round < 2; round++) {
    p.send('next');
    for (let i = 0; i < 300 && p.state.phase === 'hunt'; i++) { p.send('beat'); assert.equal(p.state.commit, part); if (part === 1) { p.send('throw', ...p.best()); p.send('settle'); } else if (p.state.out.length) p.send('hit', p.state.out.find(c => c.bug).place); }
    assert(p.state.phase === 'ready' && p.state.caught === ALONE[part]);
    p.send('next'); assert.equal(p.state.phase, 'issue');
  }
  assert(p.state.points === 0 && !types.includes('merged') && !types.includes('donated'));
}
console.log(`Bug hunt: ${hunts} hunts, ${Math.round(beats / hunts)} beats each on average.`);
