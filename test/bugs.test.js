/* Plays bug hunts without a browser. Run: npm test */
const assert = require('node:assert');
const path = require('node:path');
for (const f of ['deal', 'bugs']) require(path.join(__dirname, '..', 'js', f + '.js'));
const { createHunt, replayHunt, FILES } = globalThis.PT;

let beats = 0, hunts = 0;
for (const pairs of [false, true]) for (let seed = 1; seed <= 40; seed++) {
  const h = createHunt(seed, 0, pairs), g = h.state;
  for (let n = 0; n < 7; n++) {
    const file = FILES[g.file], start = g.seed;
    assert.equal(g.phase, 'issue');
    h.send('beat'); assert.equal(g.beat, 0, 'nothing moves before the start');
    h.send('next');
    let wrong = 0;
    while (g.phase === 'hunt') {
      h.send('beat');
      assert(g.beat < 200, 'a hunt must end');
      const out = g.lines.filter(Boolean);
      if (pairs) assert(!out.length || (out.length === 2 && out[0].bug !== out[1].bug), 'one of the two is the bug');
      else assert(out.length <= 4 && out.some(c => c.bug), 'there is always a bug to look for');
      g.lines.forEach((c, i) => { if (c) { assert.equal(file.bug(c, g.types[pairs ? h.row() : i]), c.bug); for (const x of file.plain) assert(!c[x]); } });
      const feature = g.lines.findIndex(c => c && !c.bug);
      if (feature >= 0 && wrong < seed % 4) { wrong++; h.send('hit', feature); assert.equal(g.need, 8 + wrong); }
      else if (g.beat % 2) h.send('hit', g.lines.findIndex(c => c?.bug));
    }
    assert(g.caught === g.need && g.broken === wrong);
    assert(replayHunt(start, n, g.hits, pairs), 'the same hits fill the same PR');
    assert(!replayHunt(start, n, g.hits.slice(0, -1), pairs), 'one bug short');
    if (!pairs) assert(!replayHunt(start + 1, n, g.hits), 'hits of another hunt'); // a pair can also be guessed
    assert(!replayHunt(start, n, [...g.hits, [g.beat + 1, 0]], pairs), 'hits after the last bug');
    beats += g.beat; hunts++;
    h.send('next'); assert(g.phase === 'merged' && g.merged === n + 1);
    h.send('next');
  }
}
const h = createHunt(5); h.send('next'); h.send('beat'); h.send('pause'); h.send('beat'); assert.equal(h.state.beat, 1);
h.send('pairs', true); assert(h.state.phase === 'issue' && h.state.lines.length === 2, 'another way to play starts the issue again');
h.send('next'); h.send('beat'); h.send('pause');
h.send('hit', 99); h.send('hit', -1);
h.send('next'); assert(!h.state.paused, 'next goes on after a pause');
console.log(`Bug hunt: ${hunts} hunts, ${Math.round(beats / hunts)} beats each on average.`);
