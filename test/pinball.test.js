/* Plays the pinball table and its minigame without a browser. Run: npm test */
const assert = require('node:assert');
const path = require('node:path');
for (const f of ['deal', 'hop', 'pinball', 'levels', 'score', 'beat']) require(path.join(__dirname, '..', 'js', f + '.js'));
const { PT } = globalThis;
const { createPinball, createHop, createVan, VAN, random, PINBALL: P, HOP } = globalThis.PT;
const text = x => JSON.stringify(x), chance = seed => { const next = random(seed); return () => next() / 2 ** 32; };

// The bot plays whole games. No ball ever leaves the table, and the counts lead to the run, multiball and extra balls.
const seen = {}, GAMES = 30;
for (let seed = 1; seed <= GAMES; seed++) {
  const game = createPinball(seed), g = game.state;
  let most = 0;
  const vans = [];
  game.on(e => {
    seen[e.type] = (seen[e.type] || 0) + 1;
    if (e.type === 'ramp' || e.type === 'pocket') assert(!g.multi);
    if (e.type === 'push' || e.type === 'bonus') assert(g.multi);
    if (e.type === 'hopping') { vans.push(e.van); assert.equal(g.row, 0); assert.equal(g.balls.length, 1, 'the catch holds the only ball'); assert(g.balls[0].rail); }
    if (e.type === 'multi') assert.equal(g.balls.length + g.feed, 3);
    if (e.type === 'held') assert(g.shut && g.balls.length === 1 && g.balls[0].held && !g.multi);
    if (e.type === 'pad' || e.type === 'magnet') assert(!g.multi && !g.lock);
    if (e.type === 'free') assert(!g.shut && !g.balls.some(b => b.held));
    if (e.type === 'caught') assert(g.balls.filter(b => b.wait && b.rail).length < 2, 'one in the catch');
    if (e.type === 'jackpot') assert(!g.balls.some(b => b.wait), 'both balls roll again');
    if (e.type === 'single') assert.equal(g.balls.length + g.feed, 1);
  });
  game.send('start');
  let had = 0;
  while (g.phase !== 'over') {
    assert(g.ticks < P.LONGEST, 'a game comes to an end');
    game.think(); game.tick();
    for (const b of g.balls) assert(b.x > 0 && b.x < P.W && b.y > 0 && b.y < P.H + 20, `a ball is at ${b.x}, ${b.y}`);
    most = Math.max(most, g.balls.length);
    assert(g.score >= had, 'points are never taken away');
    had = g.score;
  }
  assert(most <= P.MOST && g.earned <= 3);
  assert.equal(g.ball, P.BALLS);
  assert(vans.every((v, i) => !i || v !== vans[i - 1]), 'the owl and the van take turns');
  for (const v of vans) seen[v ? 'van' : 'owl'] = 1;
  // The leaderboard plays it again.
  const again = PT.replayPinball(seed, game.log);
  assert.equal(again.score, g.score);
  assert.equal(PT.replayPinball(seed, game.log.slice(0, 5)), null, 'not a whole game');
}
for (const type of ['launch', 'wall', 'sling', 'bumper', 'target', 'ramp', 'hopping', 'goon', 'saved', 'drain', 'pocket', 'multi', 'push', 'extra', 'again', 'bonus', 'single', 'click', 'landed', 'pad', 'magnet', 'held', 'head', 'free', 'caught', 'jackpot', 'break', 'late', 'paid', 'pipe', 'chores', 'chore', 'post', 'van', 'owl']) assert(seen[type], `${type} happens`);
assert.equal(seen.over, GAMES);
assert.equal(seen.hopping, seen.goon, 'the ball comes back after every run');
for (const bad of [null, 7, [], ['x'], [-1], [1e99], Array(30000).fill(1)]) assert.equal(PT.replayPinball(1, bad), null);
assert.equal(PT.replayPinball(0, []), null);

