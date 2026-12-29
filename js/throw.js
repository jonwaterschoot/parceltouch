/* Level 2 and 3 of the bug hunt: the owl stands between stacks of boxes and throws a rubber duck at the bug.
   A throw is two whole numbers from 0 to 127, the same as a fader sends: aim (left to right) and force.
   A duck that hits the bug pops it and takes its place. One that hits a feature sticks for a moment and bounces off,
   maybe into the next creature. Any other duck bounces a little, rolls, and can tip over an edge.

   A round is a pull request (PR) with three commits, as in js/bugs.js, for the same files: BUGS says how many finish a commit.
   First one creature on each side, then four that look the same, except for one small detail on the bug, then four behind higher stacks.
   A miss is free. A hit feature adds a bug to the commit and takes a point off. Many bugs hit with the first duck give more points.
   Level 3 is the same in the wind. Later releases have higher stacks, more wind and a shorter guide line, up to a limit.

   Commands: throw(aim, force, real), settle, beat, next, hire, pause. real: it came from a real Simple Touch.
   After a bug is hit the view stays until settle, so that the page can show the duck first. beat is only for a hired developer.
   No browser calls and no clock. All places and speeds are whole numbers (1/256 of a pixel), so a round is its seed plus
   the list g.throws of [aim, force], and PT.replayThrow() can check it anywhere.
   A change to the numbers here, to creature() in js/bugs.js or to show() breaks that check for rounds that were kept. */
