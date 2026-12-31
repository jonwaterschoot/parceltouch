/* The rules of the pinball table in the playground: the ball, two flippers, the ramp, shaking and tilt. No browser calls.
   Commands, through send(): start, left(down), right(down) for the flippers, plunger(down) which shoots when it is let go,
   and shake(-1, 0 or 1), which pushes the table to the left, up or to the right.
   tick() is 1/120 of a second. The same seed and commands at the same ticks give the same game.
   Three ramps in a row, without a bumper or a lost ball in between, start js/hop.js on the LED panel.
   Places are pixels of the table, y down. js/cabinet.js draws it. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const W = 180, H = 280, R = 4, HZ = 120, PARTS = 4; // PARTS: a tick is worked out in this many steps, so the ball never skips a wall
  const PULL = 330, FAST = 620; // pixels per second, and per second again
  const BALLS = 3, IN_ROW = 3, SAVE = 8 * HZ, SAVE_MORE = 15 * HZ, WARN = 2, TILT = 3; // shakes. They wear off, see CALM
  const CALM = 0.45 / HZ, SHOVE = 75;
  const POINTS = { bumper: 100, sling: 10, target: 250, bank: 2500, ramp: 1000, over: 500, home: 10000 };
  const MIDDLE = 83.5, mirror = ([x, y]) => [MIDDLE * 2 - x, y];
  const LANE = { x: 169.5, y: 258, left: 163, top: 84 };

  const walls = [];
  const wall = (points, more = {}) => { for (let i = 1; i < points.length; i++) walls.push({ a: points[i - 1], b: points[i], type: 'wall', ...more }); };
  const arch = Array.from({ length: 21 }, (_, i) => { const u = Math.PI * (1 - i / 20); return [90 + 86 * Math.cos(u), 60 - 56 * Math.sin(u)]; });
  wall([[4, H + 20], [4, 60]]); wall(arch); wall([[176, 60], [176, H + 20]]);
  wall([[LANE.left, LANE.top], [LANE.left, H + 20]]);
  wall([[LANE.left, LANE.top], [176, 74]], { gate: true }); // shuts behind the ball
  const GUIDE = [[17, 198], [17, 226], [50, 245]], SLING = [[31, 196], [31, 220], [48, 232]];
  for (const side of [p => p, mirror]) {
    wall(GUIDE.map(side)); wall(SLING.map(side));
    wall([SLING[0], SLING[2]].map(side), { type: 'sling', side: side === mirror ? 1 : 0 });
  }
  const RAMP = { left: 109, right: 147, y: 134 };
  wall([[104, 146], [118, 108], [118, 98], [140, 98], [140, 108], [151, 146]], { back: 0.05 }); // no bounce, so a shot that is a little off slides in
  const TARGETS = [104, 120, 136].map((y, i) => ({ a: [8, y], b: [8, y + 13], type: 'target', n: i }));
  walls.push(...TARGETS);
  const BUMPERS = [{ x: 56, y: 72 }, { x: 97, y: 68 }, { x: 76, y: 108 }].map((b, n) => ({ ...b, r: 10, n }));
  const FLIPPERS = [{ x: 51.5, y: 246, way: 1 }, { x: MIDDLE * 2 - 51.5, y: 246, way: -1 }];
  const LONG = 28, THICK = 2.5, REST = 0.44, UP = -0.55, SWING = [17, 11], DRAG = 2; // flippers: size, angles and how fast they go up and down

  // The ramp goes up from its mouth, over the top and down to the left lane.
  const curve = [[129, 132], [129, 96], [127, 66], [118, 42], [101, 28], [80, 24], [54, 28], [34, 42], [22, 66], [18, 96], [20, 130], [24, 160], [24, 194]];
  const RAIL = []; // a point for every pixel of the way
  for (let i = 1; i < curve.length; i++) {
    const p = [curve[i - 2] || curve[i - 1], curve[i - 1], curve[i], curve[i + 1] || curve[i]];
    for (let k = 0; k < 200; k++) { // Catmull-Rom
      const t = k / 200, q = [0, 1].map(j => 0.5 * (2 * p[1][j] + (p[2][j] - p[0][j]) * t + (2 * p[0][j] - 5 * p[1][j] + 4 * p[2][j] - p[3][j]) * t * t + (3 * p[1][j] - p[0][j] - 3 * p[2][j] + p[3][j]) * t ** 3)), last = RAIL.at(-1);
      if (!last || Math.hypot(q[0] - last[0], q[1] - last[1]) >= 1) RAIL.push(q);
    }
  }
  const TOP = RAIL.findIndex(p => p[0] < 86); // here it counts, and the ball cannot roll back

  PT.createPinball = function (seed = 1) {
    const dice = PT.random(seed), random = () => dice() / 2 ** 32, listeners = [];
    const g = { phase: 'ready', ball: 0, score: 0, x: LANE.x, y: LANE.y, vx: 0, vy: 0, flips: [REST, REST], down: [false, false], plunger: 0, pulled: false,
      gate: false, targets: [false, false, false], row: 0, ramps: 0, hops: 0, save: 0, shaken: 0, tilt: false, rail: null, hop: null, ticks: 0 };
    const emit = (type, data) => listeners.forEach(fn => fn({ type, ...data }, g));
    let quiet = 0, slow = 0, rest = 0, first = false; // ticks: until a wall sounds again, that the ball lies still, and until the next ball. first: this ball may still come back
    const score = n => { g.score += n; };

    function toLane() {
      Object.assign(g, { phase: 'lane', ...{ x: LANE.x, y: LANE.y, vx: 0, vy: 0 }, plunger: 0, pulled: false, gate: false, rail: null });
      emit('lane');
    }
    function nextBall() {
      Object.assign(g, { tilt: false, shaken: 0, row: 0, save: 0, targets: [false, false, false] });
      if (g.ball === BALLS) { g.phase = 'over'; return emit('over'); }
      g.ball++;
      first = true;
      toLane();
    }
    function drain() {
      if (!g.tilt && g.save > 0) { g.row = 0; toLane(); return emit('saved'); }
      g.phase = 'gone';
      rest = HZ * 1.6;
      emit('drain');
    }
    // Takes the ball off a surface with this normal. Returns how hard it came in.
    function bounce(nx, ny, back, sx = 0, sy = 0) {
      const into = -((g.vx - sx) * nx + (g.vy - sy) * ny);
      if (into <= 0) return 0;
      const out = into < 18 ? 0 : back;
      g.vx += nx * into * (1 + out); g.vy += ny * into * (1 + out);
      return into;
    }
    // Where the ball touches a line of this thickness, or nothing.
    function touch(a, b, thick) {
      const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((g.x - a[0]) * dx + (g.y - a[1]) * dy) / (dx * dx + dy * dy)));
      const px = a[0] + dx * t, py = a[1] + dy * t, x = g.x - px, y = g.y - py, d = Math.hypot(x, y);
      if (d >= R + thick || d === 0) return null;
      g.x = px + x / d * (R + thick); g.y = py + y / d * (R + thick);
      return { nx: x / d, ny: y / d, px, py };
    }
    const kick = (c, speed) => { const now = g.vx * c.nx + g.vy * c.ny; if (now < speed) { g.vx += c.nx * (speed - now); g.vy += c.ny * (speed - now); } };
    function hitWall(w) {
      if (w.gate && !g.gate || w.type === 'target' && g.targets[w.n]) return;
      const c = touch(w.a, w.b, 1);
      if (!c) return;
      const hard = bounce(c.nx, c.ny, w.back ?? 0.5);
      if (w.type === 'sling' && hard > 25 && !g.tilt) { kick(c, 230); score(POINTS.sling); return emit('sling', { side: w.side }); }
      if (w.type === 'target' && hard > 20 && !g.tilt) {
        g.targets[w.n] = true;
        score(POINTS.target);
        emit('target', { n: w.n });
        if (g.targets.every(Boolean)) { score(POINTS.bank); g.targets.fill(false); g.save = Math.max(g.save, SAVE_MORE); emit('bank'); }
        return;
      }
      if (hard > 70 && quiet <= 0) { quiet = 10; emit('wall', { hard: Math.min(1, hard / 420) }); }
    }
    function hitBumper(b) {
      const x = g.x - b.x, y = g.y - b.y, d = Math.hypot(x, y) || 1;
      if (d >= R + b.r) return;
      const c = { nx: x / d, ny: y / d };
      g.x = b.x + c.nx * (R + b.r); g.y = b.y + c.ny * (R + b.r);
      if (!bounce(c.nx, c.ny, 0.6) || g.tilt) return;
      kick(c, 225 + random() * 50);
      score(POINTS.bumper);
      if (g.row) { g.row = 0; emit('lost'); }
      emit('bumper', { n: b.n });
    }
    const tip = (f, a) => [f.x + Math.cos(a) * LONG * f.way, f.y + Math.sin(a) * LONG];
    function swing(i, dt) {
      const f = FLIPPERS[i], up = g.down[i] && !g.tilt, was = g.flips[i], to = up ? Math.max(UP, was - SWING[0] * dt) : Math.min(REST, was + SWING[1] * dt);
      g.flips[i] = to;
      if (g.phase !== 'play' || g.rail) return;
      const c = touch([f.x, f.y], tip(f, to), THICK);
      if (!c) return;
      g.vx *= 1 - DRAG * dt; g.vy *= 1 - DRAG * dt;
      const turn = (to - was) / dt * f.way; // the speed of the flipper where they touch
      const hard = bounce(c.nx, c.ny, to === was ? 0.3 : 0.15, -(c.py - f.y) * turn, (c.px - f.x) * turn);
      if (hard > 70 && quiet <= 0) { quiet = 10; emit('flick', { side: i, hard: Math.min(1, hard / 420) }); }
    }
    function onRail(dt) {
      const r = g.rail;
      if (r.at < TOP) r.v -= PULL * 0.5 * dt; else r.v = Math.min(210, Math.max(110, r.v + 90 * dt));
      r.at += r.v * dt;
      if (r.at <= 0) { [g.x, g.y] = RAIL[0]; g.y += 1; g.vx = 0; g.vy = Math.max(20, -r.v); g.rail = null; return emit('back'); } // too slow: it rolls out again
      if (r.at >= RAIL.length - 1) { [g.x, g.y] = RAIL.at(-1); g.vx = 0; g.vy = 20; g.rail = null; return; }
      const before = g.y;
      [g.x, g.y] = RAIL[r.at | 0];
      if (r.at < TOP || r.done || before === undefined) return;
      r.done = true;
      if (g.tilt) return;
      g.row++; g.ramps++;
      score(POINTS.ramp * g.row);
      emit('ramp', { row: g.row });
      if (g.row < IN_ROW) return;
      g.row = 0;
      g.phase = 'hop';
      g.hop = PT.createHop(random, type => {
        if (type === 'over') score(POINTS.over);
        if (type === 'home') { score(POINTS.home); g.hops++; }
        if (type === 'home' || type === 'crash') rest = HZ * 2;
        emit('hop', { what: type });
      });
      g.down.fill(false);
      emit('hopping');
    }
    function step(dt) {
      swing(0, dt); swing(1, dt);
      if (g.phase !== 'play') return;
      if (g.rail) return onRail(dt);
      const y = g.y;
      g.vy += PULL * dt;
      const v = Math.hypot(g.vx, g.vy);
      if (v > FAST) { g.vx *= FAST / v; g.vy *= FAST / v; }
      g.x += g.vx * dt; g.y += g.vy * dt;
      if (g.y <= RAMP.y && y > RAMP.y && g.x > RAMP.left && g.x < RAMP.right) { g.rail = { at: 1, v: -g.vy, done: false }; return emit('up'); }
      for (const w of walls) hitWall(w);
      for (const b of BUMPERS) hitBumper(b);
      if (!g.gate && g.x < LANE.left - R) { g.gate = true; if (first) { first = false; g.save = SAVE; } }
      if (!g.gate && g.y >= LANE.y) return toLane(); // the shot was too soft
      if (g.y > H + 8) drain();
    }

    const commands = {
      start() { if (g.phase !== 'ready' && g.phase !== 'over') return; Object.assign(g, { ball: 0, score: 0, ramps: 0, hops: 0 }); emit('start'); nextBall(); },
      left(on) { flip(0, on); }, right(on) { flip(1, on); },
      plunger(on) {
        if (g.phase !== 'lane' || !!on === g.pulled) return;
        g.pulled = !!on;
        if (on) return emit('pull');
        g.vy = -(330 + 260 * g.plunger + random() * 25); // never twice the same
        g.vx = 0;
        g.phase = 'play';
        slow = 0;
        emit('launch', { hard: g.plunger });
      },
      shake(way) {
        if (g.phase !== 'play' || g.tilt || ![-1, 0, 1].includes(way)) return;
        g.shaken++;
        if (g.shaken > TILT) { g.tilt = true; g.row = 0; g.save = 0; return emit('tilt'); }
        if (!g.rail) { g.vx += way * SHOVE; g.vy -= way ? SHOVE * 0.4 : SHOVE; }
        emit('shake', { way, warn: g.shaken > WARN });
      },
    };
    function flip(i, on) {
      on = !!on;
      if (g.phase === 'hop') { g.hop.press(on); g.down[i] = on; return; }
      if (g.down[i] === on) return;
      g.down[i] = on;
      if (on && !g.tilt && (g.phase === 'play' || g.phase === 'lane')) emit('flip', { side: i });
    }
    return {
      state: g,
      on: fn => listeners.push(fn),
      send(name, a) { if (Object.hasOwn(commands, name)) commands[name](a); },
      tick() {
        g.ticks++;
        if (quiet > 0) quiet--;
        if (g.phase === 'lane' && g.pulled) g.plunger = Math.min(1, g.plunger + 1 / HZ);
        for (let i = 0; i < PARTS; i++) step(1 / HZ / PARTS);
        if (g.phase === 'hop') { g.hop.tick(); if (g.hop.state.phase !== 'run' && --rest <= 0) { g.phase = 'play'; g.hop = null; emit('goon'); } return; }
        if (g.phase === 'gone' && --rest <= 0) return nextBall();
        if (g.phase !== 'play') return;
        g.shaken = Math.max(0, g.shaken - CALM);
        if (g.save > 0) g.save--;
        // A ball that found a place to lie still gets a push. Not while a flipper holds it.
        slow = !g.rail && Math.hypot(g.vx, g.vy) < 12 && !(g.down[0] || g.down[1]) ? slow + 1 : 0;
        if (slow > HZ * 1.5) { slow = 0; g.vx = (random() - 0.5) * 160; g.vy = -140; emit('nudge'); }
      },
      // A simple player: flips when the ball is on the outer part of a flipper. For the test and the cabinet in the playground.
      think() {
        if (g.phase === 'hop') { const on = g.hop.think(); if (on !== g.down[0]) flip(0, on); return; }
        if (g.phase === 'lane') return commands.plunger(!g.pulled || g.plunger < 0.8);
        FLIPPERS.forEach((f, i) => { const along = (g.x - f.x) * f.way; flip(i, g.phase === 'play' && !g.rail && g.y > 236 && g.y < 268 && along > (i ? 12 : 19) && along < 32); });
      },
    };
  };
  PT.PINBALL = { W, H, R, HZ, BALLS, IN_ROW, TILT, POINTS, LANE, RAMP, RAIL, TOP, walls, TARGETS, BUMPERS, FLIPPERS, LONG, THICK, REST, GUIDE, SLING, arch };
})(globalThis);