// The launch: longer is further along the arch, every pad can be reached, and only the lit one pays.
{
  const reached = [];
  for (let hold = 20; hold <= 120; hold += 2) {
    const game = createPinball(7), g = game.state;
    let landed = null;
    game.on(e => { if (e.type === 'landed') landed = { ...e, goal, got: g.score - before }; });
    game.send('start');
    const goal = g.goal;
    game.send('plunger', true); for (let i = 0; i < hold; i++) game.tick();
    const before = g.score;
    game.send('plunger', false); for (let i = 0; i < 400 && !landed; i++) game.tick();
    assert(landed);
    assert.equal(landed.hit, landed.n === goal);
    assert.equal(landed.got, landed.hit ? P.POINTS.aim : 0);
    if (landed.n >= 0) reached.push(landed.n);
  }
  assert.deepEqual([...new Set(reached)], [0, 1, 2, 3, 4]);
  assert.deepEqual(reached, [...reached].sort());
}

// The magnet: holds a ball in its middle, and lets go when the second one is lost or the table tilts.
function holding(tilt) {
  const game = createPinball(9), g = game.state, single = [];
  game.on(e => { if (e.type === 'single') single.push(e); });
  game.send('start'); game.send('plunger', true); for (let i = 0; i < 90; i++) game.tick();
  game.send('plunger', false); for (let i = 0; i < 90; i++) game.tick();
  g.magnet = true;
  Object.assign(g.balls[0], { x: P.MAGNET.x, y: P.MAGNET.y - 30, vx: 0, vy: 0, gate: true, up: null, rail: null });
  for (let i = 0; i < 120 && !g.lock; i++) game.tick();
  assert.equal(g.lock, 1); assert.equal(g.phase, 'lane'); assert.equal(g.balls.length, 2);
  game.send('plunger', true); for (let i = 0; i < 90; i++) game.tick();
  game.send('plunger', false); for (let i = 0; i < 90; i++) game.tick();
  assert(g.balls[0].held && g.balls[0].x === P.MAGNET.x);
  g.save = 0;
  if (tilt) { for (let i = 0; i < 4; i++) game.send('shake', 0); assert(g.tilt && !g.balls[0].held); return; }
  Object.assign(g.balls[1], { x: 83, y: P.H, vx: 0, vy: 100, rail: null, pocket: 0 });
  for (let i = 0; i < 60 && g.lock; i++) game.tick();
  assert.equal(single.length, 1); assert(single[0].held && !g.balls[0].held && !g.shut);
}
holding(false); holding(true);

// The upper half: three toilet breaks start the chores. Done, overtime pays double. Lost before that, it is gone.
function breaks(chores) {
  const game = createPinball(11), g = game.state, seen = [];
  game.on(e => seen.push(e));
  const put = (at, until) => { Object.assign(g.balls[0], { vx: 0, vy: 0, gate: true, up: null, rail: null, pocket: 0, ...at }); for (let i = 0; i < 600 && !until(); i++) game.tick(); assert(until()); };
  const had = type => seen.filter(e => e.type === type).length;
  game.send('start'); game.send('plunger', true); for (let i = 0; i < 90; i++) game.tick();
  game.send('plunger', false); for (let i = 0; i < 60; i++) game.tick();
  put({ x: 112, y: 87, vx: 300 }, () => had('late') === 1);
  assert.equal(g.pot, P.POINTS.late);
  put({}, () => !g.balls[0].rail);
  for (let n = 1; n <= P.BREAKS; n++) { put({ x: P.BACK.x, y: 62, vy: -150 }, () => had('break') === n); put({}, () => !g.balls[0].pocket); }
  assert.deepEqual([had('chores'), g.breaks, g.pot], [1, 0, P.POINTS.late + P.POINTS.extra]);
  if (chores) {
    put({ x: 129, y: 125, vy: -400 }, () => had('chore') === 1);
    put({ x: P.POCKET.x, y: 118, vy: -200 }, () => had('chore') === 2);
    put({ x: 112, y: 87, vx: 300 }, () => had('job') === 1);
    assert.equal(seen.find(e => e.type === 'job').points, P.POINTS.job + 2 * (2 * P.POINTS.late + P.POINTS.extra));
  }
  g.save = 0; g.feed = 0;
  put({ x: 83, y: P.H, vy: 100 }, () => g.phase === 'gone');
  assert.deepEqual([had('doctor'), had('paid'), g.pot, g.chores], [chores ? 0 : 1, 0, 0, null]);
}
breaks(true); breaks(false);