(function (root) {
  const PT = root.PT = root.PT || {}, U = 256;
  const W = 180, H = 160, FLOOR = 152, X = 90, Y = 124, COLS = [20, 52, 128, 160], HALF = 13, BOX = 13; // COLS: the middle of each stack
  const BUGS = [3, 4, 5], COMMITS = BUGS.length, EXTRA = 4; // bugs per commit, and how many hit features can add to it
  const GRAVITY = 22, WIND = [4, 7, 10]; // the pull down, and the least pull sideways in each commit
  const GUIDE = [26, 18, 12], WAYS = 4, TRIES = 300; // ticks of the guide line, and how many of the tried throws must hit the bug alone
  const DUCK = 3, TALL = 18, WIDE = 8; // half a duck, and the size of a creature: high, and to each side
  const OWL = { x: X, half: 8, top: Y + 2 }, STICK = 9; // the owl's head, and how many ticks a duck sticks to a feature
  const LEVELS = 3, OPENS = 5, HARD = 2, LOOK = 3; // PRs before each next level, the hardest it gets, and beats a developer aims
  // Sine and cosine of the aim, up to 75 degrees to each side.
  const DIR = Array.from({ length: 128 }, (_, a) => { const r = (a - 63.5) / 63.5 * 75 * Math.PI / 180; return [Math.round(Math.sin(r) * U), Math.round(Math.cos(r) * U)]; });
  const part = (v, percent) => Math.trunc(v * percent / 100);
  const whole = n => Number.isInteger(n) && n >= 0 && n < 128;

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

  // Points for a PR: more when many bugs were hit with the first duck. broken: features that were hit. At least 1.
  const TIMES = [[9, 2], [6, 1.5], [0, 1]];
  PT.throwTimes = firsts => TIMES.find(t => firsts >= t[0])[1];
  PT.throwPoints = (firsts, real, broken = 0) => Math.max(1, 4 * PT.throwTimes(firsts) + (real ? 1 : 0) - broken);
  // How many levels are open after this many PRs, of any level.
  PT.levelsOpen = merged => Math.min(LEVELS, 1 + Math.floor(merged / OPENS));

  // seed: a whole number, not 0. merged: how many PRs came before, which picks the file and the release. windy: level 3.
  // trial: a round for the playground. It fills no PR, gives no points and never ends with merged.
  PT.createThrow = function (seed, merged = 0, windy = false, trial = false) {
    const listeners = [];
    // out: the creatures in view, each with its place and the boxes under it. due: the bug is gone, and the next view waits for settle.
    // tries: ducks thrown in this view. firsts: bugs hit with the first duck. guide: ticks of the guide line.
    const g = { merged: 0, points: 0, seed: 0, windy, file: 0, release: 0, hard: 0, phase: 'issue', paused: false, commit: 0, caught: 0, need: [], broken: 0, out: [], types: [], tell: '', wind: 0, guide: 0, throws: [], real: 0, tries: 0, firsts: 0, due: false, hired: false };
    let random, best = null, looked = 0; // best: a throw that hits the bug alone
    const emit = (type, data) => listeners.forEach(fn => fn({ type, ...data }, g));

    function begin(seed, merged) {
      random = PT.random(seed);
      const release = Math.floor(merged / PT.FILES.length);
      Object.assign(g, { merged, seed, file: merged % PT.FILES.length, release, hard: Math.max(0, Math.min(HARD, release - (windy ? 2 : 1))), phase: 'issue', paused: false, commit: 0, caught: 0, need: [...BUGS], broken: 0, out: [], types: [], tell: '', wind: 0, throws: [], real: 0, tries: 0, firsts: 0, due: false, hired: false });
      g.guide = GUIDE[0];
    }
    // Whether enough throws hit the bug and no feature first. Keeps one for a developer.
    // It tries few of them: the leaderboard server has 10 ms for a check.
    function fair() {
      const good = [];
      for (let i = 0; i < TRIES && good.length < WAYS; i++) {
        const k = i * 419 % 1024, a = (k & 31) * 4, f = (k >> 5) * 4; // spread over all throws, so that it can stop early
        if (fly(g, a, f, true)) good.push([a, f]);
      }
      best = good[good.length - 1];
      return good.length === WAYS;
    }
    // Brings out one bug and its features.
    function show() {
      const n = g.commit, file = PT.FILES[g.file], typed = file.typed && n !== 1;
      g.guide = GUIDE[n] - 2 * g.hard;
      do {
        const bug = random() % 4, crowd = n === 1 && PT.alike(random);
        g.tell = crowd ? crowd.tell : '';
        g.types = crowd ? [] : COLS.map(() => random() % 4);
        g.wind = windy ? (random() % 2 ? 1 : -1) * (WIND[n] + g.hard + random() % 3) : 0;
        g.out = COLS.map((_, place) => {
          const inner = place === 1 || place === 2, isBug = place === bug;
          let stack = n === 2 ? (inner ? 3 + random() % 3 : random() % 6) : n ? (inner ? 2 + random() % 3 : random() % 5) : random() % 3;
          if (n) stack += random() % (1 + g.hard);
          if (typed) stack = Math.max(2, stack); // room for the head on the boxes
          const c = crowd ? { ...crowd.same, ...(isBug ? { [crowd.tell]: !crowd.same[crowd.tell] } : {}) } : PT.creature(random, file, g.types[place], isBug);
          return { ...c, place, stack, bug: isBug };
        });
        if (n === 0) g.out = g.out.filter(c => c.bug || c.place === 3 - bug); // one on each side
      } while (!fair());
      g.tries = looked = 0;
      emit('show');
    }
    function toss(aim, force, real) {
      if (g.due) commands.settle();
      if (g.phase !== 'hunt') return;
      const { path, events, clear } = fly(g, aim, force), hurt = events.filter(e => e.type === 'feature').length, bug = events.some(e => e.type === 'bug');
      g.throws.push([aim, force]);
      g.tries++;
      if (real) g.real++;
      g.broken += hurt;
      g.need[g.commit] = Math.min(BUGS[g.commit] + EXTRA, g.need[g.commit] + hurt);
      if (bug) { g.caught++; g.due = true; if (g.tries === 1 && !hurt) g.firsts++; }
      emit('throw', { aim, force, path, events, clear, bug, hurt });
    }
    const commands = {
      throw(aim, force, real) { if (g.phase === 'hunt' && !g.paused && !g.hired && whole(aim) && whole(force)) toss(aim, force, real); },
      // The duck has settled where the bug was: on to the next view, commit or the end.
      settle() {
        if (!g.due) return;
        g.due = false;
        if (g.caught < g.need[g.commit]) return show();
        if (g.commit === COMMITS - 1) { g.phase = 'ready'; return emit('ready'); }
        g.commit++;
        g.caught = 0;
        show();
        emit('commit');
      },
      beat() { if (g.hired && g.phase === 'hunt' && !g.paused && !g.due && ++looked >= LOOK) toss(...best); },
      // Start the round with a developer. Whoever calls this has seen to the pay.
      hire() { if (g.phase === 'issue' && !trial) { g.hired = true; commands.next(); } },
      // Start the round, submit the PR, or open the next issue.
      next() {
        if (g.paused) return commands.pause();
        if (g.phase === 'issue') { g.phase = 'hunt'; show(); return emit('start'); }
        if (g.phase === 'ready' && trial) { begin(random(), g.release * PT.FILES.length + random() % PT.FILES.length); return emit('issue'); }
        if (g.phase === 'ready') {
          if (g.hired) { g.phase = 'merged'; g.merged++; return emit('donated'); }
          const { real, points } = result();
          g.phase = 'merged';
          g.points += points;
          emit('merged', { points, real, pr: { level: windy ? 3 : 2, seed: g.seed, merged: g.merged++, throws: g.throws, real } });
        } else if (g.phase === 'merged') { begin(random(), g.merged); emit('issue'); }
      },
      pause() { if (g.phase === 'hunt') { g.paused = !g.paused; emit('pause'); } },
    };
    // real: most ducks were thrown from a real board.
    function result() { const real = g.real * 2 > g.throws.length; return { real, points: PT.throwPoints(g.firsts, real, g.broken) }; }
    begin(seed, merged);
    return { state: g, onPads: () => false, result, best: () => best, fly: (aim, force) => fly(g, aim, force), on: fn => listeners.push(fn), send(command, ...a) { commands[command]?.(...a); } };
  };

  // Whether these throws fill a PR: false, or { broken, firsts } for PT.throwPoints(). merged: how many PRs came before it. level: 2 or 3.
  PT.replayThrow = function (seed, merged, throws, level) {
    if (PT.levelsOpen(merged) < level) return false;
    const h = PT.createThrow(seed, merged, level === 3), g = h.state;
    h.send('next');
    for (const [aim, force] of throws) {
      const before = g.throws.length;
      h.send('throw', aim, force);
      if (g.throws.length === before) return false; // not a throw, or one too many
    }
    h.send('settle');
    return g.phase === 'ready' && { broken: g.broken, firsts: g.firsts };
  };
  PT.THROW = { W, H, FLOOR, X, Y, COLS, HALF, BOX, BUGS };
})(globalThis);
