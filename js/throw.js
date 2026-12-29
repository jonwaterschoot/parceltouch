/* The duck throw of the bug hunt: the owl stands between stacks of boxes and throws a rubber duck at the bug.
   This file knows how a duck flies and what stands on the boxes. The rounds, bugs and points are in js/bugs.js.
   A throw is two whole numbers from 0 to 127, the same as a fader sends: aim (left to right) and force.
   A duck that hits the bug pops it and takes its place. One that hits a feature sticks for a moment and bounces off,
   maybe into the next creature. Any other duck bounces a little, rolls, and can tip over an edge.
   Later releases have higher stacks, more wind and a shorter guide line, up to a limit.

   No browser calls and no clock. All places and speeds are whole numbers (1/256 of a pixel), so PT.replayHunt() gets the same flight anywhere.
   A change to the numbers here, or to creature() in js/bugs.js, breaks that check for rounds that were kept. */
(function (root) {
  const PT = root.PT = root.PT || {}, U = 256;
  const W = 180, H = 160, FLOOR = 152, X = 90, Y = 124, COLS = [20, 52, 128, 160], HALF = 13, BOX = 13; // COLS: the middle of each stack
  const GRAVITY = 22, WIND = [4, 7, 10]; // the pull down, and the least pull sideways in each kind of view
  const GUIDE = [26, 18, 12], WAYS = 4, TRIES = 300; // ticks of the guide line, and how many of the tried throws must hit the bug alone
  const DUCK = 3, TALL = 18, WIDE = 8; // half a duck, and the size of a creature: high, and to each side
  const OWL = { x: X, half: 8, top: Y + 2 }, STICK = 9; // the owl's head, and how many ticks a duck sticks to a feature
  const HARD = 2; // the hardest it gets
  const VIEWS = [[0, 0, 2, 2], [0, 1, 2, 2]]; // the kinds of view in a commit, in the first release and later
  // Sine and cosine of the aim, up to 75 degrees to each side.
  const DIR = Array.from({ length: 128 }, (_, a) => { const r = (a - 63.5) / 63.5 * 75 * Math.PI / 180; return [Math.round(Math.sin(r) * U), Math.round(Math.cos(r) * U)]; });
  const part = (v, percent) => Math.trunc(v * percent / 100);

  // Where a duck goes, one place per tick, until it lies still. events: what it touches, with the tick.
  // clear: the tick of the first touch. With quick it only says whether the duck hits the bug and nothing before it, much faster.
  function fly(g, aim, force, quick = false) {
    const v = 500 + Math.round(force * 680 / 127), path = [], events = [], done = new Set(), D = DUCK * U;
    let x = X * U, y = Y * U, vx = Math.trunc(DIR[aim][0] * v / U), vy = -Math.trunc(DIR[aim][1] * v / U), rolling = false, clear = -1;
    const touch = (type, place = -1) => { if (clear < 0) clear = path.length; events.push({ t: path.length, type, place }); };
    // On top of something: bounce, or roll on with friction.
    function land(top) {
      y = top * U - D;
      if (vy > 260) { touch('bounce'); vy = -part(vy, 30); vx = part(vx, 55); } else { if (clear < 0) clear = path.length; vy = 0; vx = part(vx, 93); rolling = true; }
    }
    for (let n = 0; path.length < 900 && n < 900; n++) {
      vx += rolling ? 0 : g.wind; vy += GRAVITY; x += vx; y += vy;
      rolling = false;
      if (x < -4 * U || x > (W + 4) * U) { touch('out'); break; }
      let bug = false;
      for (const c of g.out) {
        const mid = COLS[c.place] * U, d = x - mid;
        if (d >= HALF * U + D || d <= -HALF * U - D) continue;
        const top = FLOOR - c.stack * BOX, away = d < 0 ? -1 : 1;
        if (!done.has(c.place) && y > (top - TALL) * U - D && y < top * U && Math.abs(d) < WIDE * U + D) {
          if (quick) return c.bug;
          done.add(c.place);
          y = Math.min(y, top * U - D);
          touch(c.bug ? 'bug' : 'feature', c.place);
          path.push([x / U, y / U]);
          if (c.bug) { bug = true; break; }
          for (let i = 0; i < STICK; i++) path.push([x / U, y / U]);
          vx = away * Math.max(130, Math.abs(part(vx, 35))); vy = -Math.min(330, 120 + Math.abs(part(vy, 25)));
          break;
        }
        if (!c.stack || y <= top * U - D) continue;
        // Its middle over the box: it lands on top. Otherwise it is at the side, or tips over the edge.
        if (Math.abs(d) <= HALF * U && y - vy <= top * U - D + 2 * U) land(top);
        else { x = mid + away * (HALF * U + D); if (vx * away < 0) { if (Math.abs(vx) > 100) touch('bounce'); vx = -part(vx, 30); } else vx = Math.max(Math.abs(vx), 20) * away; }
      }
      if (bug) break;
      if (vy > 0 && Math.abs(x - OWL.x * U) < OWL.half * U && y > OWL.top * U - D && y - vy <= OWL.top * U - D) land(OWL.top);
      if (y >= FLOOR * U - D) land(FLOOR);
      if (!quick) path.push([x / U, y / U]);
      if (rolling && Math.abs(vx) < 16) break;
    }
    if (quick) return false;
    return { path, events, clear: clear < 0 ? path.length : clear };
  }

  // Whether enough throws hit the bug and no feature first: one of them, for a developer, or null.
  // It tries few of them: the leaderboard server has 10 ms for a check.
  function fair(g) {
    for (let i = 0, good = 0; i < TRIES; i++) {
      const k = i * 419 % 1024, a = (k & 31) * 4, f = (k >> 5) * 4; // spread over all throws, so that it can stop early
      if (fly(g, a, f, true) && ++good === WAYS) return [a, f];
    }
    return null;
  }
  // One bug and its features on their boxes. step: how far the commit is, 0 to 3. There are three kinds of view:
  // one creature on each side, then four that look the same, except for one small detail on the bug, then four behind higher stacks.
  // Returns out, types and tell as in js/bugs.js, the wind, guide (ticks of the guide line) and best (a throw that hits the bug alone).
  PT.throwView = function (random, { file, step, release, windy }) {
    const n = VIEWS[release ? 1 : 0][Math.min(3, step)], hard = Math.max(0, Math.min(HARD, release - 1)), typed = file.typed && n !== 1;
    for (;;) {
      const bug = random() % 4, crowd = n === 1 && PT.alike(random), types = crowd ? [] : COLS.map(() => random() % 4);
      const wind = windy ? (random() % 2 ? 1 : -1) * (WIND[n] + hard + random() % 3) : 0;
      let out = COLS.map((_, place) => {
        const inner = place === 1 || place === 2, isBug = place === bug;
        let stack = n === 2 ? (inner ? 3 + random() % 3 : random() % 6) : n ? (inner ? 2 + random() % 3 : random() % 5) : random() % 3;
        if (n) stack += random() % (1 + hard);
        if (typed) stack = Math.max(2, stack); // room for the head on the boxes
        const c = crowd ? { ...crowd.same, ...(isBug ? { [crowd.tell]: !crowd.same[crowd.tell] } : {}) } : PT.creature(random, file, types[place], isBug);
        return { ...c, place, stack, bug: isBug };
      });
      if (n === 0) out = out.filter(c => c.bug || c.place === 3 - bug); // one on each side
      const best = fair({ out, wind });
      if (best) return { out, types, tell: crowd ? crowd.tell : '', wind, guide: GUIDE[n] - 2 * hard, best };
    }
  };
  PT.fly = fly;
  PT.THROW = { W, H, FLOOR, X, Y, COLS, HALF, BOX };
})(globalThis);