// In multiball the fourth ball in the stock sends one more onto the table. The light brings back two balls, and one in normal play.
{
  const game = createPinball(6), g = game.state, seen = [], had = type => seen.filter(x => x === type).length;
  game.on(e => seen.push(e.type));
  game.send('start'); game.send('plunger', true); for (let n = 0; n < 90; n++) game.tick();
  game.send('plunger', false); for (let n = 0; n < 90; n++) game.tick();
  const lose = () => { Object.assign(g.balls[0], { x: 83, y: P.H + 20, rail: null, pocket: 0, up: null }); game.tick(); };
  const away = () => { for (const b of g.balls) Object.assign(b, { pocket: 0, x: 90, y: 150, vx: 0, vy: 0, rail: null, up: null, gate: true }); };
  Object.assign(g, { save: 9999, rescues: 1 });
  lose(); assert.equal(had('saved'), 1); assert.equal(g.save, 0);
  for (let n = 0; n < 400 && !g.balls.length; n++) game.tick();
  Object.assign(g, { multi: true, row: 0, save: 0 });
  for (let n = 1; n <= P.MULTI; n++) { away(); Object.assign(g.balls[0], { x: P.POCKET.x, y: 118, vy: -200 }); for (let i = 0; i < 60 && had('bonus') < n; i++) game.tick(); }
  assert.equal(had('added'), 1);
  for (let n = 0; n < 120; n++) { away(); game.tick(); }
  Object.assign(g, { save: 9999, rescues: 2 });
  lose(); lose(); assert.equal(had('saved'), 3); assert.equal(g.save, 0, 'the light is out');
}

// Side exits: a ball that falls at the wall is kicked by the post, and the gates are only there with a gold magnet.
for (const gold of [false, true]) {
  let lost = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const game = createPinball(seed), g = game.state;
    game.send('start'); game.send('plunger', true); for (let n = 0; n < 90; n++) game.tick();
    game.send('plunger', false); for (let n = 0; n < 60; n++) game.tick();
    const b = g.balls[0];
    Object.assign(g, { magnet: gold });
    Object.assign(b, { x: 30, y: 130 + seed % 40, vx: -60 - seed, vy: 60 + seed * 2, gate: true, up: null, rail: null });
    for (let n = 0; n < 300 && b.y < 225; n++) game.tick();
    if (b.x < 20 && b.y >= 222) lost++;
  }
  if (gold) assert.equal(lost, 0); else assert(lost > 3 && lost < 40, `${lost} of 60 go out`);
}

// The heads let go of a ball in the end.
{
  let row = 0, most = 0, at = 0;
  for (let seed = 1; seed <= 10; seed++) { const game = createPinball(seed); game.on((e, g) => { if (e.type === 'bumper') { row = g.ticks - at < 84 ? row + 1 : 1; at = g.ticks; most = Math.max(most, row); } }); game.send('start'); while (game.state.phase !== 'over') { game.think(); game.tick(); } }
  assert(most > 8 && most < 40, `${most} hits in a row`);
}

