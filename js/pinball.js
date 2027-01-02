/* The rules of the pinball table in the playground: the balls, two flippers, the ramp, the pocket, shaking and tilt. No browser calls.
   Commands, through send(): start, left(down), right(down) for the flippers, plunger(down) which shoots when it is let go,
   and shake(-1, 0 or 1), which pushes the table to the left, up or to the right.
   tick() is 1/120 of a second. The same seed and commands at the same ticks give the same game.
   One ball on the table: the third ramp starts a minigame of js/hop.js on the LED panel, the owl or the van, and the third ball in the pocket starts multiball.
   In multiball the fourth ramp is an extra ball to play later, and the fourth ball in the pocket sends one more onto the table.
   All of these keep their count when a ball is lost.
   Launch: one of five pads along the arch is lit, and a ball that comes off the arch right there gets a bonus. Harder shots go further.
   Magnet: the three pads at the right wall switch it on. It holds a ball (g.lock 1) until the next one has hit
   the four heads and the three labels.
   The side exits are open, each with a small kicking post in its mouth. Only a gold magnet, or one that holds a ball, shuts them.
   Then both roll (g.lock 2), and one in the catch over the ramp plus one in the pocket is the jackpot, again and again until one ball is left.
   Upper flippers go with the lower ones. They reach the back pocket, a toilet break, and the overtime ramp, which lands on the other one.
   Overtime is a pot that is paid when the ball is lost. The third break starts the chores: both ramps and the front pocket. Done, the pot pays double.
   An upper flipper stays up for two seconds at most. While it holds a ball, quick taps on the other side make it last: six seconds is a heavy load lifted.
   A ball lost before that is a visit to the doctor, and the pot is gone.
   Places are pixels of the table, y down. js/cabinet.js draws it. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const W = 180, H = 280, R = 4, HZ = 120, PARTS = 4; // PARTS: a tick is worked out in this many steps, so the ball never skips a wall
  const PULL = 330, FAST = 620, EASY = 260 ** 2; // pixels per second, and per second again
  const BALLS = 3, RUN = 3, FEED = 3, MULTI = 4, MOST = 5, EXTRAS = 3, LONGEST = 20 * 60 * HZ, WARN = 2, TILT = 3; // shakes. They wear off, see CALM
  const CALM = 0.45 / HZ, SHOVE = 75, STEADY = 0.5; // STEADY: how much a shake counts during multiball
  const GRACE = 2 * HZ, SAVE = 6 * HZ + GRACE, SAVE_MORE = 8 * HZ + GRACE, RESCUES = 2; // the light goes out two seconds before a ball is really lost
  const POINTS = { bumper: 100, post: 50, sling: 10, target: 250, bank: 2500, ramp: 1000, over: 500, home: 10000, pocket: 750, bonus: 3000, aim: 2500, pad: 300, head: 500, jackpot: 15000, rest: 1000, late: 2500, extra: 5000, job: 12000, lift: [1000, 2500, 10000] };
  const BREAKS = 3;
  const LIFT = { hold: 2, step: 2 * HZ, heavier: 0.03, tap: 0.14 }; // hold: seconds without help. heavier: how much faster it tires with every second. tap: what one tap gives back
  const MIDDLE = 83.5, mirror = ([x, y]) => [MIDDLE * 2 - x, y];
  const LANE = { x: 169.5, y: 258, left: 163, top: 84 };

  // The server plays a game again and must find the same score. Math.sin, cos and hypot differ a little between browsers, a square root does not.
  const sin = x => { const q = x * x; return x * (1 - q / 6 * (1 - q / 20 * (1 - q / 42 * (1 - q / 72 * (1 - q / 110 * (1 - q / 156 * (1 - q / 210))))))); }, cos = x => sin(Math.PI / 2 - x);
  const length = (x, y) => Math.sqrt(x * x + y * y);

  const walls = [];
  const PADS = [162, 139, 116, 94, 71], PAD = 9, GRIP = 600; // the launch pads along the arch, half their width, and how fast a launched ball slows down there
  const MAGNET = { x: MIDDLE, y: 176, r: 42, core: 10, pull: 1500, most: 300, wave: 2 * HZ, on: 1.2 * HZ }; // most: a faster ball is only bent. While it holds one it pulls in waves, so that no second ball stays
  const wall = (points, more = {}) => { for (let i = 1; i < points.length; i++) walls.push({ a: points[i - 1], b: points[i], type: 'wall', ...more }); };
  const arch = Array.from({ length: 21 }, (_, i) => { const u = Math.PI * (1 - i / 20); return [90 + 86 * cos(u), 60 - 56 * sin(u)]; });
  wall([[4, H + 20], [4, 60]]); wall(arch, { arch: true }); wall([[176, 60], [176, H + 20]]);
  wall([[LANE.left, LANE.top], [LANE.left, H + 20]]);
  wall([[LANE.left, LANE.top], [176, 74]], { gate: true }); // shuts behind the ball
  const GUIDE = [[17, 198], [17, 226], [50, 245]], SLING = [[31, 196], [31, 220], [48, 232]];
  for (const side of [p => p, mirror]) {
    wall(GUIDE.map(side)); wall(SLING.map(side));
    wall([SLING[0], SLING[2]].map(side), { type: 'sling', side: side === mirror ? 1 : 0 });
  }
  const RAMP = { left: 120, right: 138, y: 118, walls: [[113, 134], [121, 117], [121, 91], [137, 98], [137, 117], [143, 134]] }; // short, so that a shot can pass at its right
  wall(RAMP.walls, { back: 0.05 }); // no bounce, so a shot that is a little off slides in
  // The pocket, at the end of a small ramp. It holds a ball for a moment and shoots it out to the right flipper.
  const POCKET = { x: 34.5, hole: 105, walls: [[22, 129], [27, 112], [27, 96], [34.5, 89.5], [42, 96], [42, 112], [47, 129]] };
  wall(POCKET.walls, { back: 0.05 });
  // The back pocket, and the way in to the overtime ramp, which goes up at its end.
  const BACK = { x: 48.5, hole: 50, walls: [[34, 67], [40.5, 54], [40.5, 46], [48.5, 40], [56.5, 46], [56.5, 54], [63, 67]] };
  wall(BACK.walls, { back: 0.05 });
  const LATE = { x: 115, top: 73, low: 99, walls: [[110, 80], [124, 75], [124, 100], [110, 101]] };
  wall(LATE.walls, { back: 0.05 });
  const TARGETS = [132, 148, 164].map((y, i) => ({ a: [8, y], b: [8, y + 13], type: 'target', n: i }));
  walls.push(...TARGETS);
  const SIDE = [132, 148, 164].map((y, i) => ({ a: [161, y], b: [161, y + 13], type: 'pad', n: i }));
  walls.push(...SIDE);
  const SHUT = [[4, 189], [17, 198]]; // over a side exit
  for (const side of [p => p, mirror]) wall(SHUT.map(side), { shut: true });
  const BUMPERS = [[82, 72], [108, 61], [82, 44], [66, 30]].map(([x, y], n) => ({ x, y, r: 8.5, n })); // far enough apart to let a ball in, and close enough to keep it for a while
  const POSTS = [0, 1].map(n => ({ x: n ? MIDDLE * 2 - 11.5 : 11.5, y: 182, r: 2.5, n })); // in the mouths of the side exits
  const PINNED = 12; // after so many hits in a row the heads get tired, so that no ball stays between them for ever
  const THICK = 2.5, REST = 0.44, UP = -0.55, HIGH = { long: 27, rest: 1.2, up: -0.3, drop: 30 }; // the angles of a flipper, and the upper pair
  const FLIPPERS = [{ x: 51.5, y: 246, way: 1, long: 28, rest: REST, up: UP }, { x: MIDDLE * 2 - 51.5, y: 246, way: -1, long: 28, rest: REST, up: UP }, { x: 43, y: 103, way: 1, ...HIGH }, { x: 120.5, y: 103, way: -1, ...HIGH }];
  // The upper pair turns under the stock pocket and the ramp, and lies against their walls. A ball inside those never touches it.
  const nearHigh = (x, y) => y > 88 && y < 138 && x > 42 + Math.max(0, y - 112) * 0.29 && x < 121 - Math.max(0, y - 117) * 0.47;
  const SWING = [17, 11], DRAG = 2; // how fast flippers go up and down. The upper ones drop faster, or balls bounce off their backs

  // Which walls a ball can touch from a square of the table, so that most steps look at none.
  const CELL = 5, WIDE = W / CELL, grid = [], open = []; // open: nothing within reach of a whole tick
  for (let i = 0; i < WIDE * (H / CELL); i++) {
    const x = (i % WIDE + 0.5) * CELL, y = (Math.floor(i / WIDE) + 0.5) * CELL;
    const far = ({ a, b }) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)));
      return length(x - a[0] - dx * t, y - a[1] - dy * t);
    }, away = R + 1 + CELL + 2;
    grid.push(walls.filter(w => far(w) < away));
    open.push(y < 215 && !(y > 82 && y < 144 && x > 34 && x < 130) && walls.every(w => far(w) > away + 4) && [...BUMPERS, ...POSTS].every(o => length(x - o.x, y - o.y) > o.r + away + 4));
  }
  const cell = (x, y) => x > 0 && x < W && y > 0 && y < H ? Math.floor(y / CELL) * WIDE + Math.floor(x / CELL) : -1;

  // The ramp goes up from its mouth, over the top and down to the left lane.
  const curve = [[129, 118], [129, 96], [127, 66], [118, 42], [101, 28], [80, 24], [54, 28], [34, 42], [22, 66], [18, 96], [20, 130], [24, 160], [24, 194]];
  function track(curve) { // a point for every pixel of the way
    const rail = [];
    for (let i = 1; i < curve.length; i++) {
      const p = [curve[i - 2] || curve[i - 1], curve[i - 1], curve[i], curve[i + 1] || curve[i]];
      for (let k = 0; k < 200; k++) { // Catmull-Rom
        const t = k / 200, q = [0, 1].map(j => 0.5 * (2 * p[1][j] + (p[2][j] - p[0][j]) * t + (2 * p[0][j] - 5 * p[1][j] + 4 * p[2][j] - p[3][j]) * t * t + (3 * p[1][j] - p[0][j] - 3 * p[2][j] + p[3][j]) * t * t * t)), last = rail.at(-1);
        if (!last || length(q[0] - last[0], q[1] - last[1]) >= 1) rail.push(q);
      }
    }
    return rail;
  }
  const RAIL = track(curve);
  const TOP = RAIL.findIndex(p => p[0] < 86); // here it counts, and the catch holds the ball during the run

  // Overtime goes under the other ramp, over the top of it, and lands on it behind the catch.
  const JOIN = RAIL.findIndex(p => p[0] < 30), OVER = track([[118, 87], [131, 84], [140, 70], [142, 52], [136, 32], [122, 17], [104, 9], [84, 8], [62, 14], [42, 30], RAIL[JOIN]]);
  const RAILS = [{ points: RAIL, top: TOP }, { points: OVER, top: OVER.findIndex(p => p[0] < 86) }];

  const SIDES = ['left', 'right'], CODES = [['left', false], ['left', true], ['right', false], ['right', true], ['plunger', false], ['plunger', true], ['shake', -1], ['shake', 0], ['shake', 1]];

  PT.createPinball = function (seed = 1) {
    const dice = PT.random(seed), random = () => dice() / 2 ** 32, listeners = [];
    // balls: those on the table. feed: how many still come out of the lane by themselves. row, fed, push, more: the counts for the run, multiball, the extra ball and one more ball.
    const g = { phase: 'ready', ball: 0, score: 0, balls: [], feed: 0, flips: FLIPPERS.map(f => f.rest), down: [false, false], plunger: 0, pulled: false, targets: [false, false, false],
      multi: false, row: 0, fed: 0, push: 0, more: 0, extra: 0, earned: 0, ramps: 0, hops: 0, street: false, homes: [0, 0], save: 0, shaken: 0, tilt: false, hop: null, ticks: 0,
      goal: -1, pads: [false, false, false], magnet: false, lock: 0, free: Array(BUMPERS.length + 3).fill(false), rescues: 0, jackpots: 0,
      breaks: 0, pot: 0, chores: null, tired: [0, 0], lift: null, // tired: each upper flipper, 1 lets go. lift: the side that holds a ball, for how many ticks, and the taps
      get shut() { return g.magnet && !g.multi || g.lock === 1; } }; // chores: done or not, for the ramp, overtime and the front pocket // goal: the lit pad while a ball is launched. free: the heads and labels that were hit while the magnet holds a ball. rescues: how many more balls the light brings back
    const emit = (type, data) => listeners.forEach(fn => fn({ type, ...data }, g));
    let b = null; // the ball being worked out
    let quiet = 0, rest = 0, next = 0, first = false; // ticks: until a wall sounds again, until the next ball, and until the next one comes by itself. first: this ball still gets its save
    const score = n => { g.score += n; };
    // gate: it has left the lane. pocket: ticks until it comes out, and back: of the back one. slow: ticks that it lies still. held: by the magnet.
    // wait: the pocket or the catch keeps it for the jackpot. up: on its way from the lane along the arch, with the last pad it touched.
    const fresh = () => ({ x: LANE.x, y: LANE.y, vx: 0, vy: 0, gate: false, rail: null, pocket: 0, back: false, pipe: false, slow: 0, held: false, wait: false, up: null, pinned: 0, bumped: 0 });
    const still = o => o.pocket || o.held;

    function toLane() {
      Object.assign(g, { phase: 'lane', balls: [...g.balls.filter(o => o.held), fresh()], plunger: 0, pulled: false });
      if (g.goal < 0) g.goal = Math.floor(random() * PADS.length);
      emit('lane', { lock: g.lock });
    }
    function nextBall() {
      Object.assign(g, { tilt: false, shaken: 0, save: 0, feed: 0, balls: [], multi: false, lock: 0, goal: -1, targets: [false, false, false] });
      if (g.extra) { g.extra--; emit('again'); } else {
        if (g.ball === BALLS) { g.phase = 'over'; return emit('over'); }
        g.ball++;
      }
      first = true;
      toLane();
    }
    function feed(n, wait) { g.feed += n; next = Math.max(next, wait); }
    function drain() {
      g.balls.splice(g.balls.indexOf(b), 1);
      if (!g.tilt && g.save > 0) {
        if (--g.rescues <= 0) g.save = 0;
        feed(1, HZ);
        return emit('saved');
      }
      const left = g.balls.length + g.feed;
      if (left) {
        emit('gone');
        if (left === 1 && g.multi && !g.tilt) { g.multi = false; g.save = 0; emit('single'); }
        else if (left === 1 && g.lock && !g.tilt) { const held = g.lock < 2; g.lock = 0; g.save = 0; letGo(); emit('single', { lock: true, held }); }
        return;
      }
      g.phase = 'gone';
      rest = HZ * 1.6;
      const { pot, chores } = g;
      g.pot = 0; g.chores = null;
      emit('drain');
      if (g.tilt) return;
      if (chores) { rest = HZ * 2.6; return emit('doctor', { pot }); }
      if (pot) { rest = HZ * 2.6; score(pot); emit('paid', { pot }); }
    }
    // Everything that the magnet, the catch or the pocket keeps comes loose. From the magnet it drops to one of the flippers.
    function letGo() {
      for (const o of g.balls) {
        if (o.held) Object.assign(o, { held: false, x: MAGNET.x, y: MAGNET.y, vx: (random() < 0.5 ? -1 : 1) * (15 + random() * 7), vy: -130 });
        o.wait = false;
      }
    }
    function pad(n) {
      if (g.pads[n] || g.magnet || g.multi || g.lock || g.tilt) return;
      g.pads[n] = true;
      score(POINTS.pad);
      const left = g.pads.filter(x => !x).length;
      emit('pad', { n, left });
      if (!left) { g.magnet = true; emit('magnet'); }
    }
    function chore(n) {
      if (!g.chores || g.chores[n] || g.tilt) return;
      g.chores[n] = true;
      const left = g.chores.filter(x => !x).length;
      if (left) return emit('chore', { n, left });
      const pot = g.pot * 2;
      g.chores = null; g.pot = 0;
      score(POINTS.job + pot);
      emit('job', { points: POINTS.job + pot });
    }
    function rested() {
      b.pocket = HZ * 1.1; b.back = true;
      if (g.tilt) return;
      score(POINTS.rest);
      if (g.chores) return emit('break', { n: 0 });
      emit('break', { n: ++g.breaks });
      if (g.breaks < BREAKS) return;
      Object.assign(g, { breaks: 0, chores: [false, false, false], pot: g.pot + POINTS.extra });
      b.pocket = HZ * 2.4;
      emit('chores');
    }
    // It bends the way of a ball, and only the middle holds one. True when it has the ball.
    function magnet(dt) {
      const x = MAGNET.x - b.x, y = MAGNET.y - b.y, d = length(x, y);
      if (d > MAGNET.r || d === 0 || g.lock && g.ticks % MAGNET.wave > MAGNET.on) return false;
      if (!g.lock && d < MAGNET.core && length(b.vx, b.vy) < MAGNET.most) {
        Object.assign(b, { held: true, x: MAGNET.x, y: MAGNET.y, vx: 0, vy: 0 });
        Object.assign(g, { magnet: false, lock: 1, save: 0 });
        g.pads.fill(false); g.free.fill(false); g.targets.fill(false);
        emit('held');
        first = true; g.goal = -1;
        toLane();
        return true;
      }
      const far = 1 - d / MAGNET.r, pull = MAGNET.pull * far * far * dt;
      b.vx += x / d * pull; b.vy += y / d * pull;
      return false;
    }
    // One ball in the catch or the pocket, while two are loose. With both it is the jackpot.
    function keep(where) {
      b.wait = true;
      score(POINTS.ramp);
      emit('caught', { where });
      if (g.balls.filter(o => o.wait).length < 2) return;
      g.jackpots++;
      score(POINTS.jackpot);
      letGo();
      emit('jackpot');
    }
    // The launched ball comes off the arch.
    function landed() {
      const { last, hand } = b.up;
      b.up = null;
      if (!hand) return;
      b.vx = Math.min(b.vx, -45);
      const hit = last === g.goal && !g.tilt;
      g.goal = -1;
      if (hit) score(POINTS.aim);
      emit('landed', { n: last, hit });
    }
    // While the magnet is gold, the stock pocket sends its ball through a pipe to the toilet, if that is free.
    function piped() {
      if (!b.pipe || g.tilt || g.balls.some(o => o !== b && o.pocket && o.back)) return false;
      Object.assign(b, { x: BACK.x, y: BACK.hole, pipe: false });
      emit('pipe');
      rested();
      return true;
    }
    // The pocket has a ball. What it is worth depends on how many are on the table.
    function pocketed() {
      b.pocket = HZ * 0.9; b.back = false;
      if (g.tilt) return;
      b.pipe = !g.multi && (g.magnet || g.lock === 1);
      chore(2);
      if (g.lock === 2) return keep('pocket');
      if (g.lock) { score(POINTS.pocket); return emit('later'); }
      if (!g.multi) {
        g.fed++;
        score(POINTS.pocket);
        emit('pocket', { n: g.fed });
        if (g.fed < FEED) return;
        Object.assign(g, { fed: 0, multi: true, shaken: 0, more: 0, save: SAVE, rescues: RESCUES });
        b.pocket = HZ * 2.4;
        feed(2, HZ * 0.9);
        return emit('multi');
      }
      g.more++;
      score(POINTS.bonus);
      emit('bonus', { n: g.more });
      if (g.more < MULTI) return;
      g.more = 0;
      if (g.balls.length + g.feed < MOST) { feed(1, HZ * 0.6); emit('added'); }
    }
    // Takes the ball off a surface with this normal. Returns how hard it came in.
    function bounce(nx, ny, back, sx = 0, sy = 0) {
      const into = -((b.vx - sx) * nx + (b.vy - sy) * ny);
      if (into <= 0) return 0;
      const out = into < 18 ? 0 : back;
      b.vx += nx * into * (1 + out); b.vy += ny * into * (1 + out);
      return into;
    }
    // Where the ball touches a line of this thickness, or nothing.
    function touch(p, q, thick) {
      const dx = q[0] - p[0], dy = q[1] - p[1], t = Math.max(0, Math.min(1, ((b.x - p[0]) * dx + (b.y - p[1]) * dy) / (dx * dx + dy * dy)));
      const px = p[0] + dx * t, py = p[1] + dy * t, x = b.x - px, y = b.y - py, d = length(x, y);
      if (d >= R + thick || d === 0) return null;
      b.x = px + x / d * (R + thick); b.y = py + y / d * (R + thick);
      return { nx: x / d, ny: y / d, px, py };
    }
    const kick = (c, speed) => { const now = b.vx * c.nx + b.vy * c.ny; if (now < speed) { b.vx += c.nx * (speed - now); b.vy += c.ny * (speed - now); } };
    // The heads come first, then the three labels. All of them make the magnet let go.
    function freed(n) {
      if (g.lock !== 1 || g.free[n]) return;
      g.free[n] = true;
      score(POINTS.head);
      emit('head', { n, left: g.free.filter(x => !x).length });
      if (!g.free.every(Boolean)) return;
      g.lock = 2; g.save = 0;
      g.targets.fill(false);
      letGo();
      emit('free');
    }
    function hitWall(w) {
      if (w.shut && !g.shut || w.gate && !b.gate || w.type === 'target' && g.targets[w.n]) return;
      const c = touch(w.a, w.b, 1);
      if (!c) return;
      const hard = bounce(c.nx, c.ny, w.arch && b.up?.hand ? 0 : w.back ?? 0.5);
      if (w.arch && b.up && b.y < 62) {
        const n = PADS.findIndex(x => Math.abs(b.x - x) <= PAD);
        b.up.last = n < 0 && b.x > 100 ? b.up.last : n;
      }
      if (w.type === 'pad' && hard > 20) pad(w.n);
      if (w.type === 'sling' && hard > 25 && !g.tilt) { kick(c, 230); score(POINTS.sling); return emit('sling', { side: w.side }); }
      if (w.type === 'target' && hard > 20 && !g.tilt) {
        g.targets[w.n] = true;
        score(POINTS.target);
        emit('target', { n: w.n });
        if (g.targets.every(Boolean)) { score(POINTS.bank); if (g.lock !== 1) g.targets.fill(false); const safe = !g.multi && !g.lock && !g.chores; if (safe) { g.save = Math.max(g.save, SAVE_MORE); g.rescues = 1; } emit('bank', { safe }); }
        freed(BUMPERS.length + w.n);
        return;
      }
      if (hard > 70 && quiet <= 0) { quiet = 10; emit('wall', { hard: Math.min(1, hard / 420) }); }
    }
    function hitBumper(o) {
      const x = b.x - o.x, y = b.y - o.y, d = length(x, y) || 1;
      if (d >= R + o.r) return;
      const c = { nx: x / d, ny: y / d };
      b.x = o.x + c.nx * (R + o.r); b.y = o.y + c.ny * (R + o.r);
      if (!bounce(c.nx, c.ny, 0.6) || g.tilt) return;
      b.pinned = g.ticks - b.bumped < HZ * 0.7 ? b.pinned + 1 : 1; b.bumped = g.ticks;
      kick(c, b.pinned > PINNED ? 90 : 225 + random() * 50);
      score(POINTS.bumper);
      emit('bumper', { n: o.n, flat: Math.abs(c.nx) > Math.abs(c.ny) });
      freed(o.n);
    }
    function hitPost(o) {
      const x = b.x - o.x, y = b.y - o.y, d = length(x, y) || 1;
      if (d >= R + o.r) return;
      const c = { nx: x / d, ny: y / d };
      b.x = o.x + c.nx * (R + o.r); b.y = o.y + c.ny * (R + o.r);
      if (!bounce(c.nx, c.ny, 0.5) || g.tilt) return;
      kick(c, 105 + random() * 60);
      score(POINTS.post);
      emit('post', { n: o.n });
    }
    const tip = (f, a) => [f.x + cos(a) * f.long * f.way, f.y + sin(a) * f.long];
    // Upper flippers. gone: it let go, until the button is up. felt: the last tick that a slow ball lay on it, since: the first one.
    const gone = [false, false], felt = [-99, -99], since = [0, 0];
    function strain() {
      for (const i of [0, 1]) {
        if (!g.down[i] || g.tilt) { g.tired[i] = 0; gone[i] = false; if (g.lift?.side === i) g.lift = null; continue; }
        if (gone[i]) continue;
        const lift = g.lift?.side === i ? g.lift : null, holds = g.ticks - felt[i] < 12;
        g.tired[i] += (1 / LIFT.hold + (lift ? LIFT.heavier * lift.ticks / HZ : 0)) / HZ;
        if (!lift && !g.lift && holds && g.ticks - since[i] > HZ * 0.3) { g.lift = { side: i, ticks: 0, taps: 0 }; emit('lift', { side: i }); }
        else if (lift && !holds) g.lift = null;
        else if (lift && ++lift.ticks % LIFT.step === 0) {
          const n = lift.ticks / LIFT.step, points = POINTS.lift[n - 1];
          score(points);
          emit('lifted', { n, points });
          if (n === POINTS.lift.length) { g.lift = null; gone[i] = true; continue; }
        }
        if (g.tired[i] >= 1) { gone[i] = true; if (g.lift === lift && lift) { g.lift = null; emit('weak', { taps: lift.taps }); } }
      }
    }
    // The flippers move first. ways: where each is after every part of this tick, ends: its tip there.
    const ways = FLIPPERS.map(f => Array(PARTS + 1).fill(f.rest)), ends = ways.map((w, i) => w.map(a => tip(FLIPPERS[i], a)));
    function swing(i, dt) {
      const way = ways[i], f = FLIPPERS[i], up = g.down[i % 2] && !g.tilt && !(i > 1 && gone[i - 2]);
      for (let k = 0; k <= PARTS; k++) {
        const was = way[k];
        way[k] = k ? up ? Math.max(f.up, way[k - 1] - SWING[0] * dt) : Math.min(f.rest, way[k - 1] + (f.drop || SWING[1]) * dt) : g.flips[i];
        if (way[k] !== was) ends[i][k] = tip(FLIPPERS[i], way[k]);
      }
      g.flips[i] = way[PARTS];
    }
    function hitFlipper(i, dt, k) {
      const f = FLIPPERS[i], was = ways[i][k - 1], to = ways[i][k], c = touch([f.x, f.y], ends[i][k], THICK);
      if (!c) return;
      if (i > 1 && length(b.vx, b.vy) < 60) { if (g.ticks - felt[i - 2] > 12) since[i - 2] = g.ticks; felt[i - 2] = g.ticks; }
      b.vx *= 1 - DRAG * dt; b.vy *= 1 - DRAG * dt;
      const turn = (to - was) / dt * f.way; // the speed of the flipper where they touch
      const hard = bounce(c.nx, c.ny, to === was ? 0.3 : 0.15, -(c.py - f.y) * turn, (c.px - f.x) * turn);
      if (hard > 70 && quiet <= 0) { quiet = 10; emit('flick', { side: i, hard: Math.min(1, hard / 420) }); }
    }
    function onRail(dt) {
      if (b.wait) return;
      const r = b.rail, { points, top } = RAILS[r.way];
      if (r.at < top) r.v -= PULL * 0.5 * dt; else r.v = Math.min(210, Math.max(110, r.v + 90 * dt));
      r.at += r.v * dt;
      if (!r.way && r.v > 0 && r.at > top - R * 2 && r.at < top + R && g.balls.some(o => o !== b && o.rail && o.wait)) { // the catch is taken: it bumps into that ball and rolls back
        Object.assign(r, { at: top - R * 2, v: -Math.max(60, r.v * 0.4) });
        [b.x, b.y] = points[r.at];
        score(POINTS.ramp);
        emit('full');
        return chore(0);
      }
      if (r.at <= 0) { [b.x, b.y] = points[0]; b.y += 1; b.vx = r.way ? -Math.max(40, -r.v) : 0; b.vy = r.way ? 20 : Math.max(20, -r.v); if (r.way) b.x = LATE.x - 1; b.rail = null; return emit('back'); } // too slow: it rolls out again
      if (r.way && r.at >= points.length - 1) { Object.assign(r, { at: JOIN, way: 0 }); [b.x, b.y] = RAIL[JOIN]; return; }
      if (r.at >= points.length - 1) { [b.x, b.y] = RAIL.at(-1); b.vx = 0; b.vy = 20; b.rail = null; return; }
      [b.x, b.y] = points[r.at | 0];
      if (r.at < top || r.done) return;
      r.done = true;
      if (g.tilt) return;
      if (r.way) { g.pot += POINTS.late; score(POINTS.ramp); emit('late', { pot: g.pot }); return chore(1); }
      chore(0);
      g.ramps++;
      if (g.lock === 2) return keep('ramp');
      if (g.lock) { score(POINTS.ramp); return emit('later'); }
      if (g.multi) { // the run waits until there is one ball again
        score(POINTS.ramp * ++g.push);
        emit('push', { n: g.push });
        if (g.push < MULTI) return;
        g.push = 0;
        if (g.earned < EXTRAS) { g.earned++; g.extra++; emit('extra'); } else { score(POINTS.home); emit('extra', { points: POINTS.home }); }
        return;
      }
      score(POINTS.ramp * ++g.row);
      emit('ramp', { row: g.row });
      if (g.row < RUN) return;
      g.row = 0;
      g.phase = 'hop';
      const which = +g.street; // the owl and the van take turns
      g.hop = (which ? PT.createVan : PT.createHop)(random, type => {
        if (type === 'over') score(POINTS.over);
        if (type === 'home') { score(POINTS.home); g.hops++; g.homes[which]++; }
        if (type === 'home' || type === 'crash') rest = HZ * 2;
        emit('hop', { what: type });
      }, g.homes[which]);
      g.street = !g.street;
      g.down.fill(false);
      emit('hopping', { van: !!which });
    }
    // k: which part of the tick, or 0 for a whole one far from everything.
    function roll(dt, k) {
      const { x, y } = b;
      if ((g.magnet || g.lock === 1) && !g.multi && !g.tilt && b.gate && !b.up && magnet(dt)) return;
      // A ball that was launched by hand holds on to the arch until it is too slow, so the strength of the shot decides where it drops.
      if (b.up?.hand && b.y < 62 && b.vy < 300) {
        const v = length(b.vx, b.vy), to = v - GRIP * dt;
        if (to < 60 || b.x < 50) landed(); else { b.vx *= to / v; b.vy *= to / v; }
      } else b.vy += PULL * dt;
      if (b.up && b.gate && b.y > 84) landed(); // one that came out by itself
      const v = length(b.vx, b.vy);
      if (v > FAST) { b.vx *= FAST / v; b.vy *= FAST / v; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y <= RAMP.y && y > RAMP.y && b.x > RAMP.left && b.x < RAMP.right) { b.rail = { at: 1, v: -b.vy, done: false, way: 0 }; return emit('up'); }
      if (b.x >= LATE.x && x < LATE.x && b.y > LATE.top && b.y < LATE.low && b.vx > 110 && b.vx > Math.abs(b.vy) * 0.6) { b.rail = { at: 1, v: Math.max(240, length(b.vx, b.vy)), done: false, way: 1 }; return emit('up'); } // only flat and quick shots, so not from a lower flipper, and not a ball that rolls down the upper one. A belt pulls it up, so whoever gets in also gets over
      if (b.y < BACK.hole + 5 && b.y > BACK.hole - 9 && Math.abs(b.x - BACK.x) < 7 && !g.balls.some(o => o.pocket && o.back)) { Object.assign(b, { x: BACK.x, y: BACK.hole, vx: 0, vy: 0 }); return rested(); }
      if (b.y <= POCKET.hole + 4 && Math.abs(b.x - POCKET.x) < 9 && b.y > POCKET.hole - 13 && !g.balls.some(o => o.pocket && !o.back)) { Object.assign(b, { x: POCKET.x, y: POCKET.hole, vx: 0, vy: 0 }); return pocketed(); }
      // A pocket that is taken sends the next ball back.
      for (const [h, back] of [[POCKET, false], [BACK, true]]) if (b.y < h.hole + 13 && b.y > h.hole - 12 && Math.abs(b.x - h.x) < 9 && g.balls.some(o => o.pocket && o.back === back)) b.vy = Math.max(b.vy, 130);
      if (!b.gate && b.x < LANE.left - R) { b.gate = true; if (first) { first = false; if (!g.tilt) { g.save = SAVE; g.rescues = 1; } } }
      if (!k) return;
      const at = cell(b.x, b.y);
      for (const w of grid[at] || walls) hitWall(w);
      if (b.y < 124) for (const o of BUMPERS) hitBumper(o); else if (b.y > 170 && b.y < 194) for (const o of POSTS) hitPost(o);
      if (b.y > 224) { hitFlipper(0, dt, k); hitFlipper(1, dt, k); } else if (nearHigh(b.x, b.y)) { hitFlipper(2, dt, k); hitFlipper(3, dt, k); }
      if (!b.gate && b.y >= LANE.y) { // the shot was too soft
        if (first) toLane(); else shoot();
        return;
      }
    }
    // Two balls that touch swap their speed along the line between them.
    function meet(p, q) {
      if (p.rail || q.rail) return;
      const x = q.x - p.x, y = q.y - p.y, d = length(x, y);
      if (d >= R * 2) return;
      const nx = d ? x / d : 1, ny = d ? y / d : 0, part = (R * 2 - d) / 2, into = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
      for (const [o, way] of [[p, -1], [q, 1]]) if (!still(o)) {
        o.x += nx * part * way; o.y += ny * part * way;
        if (into > 0) { o.vx += nx * into * 0.95 * way; o.vy += ny * into * 0.95 * way; }
      }
      if (into > 70 && quiet <= 0) { quiet = 10; emit('click', { hard: Math.min(1, into / 420) }); }
    }
    function shoot() { Object.assign(b, { x: LANE.x, y: LANE.y, vx: 0, vy: -(560 + random() * 30), up: { last: -1, hand: false } }); emit('launch', { hard: 0.9, auto: true }); }
    function step() {
      const dt = 1 / HZ / PARTS;
      strain();
      FLIPPERS.forEach((f, i) => swing(i, dt));
      if (g.phase !== 'play') return;
      for (const o of g.balls.length > 1 ? [...g.balls] : g.balls) {
        b = o;
        if (still(b)) continue;
        if (b.rail) onRail(1 / HZ);
        else if (open[cell(b.x, b.y)]) roll(1 / HZ, 0);
        else for (let k = 1; k <= PARTS && !b.rail && !b.pocket && b.y < H + 8 && g.phase === 'play'; k++) if (b.y < 215 && !nearHigh(b.x, b.y) && b.vx * b.vx + b.vy * b.vy < EASY) roll(dt * 2, k++); else roll(dt, k);
        if (b.y > H + 8) drain();
        if (g.phase !== 'play') return;
      }
      for (let i = 1; i < g.balls.length; i++) for (let j = 0; j < i; j++) meet(g.balls[i], g.balls[j]);
    }
    // Once per tick: balls that wait in the pocket or the lane, and balls that lie still.
    function wake() {
      if (next > 0) next--;
      if (g.tilt) g.feed = 0;
      if (g.feed && !next && g.balls.every(o => o.gate)) { g.feed--; next = HZ * 0.9; g.balls.push(b = fresh()); shoot(); }
      for (b of g.balls) {
        if (b.pocket && !b.wait) {
          b.pocket = Math.max(0, Math.ceil(b.pocket) - 1);
          if (!b.pocket && !b.back && piped()) continue;
          if (!b.pocket && b.back) { Object.assign(b, { y: BACK.hole + 7, vx: 12 + random() * 14, vy: 60, pocket: 0, back: false }); emit('out'); } else if (!b.pocket) { Object.assign(b, { y: POCKET.hole + 6, vx: 105 + random() * 20, vy: 190, pocket: 0 }); emit('out'); }
        }
        // It gets a push. Not while a flipper holds it.
        b.slow = !b.rail && !still(b) && length(b.vx, b.vy) < 12 && !(g.down[0] || g.down[1]) ? b.slow + 1 : 0;
        if (b.slow > HZ * 1.5) { b.slow = 0; b.vx = (random() - 0.5) * 160; b.vy = -140; emit('nudge'); }
      }
      if (!g.balls.length && !g.feed) { g.phase = 'gone'; rest = HZ; emit('drain'); } // tilted while the next one was on its way
    }

    const commands = {
      start() { if (g.phase !== 'ready' && g.phase !== 'over') return; Object.assign(g, { ball: 0, score: 0, ramps: 0, hops: 0, street: random() < 0.5, homes: [0, 0], row: 0, fed: 0, push: 0, more: 0, extra: 0, earned: 0, magnet: false, jackpots: 0, breaks: 0, pot: 0, chores: null }); g.pads.fill(false); next = 0; emit('start'); nextBall(); },
      left(on) { flip(0, on); }, right(on) { flip(1, on); },
      plunger(on) {
        if (g.phase !== 'lane' || !!on === g.pulled) return;
        g.pulled = !!on;
        if (on) return emit('pull');
        Object.assign(g.balls.at(-1), { vy: -(330 + 260 * g.plunger + random() * 10), up: { last: -1, hand: true } }); // never twice the same
        g.phase = 'play';
        emit('launch', { hard: g.plunger });
      },
      shake(way) {
        if (g.phase !== 'play' || g.tilt || ![-1, 0, 1].includes(way)) return;
        g.shaken += g.multi || g.lock === 2 ? STEADY : 1;
        if (g.shaken > TILT) { g.tilt = true; g.save = 0; g.goal = -1; letGo(); return emit('tilt'); }
        for (const o of g.balls) if (!o.rail && !still(o)) { o.vx += way * SHOVE; o.vy -= way ? SHOVE * 0.4 : SHOVE; }
        emit('shake', { way, warn: g.shaken > WARN });
      },
    };
    function flip(i, on) {
      on = !!on;
      if (g.phase === 'hop') { g.hop.press(i, on); g.down[i] = on; return; }
      if (g.down[i] === on) return;
      g.down[i] = on;
      if (on && g.lift && g.lift.side !== i) { g.lift.taps++; g.tired[g.lift.side] = Math.max(0, g.tired[g.lift.side] - LIFT.tap); emit('tap', { n: g.lift.taps }); }
      if (on && !g.tilt && (g.phase === 'play' || g.phase === 'lane')) emit('flip', { side: i });
    }
    // log: what was sent, for the leaderboard. Each number is the ticks since the one before, times CODES.length, plus what it was.
    const log = [];
    let last = 0;
    function send(name, a) {
      if (!Object.hasOwn(commands, name)) return;
      const code = CODES.findIndex(c => c[0] === name && c[1] === (name === 'shake' ? a : !!a));
      if (code >= 0 && g.ball) { log.push((g.ticks - last) * CODES.length + code); last = g.ticks; }
      commands[name](a);
    }
    return {
      state: g, log, send,
      on: fn => listeners.push(fn),
      tick() {
        g.ticks++;
        if (quiet > 0) quiet--;
        if (g.phase === 'lane' && g.pulled) g.plunger = Math.min(1, g.plunger + 1 / HZ);
        step();
        if (g.phase === 'hop') { g.hop.tick(); if (g.hop.state.phase !== 'run' && --rest <= 0) { g.phase = 'play'; g.hop = null; emit('goon'); } return; }
        if (g.phase === 'gone' && --rest <= 0) return nextBall();
        if (g.phase !== 'play') return;
        g.shaken = Math.max(0, g.shaken - CALM);
        if (g.save > 0) g.save--;
        wake();
      },
      // A simple player: flips when the ball is on the outer part of a flipper. For the test and the cabinet in the playground.
      think() {
        const late = 18 + (g.ticks >> 8) * 7 % 11, asleep = (g.ticks >> 7) * 5 % 9 < 2; // not always the same shot, and sometimes too late
        if (g.phase === 'hop') { g.hop.think().forEach((on, i) => { if (on !== g.down[i]) send(SIDES[i], on); }); return; }
        if (g.phase === 'lane') { const on = !g.pulled || g.plunger < [0.33, 0.52, 0.69, 0.79, 0.93][g.goal]; if (on !== g.pulled) send('plunger', on); return; }
        const ripe = (f, from, top) => g.balls.some(o => { const along = (o.x - f.x) * f.way; return !o.rail && o.y > top && o.y < top + 32 && along > from && along < Math.min(32, from + 14); });
        SIDES.forEach((side, i) => { const on = g.phase === 'play' && !asleep && (ripe(FLIPPERS[i], late, 236) || ripe(FLIPPERS[i + 2], late / 2 - 4, 98)); if (on !== g.down[i]) send(side, on); });
      },
    };
  };
  // Plays a game again from its seed and log. Null when it is not a whole game. The log may hold anything.
  PT.replayPinball = function (seed, log) {
    if (!Number.isInteger(seed) || seed < 1 || seed > 0xffffffff || !Array.isArray(log) || log.length > 20000 || !log.every(n => Number.isInteger(n) && n >= 0)) return null;
    const game = PT.createPinball(seed), g = game.state;
    game.send('start');
    for (const n of log) {
      for (let wait = Math.floor(n / CODES.length); wait > 0; wait--) { if (g.phase === 'over' || g.ticks > LONGEST) return null; game.tick(); }
      game.send(...CODES[n % CODES.length]);
    }
    while (g.phase !== 'over') { if (g.phase === 'lane' || g.ticks > LONGEST) return null; game.tick(); }
    return g;
  };
  PT.PINBALL = { LONGEST, W, H, R, HZ, BALLS, RUN, FEED, MULTI, MOST, GRACE, TILT, POINTS, LANE, RAMP, POCKET, RAIL, TOP, walls, TARGETS, PADS, PAD, SIDE, MAGNET, SHUT, BACK, LATE, RAILS, BREAKS, LIFT, BUMPERS, POSTS, FLIPPERS, THICK, REST, GUIDE, SLING, arch };
})(globalThis);
