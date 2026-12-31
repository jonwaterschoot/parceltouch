/* Plays the pinball table and its minigame without a browser. Run: npm test */
const assert = require('node:assert');
const path = require('node:path');
for (const f of ['deal', 'hop', 'pinball']) require(path.join(__dirname, '..', 'js', f + '.js'));
const { createPinball, createHop, random, PINBALL: P, HOP } = globalThis.PT;
const text = x => JSON.stringify(x), chance = seed => { const next = random(seed); return () => next() / 2 ** 32; };

// The bot plays whole games. The ball never leaves the table, and three ramps in a row always start the run.
const seen = {}, GAMES = 6;
for (let seed = 1; seed <= GAMES; seed++) {
  const game = createPinball(seed), g = game.state;
  let row = 0;
  game.on(e => {
    seen[e.type] = (seen[e.type] || 0) + 1;
    if (e.type === 'ramp') assert.equal(e.row, ++row);
    if (e.type === 'lost' || e.type === 'lane') row = 0;
    if (e.type === 'hopping') { assert.equal(row, P.IN_ROW); row = 0; }
  });
  game.send('start');
  let had = 0;
  while (g.phase !== 'over') {
    assert(g.ticks < 120 * 60 * 30, 'a game comes to an end');
    game.think(); game.tick();
    assert(g.x > 0 && g.x < P.W && g.y > 0 && g.y < P.H + 40, `the ball is at ${g.x}, ${g.y}`);
    assert(g.score >= had, 'points are never taken away');
    had = g.score;
  }
  assert.equal(g.ball, P.BALLS);
}
for (const type of ['launch', 'wall', 'sling', 'bumper', 'target', 'ramp', 'hopping', 'goon', 'saved', 'drain']) assert(seen[type], `${type} happens`);
assert.equal(seen.over, GAMES);
assert.equal(seen.hopping, seen.goon, 'the ball comes back after every run');

// The same seed and the same presses give the same game.
const play = seed => { const game = createPinball(seed); game.send('start'); for (let i = 0; i < 6000; i++) { game.think(); game.tick(); } return text(game.state); };
assert.equal(play(3), play(3));
assert.notEqual(play(3), play(4));

// Shaking: a few are fine, four quick ones tilt, and slow ones never do.
function shaking(times, wait) {
  const game = createPinball(5), g = game.state;
  game.send('start');
  game.send('plunger', true); for (let i = 0; i < 100; i++) game.tick();
  game.send('plunger', false); for (let i = 0; i < 40; i++) game.tick();
  for (let i = 0; i < times && g.phase === 'play'; i++) { game.send('shake', i % 2 ? 1 : -1); for (let n = 0; n < wait; n++) game.tick(); }
  return game;
}
assert.equal(shaking(3, 6).state.tilt, false);
const tilted = shaking(4, 6);
assert.equal(tilted.state.tilt, true);
tilted.send('left', true); tilted.tick(); tilted.tick();
assert.equal(tilted.state.flips[0], P.REST, 'no flippers after a tilt');
while (tilted.state.phase !== 'lane') tilted.tick();
assert.equal(tilted.state.ball, 2, 'a tilt also ends the ball save');
assert.equal(tilted.state.tilt, false);

// The run: whoever does nothing crashes, and the bot always gets home. A longer press is a higher hop.
const high = ticks => { const hop = createHop(chance(1), () => {}), s = hop.state; while (s.wait > 0) hop.tick(); hop.press(true); let top = 0; for (let i = 0; i < 90; i++) { if (i === ticks) hop.press(false); hop.tick(); top = Math.max(top, s.y); } return top; };
assert(high(40) > high(4) + 4);
for (let seed = 1; seed <= 40; seed++) for (const bot of [true, false]) {
  const events = [], hop = createHop(chance(seed), e => events.push(e.type || e)), s = hop.state;
  for (let i = 0; i < 120 * 90 && !events.includes('home') && !events.includes('crash'); i++) { if (bot) hop.press(hop.think()); hop.tick(); }
  assert(events.includes(bot ? 'home' : 'crash'), `run ${seed}`);
  if (bot) assert.equal(s.over, HOP.COUNT);
}
console.log(`pinball ok: ${GAMES} games, ${seen.ramp} ramps, ${seen.hopping} runs`);