// An upper flipper holds a ball for two seconds. Quick taps on the other side make it six, and letting go drops it at once.
function lifting(side, taps) { // taps: per second
  const game = createPinball(13), g = game.state, seen = [], i = ['left', 'right'].indexOf(side), f = P.FLIPPERS[i + 2], other = i ? 'left' : 'right';
  game.on(e => seen.push(e.type + (e.n || '')));
  game.send('start'); game.send('plunger', true); for (let n = 0; n < 90; n++) game.tick();
  game.send('plunger', false); for (let n = 0; n < 60; n++) game.tick();
  game.send(side, true); for (let n = 0; n < 12; n++) game.tick();
  Object.assign(g.balls[0], { x: f.x + f.way * 17, y: 88, vx: 0, vy: 0, gate: true, up: null, rail: null });
  let held = 0;
  for (let n = 0; n < 1200 && g.flips[i + 2] < 0; n++) { if (taps && n % Math.round(120 / taps) === 0) { game.send(other, true); } else if (taps) game.send(other, false); game.tick(); held++; }
  return { game, g, seen, held: held / 120, rest: f.rest, i };
}
for (const side of ['left', 'right']) {
  const alone = lifting(side, 0), slow = lifting(side, 2), fast = lifting(side, 4);
  assert(alone.seen.includes('lift') && alone.seen.includes('weak'), `${side} holds a ball`);
  assert(alone.held > 1.7 && alone.held < 2.1, `${side} for ${alone.held} s`);
  assert(slow.held > alone.held && !slow.seen.includes('lifted3'));
  assert(fast.seen.includes('lifted3') && fast.held > 6);
  const game = createPinball(1); game.send('start'); game.send('plunger', true); game.tick(); game.send('plunger', false); game.send(side, true);
  for (let n = 0; n < 30; n++) game.tick();
  assert(game.state.flips[fast.i + 2] < 0);
  game.send(side, false); for (let n = 0; n < 8; n++) game.tick();
  assert.equal(game.state.flips[fast.i + 2], fast.rest, 'down at once');
}

// The catch holds a ball for the jackpot. A second one on the ramp bumps into it and comes back, and when that one is lost the first goes on.
{
  const game = createPinball(3), g = game.state, seen = [];
  game.on(e => seen.push(e.type));
  game.send('start'); game.send('plunger', true); game.tick(); game.send('plunger', false); game.tick();
  const ball = at => ({ x: 129, y: 110, vx: 0, vy: 0, gate: true, rail: { at, v: 300, done: false, way: 0 }, pocket: 0, back: false, pipe: false, slow: 0, held: false, wait: false, up: null });
  const [one, two] = [ball(60), ball(1)];
  Object.assign(g, { lock: 2, save: 0, balls: [one, two] });
  for (let n = 0; n < 600 && two.rail; n++) game.tick();
  assert(one.wait && one.rail && !two.rail && two.y > P.RAMP.y && seen.includes('full'), 'it stays, and the other comes back');
  Object.assign(two, { x: 83, y: P.H + 20 });
  game.tick();
  assert(!one.wait && g.lock === 0);
  for (let n = 0; n < 400 && one.rail; n++) game.tick();
  assert(!one.rail, 'and it rolls on');
}

// With a gold magnet the stock sends its ball to the toilet, and without one it does not.
for (const gold of [true, false]) {
  const game = createPinball(12), g = game.state, seen = [];
  game.on(e => seen.push(e.type));
  game.send('start'); game.send('plunger', true); for (let i = 0; i < 90; i++) game.tick();
  game.send('plunger', false); for (let i = 0; i < 60; i++) game.tick();
  g.magnet = gold;
  Object.assign(g.balls[0], { x: P.POCKET.x, y: 118, vx: 0, vy: -200, gate: true, up: null, rail: null });
  for (let i = 0; i < 150; i++) game.tick();
  assert(seen.includes('pocket'));
  assert.equal(seen.includes('pipe') && g.balls[0].x === P.BACK.x && g.breaks === 1, gold);
}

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
{ const game = shaking(0), g = game.state; g.multi = true; for (let i = 0; i < 6; i++) game.send('shake', 1); assert.equal(g.tilt, false, 'multiball is steadier'); game.send('shake', 1); assert.equal(g.tilt, true); }
assert.equal(shaking(3, 6).state.tilt, false);
const tilted = shaking(4, 6);
assert.equal(tilted.state.tilt, true);
tilted.send('left', true); tilted.tick(); tilted.tick();
assert.equal(tilted.state.flips[0], P.REST, 'no flippers after a tilt');
while (tilted.state.phase !== 'lane') tilted.tick();
assert.equal(tilted.state.ball, 2, 'a tilt also ends the ball save');
assert.equal(tilted.state.tilt, false);

// The run: right hops and left crouches. A longer press is a higher hop, and crouching in the air comes down sooner.
function jump(ticks, crouch) {
  const hop = createHop(chance(1)), s = hop.state;
  while (s.wait > 0) hop.tick();
  hop.hop(true);
  let top = 0, air = 0;
  for (let i = 0; i < 90; i++) { if (i === ticks) hop.hop(false); if (i === crouch) hop.crouch(true); hop.tick(); top = Math.max(top, s.y); air += s.y > 0; }
  return { top, air };
}
assert(jump(40).top > jump(4).top + 4);
assert(jump(40, 45).air < jump(40).air - 5);
// The bot always gets home. Whoever does nothing, only hops or only crouches does not.
const kinds = new Set();
for (let seed = 1; seed <= 60; seed++) for (const who of ['bot', 'none', 'hop', 'crouch']) {
  const events = [], hop = createHop(chance(seed), e => events.push(e), seed % 5), s = hop.state;
  s.things.forEach(t => kinds.add(t.kind));
  assert(s.things.some(t => t.up) && s.things.some(t => !t.up));
  for (let i = 0; i < 120 * 90 && s.phase === 'run'; i++) {
    const [crouch, up] = hop.think();
    if (who === 'bot' || who === 'crouch') hop.crouch(crouch);
    if (who === 'bot' || who === 'hop') hop.hop(up);
    hop.tick();
  }
  assert.equal(s.phase, who === 'bot' ? 'home' : 'crash', `run ${seed}, ${who}`);
  if (who === 'bot') assert.equal(s.over, HOP.COUNT);
}
assert.equal(kinds.size, 8);

// The van: one lane per press, and it stays there. A careful driver gets home, and whoever does nothing crashes at the first row.
{
  const van = createVan(chance(1)), s = van.state, go = (i, n = 1) => { while (n--) { van.press(i, true); van.press(i, false); } for (let t = 0; t < 40; t++) van.tick(); return s.y / VAN.LANE; };
  assert.equal(go(0), 0); assert.equal(go(0), 0, 'no further than the kerb'); assert.equal(go(1, 2), 2); assert.equal(go(1), 2); assert.equal(go(0), 1);
  van.press(0, true); van.press(0, true); assert.equal(s.lane, 0, 'holding is one press');
}
const traffic = new Set();
for (let seed = 1; seed <= 100; seed++) for (const who of ['bot', 'none']) {
  const van = createVan(chance(seed), () => {}, seed % 5), s = van.state;
  s.things.forEach(t => traffic.add(t.kind));
  s.rows.forEach((r, i) => { assert(r.free.length && r.shut.length); assert(!i || r.from > s.rows[i - 1].to + 20, 'room to change lanes'); });
  for (let i = 0; i < 120 * 60 && s.phase === 'run'; i++) { const keys = who === 'bot' ? van.think() : [false, false]; keys.forEach((on, k) => van.press(k, on)); van.tick(); }
  assert.equal(s.phase, who === 'bot' ? 'home' : 'crash', `street ${seed}, ${who}`);
  assert.equal(s.over, who === 'bot' ? VAN.ROWS : 0);
}
assert.equal(traffic.size, 8);
// A score in a link. It comes from a stranger, so nothing but numbers and a nickname gets through.
{
  const { pack, unpack } = globalThis.PT.BEAT, run = { score: 123450, ramps: 12, hops: 2, multi: 1, extra: 0, name: 'Zoë - b.' };
  const fair = { ...run, name: 'Zoë-Lee' };
  assert.deepEqual(unpack(pack(fair)), fair);
  assert.deepEqual(unpack(pack({ ...fair, name: '' })), { ...fair, name: '' });
  assert.equal(unpack(pack(run)).name, '', 'not a nickname');
  for (const bad of ['', '#shift=1', '0-1-1-1-1', '5-1-1-1', '-5-1-1-1-1', '999999999-1-1-1-1', '1e5-1-1-1-1', '5-1-1-1-1-']) assert.equal(unpack(bad), null, bad);
  for (const name of ['%3Cimg%20src=x%3E', '%', 'a'.repeat(40), '<b>']) assert.equal(unpack(`5-1-1-1-1-${name}`).name, '');
}
console.log(`pinball ok: ${GAMES} games, ${seen.ramp} ramps, ${seen.hopping} runs, ${seen.multi} multiballs`);
