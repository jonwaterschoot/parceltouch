/* The two minigames on the LED panel of the pinball table, one after the other. The owl runs with a parcel, hops over what stands in the way and crouches
   under what hangs there. And a van, seen from above, drives through a street with three lanes.
   Both have the same commands for js/pinball.js: press(0 for left or 1 for right, down), tick() and think().
   No browser calls. js/pinball.js runs it, js/dots.js draws it. Sizes are lights of the panel, 128 by 32. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const HZ = 120; // ticks per second, as the table
  const HOP = { W: 128, H: 32, GROUND: 29, X: 14, WIDE: 9, TALL: 13, LOW: 7, COUNT: 16, HZ }; // LOW: how tall it is when it crouches
  const JUMP = 118, PULL = 340, CUT = 45, DROP = 3; // lights per second. A short press cuts the hop short, and crouching in the air falls DROP times as fast
  const FIRST = 70, LAST = 142, MORE = 9; // speed at the start and at the end, and what a delivered parcel adds to the next runs
  // What is in the way: name, width, height, and how far above the ground it hangs. What hangs from the ceiling cannot be hopped over.
  const LOWS = [['cone', 7, 8, 0], ['parcel', 8, 8, 0], ['duck', 9, 7, 0], ['stack', 8, 13, 0], ['two', 17, 8, 0]];
  const HIGHS = [['lamp', 9, 21, 9], ['hook', 10, 21, 9], ['bird', 11, 7, 9]];
  const EASY = 3, SAME = 2; // the first ones are low and simple, the next hangs, and never more than two of a sort in a row

  // random: gives 0 to 1. on(type): 'hop', 'crouch', 'over', 'crash' or 'home'.
  PT.createHop = function (random, on = () => {}, delivered = 0) {
    const pace = n => FIRST + (LAST - FIRST) * n / HOP.COUNT + MORE * Math.min(3, delivered); // after n things
    // The way is ready before the start: there is always room to land and to see the next one coming.
    const things = [], pick = list => list[Math.floor(random() * list.length)];
    let x = 150, last = false, row = 0;
    for (let i = 0; i < HOP.COUNT; i++) {
      let high = i === EASY - 1 || i >= EASY && random() < 0.5;
      if (i >= EASY && high === last && row >= SAME) high = !high;
      row = high === last ? row + 1 : 1;
      last = high;
      const [kind, w, h, up] = pick(high ? HIGHS : i < EASY ? LOWS.slice(0, 3) : LOWS), speed = pace(i);
      things.push({ kind, x, w, h, up });
      x += w + speed * (0.72 + random() * 0.5);
    }
    const g = { things, home: x + 20, at: 0, y: 0, vy: 0, low: false, over: 0, phase: 'run', wait: HZ * 1.6 }; // at: how far it ran. y: height above the ground. wait: ticks until the start
    let held = false;
    const run = {
      state: g,
      press(i, down) { run[i ? 'hop' : 'crouch'](down); },
      hop(down) {
        if (g.phase !== 'run') return;
        if (down && !held && g.y === 0 && g.wait <= 0) { g.vy = JUMP; on('hop'); }
        if (!down && held && g.vy > CUT) g.vy = CUT;
        held = down;
      },
      crouch(down) {
        if (g.phase !== 'run' || g.low === down) return;
        g.low = down;
        if (down) on('crouch');
      },
      tick() {
        if (g.phase !== 'run') return;
        if (g.wait > 0) { g.wait--; return; }
        g.at += pace(g.over) / HZ;
        if (g.y > 0 || g.vy > 0) { g.y += g.vy / HZ; g.vy -= PULL / HZ * (g.low ? DROP : 1); if (g.y <= 0) g.y = g.vy = 0; }
        // Two lights of mercy on every side.
        const top = g.y + (g.low ? HOP.LOW : HOP.TALL);
        for (const t of things) if (HOP.X + HOP.WIDE - 2 > t.x - g.at && HOP.X + 2 < t.x + t.w - g.at && g.y < t.up + t.h - 2 && top > t.up + 2) { g.phase = 'crash'; return on('crash'); }
        const over = things.filter(t => t.x + t.w - g.at < HOP.X).length;
        if (over > g.over) { g.over = over; on('over'); }
        if (g.at + HOP.X > g.home) { g.phase = 'home'; on('home'); }
      },
      // What a careful player holds, [crouch, hop], for the test and the cabinet in the playground.
      think() {
        const next = things.find(t => t.x + t.w - g.at > HOP.X), speed = pace(g.over);
        if (!next) return [false, false];
        const middle = next.x + next.w / 2 - g.at - HOP.X - HOP.WIDE / 2; // the top of the hop is above the middle
        if (next.up) return [next.x - g.at < HOP.X + HOP.WIDE + speed * 0.15, false];
        return [false, g.y > 0 || middle < speed * JUMP / PULL];
      },
    };
    return run;
  };

  const VAN = { X: 12, WIDE: 16, TALL: 8, LANES: 3, ROWS: 15, LANE: 10, HZ }; // LANE: from one lane to the next
  const SLIDE = 75, START = 62, END = 118, EXTRA = 8; // lights per second: to the side, and along the street at the start and at the end. EXTRA: for every parcel the van delivered
  // What is on the street: name, width, how fast it comes closer (1 stands still, less drives along, more comes the other way) and its lanes, from the top.
  const TRAFFIC = [['oncoming', 14, 1.45, [0]], ['car', 14, 0.6, [1, 2]], ['bike', 12, 0.7, [1, 2]], ['scooter', 11, 0.65, [1, 2]], ['parked', 14, 1, [2]], ['bin', 7, 1, [0, 2]], ['block', 5, 1, [0, 1, 2]], ['duck', 9, 1, [1, 2]]];

  // on(type): 'steer', 'over' for every row that is behind the van, 'crash' or 'home'.
  PT.createVan = function (random, on = () => {}, delivered = 0) {
    const pace = n => START + (END - START) * n / VAN.ROWS + EXTRA * Math.min(3, delivered);
    // Every thing has a place at, where the van meets it. So a row is a row when the van gets there, however fast its cars are.
    const left = (t, at) => VAN.X + (t.at - at) * t.close; // on the panel
    const long = t => (t.w + VAN.WIDE) / t.close; // how far the van drives next to it
    const clash = (a, b) => { // two in one lane would drive through each other in sight
      if (a.lane !== b.lane || a.close === b.close) return false;
      for (let at = Math.max(0, Math.min(a.at, b.at) - 200); at < Math.max(a.at, b.at) + 60; at += 4) { const x = left(a, at), y = left(b, at); if (x < HOP.W && y < HOP.W && x + a.w > 0 && y + b.w > 0 && x < y + b.w + 2 && y < x + a.w + 2) return true; }
      return false;
    };
    const things = [], rows = [], pick = list => list[Math.floor(random() * list.length)];
    let at = 150, lane = 1; // lane: where a player is who only steers when they must
    for (let n = 0; n < VAN.ROWS; n++) {
      // It always blocks the lane you are in, and never all of them.
      const free = pick([0, 1, 2].filter(l => l !== lane)), shut = [0, 1, 2].filter(l => l === lane || l !== free && n > 2 && random() < 0.7), row = { from: at - VAN.WIDE, to: at, shut, free: [0, 1, 2].filter(l => !shut.includes(l)) };
      for (const l of shut) {
        let t;
        for (let i = 0; i < 9; i++) { const [kind, w, close] = i < 8 ? pick(TRAFFIC.filter(k => k[3].includes(l))) : TRAFFIC[6]; t = { kind, w, close, lane: l, at }; if (!things.some(o => clash(o, t))) break; }
        things.push(t);
        row.from = Math.min(row.from, at - VAN.WIDE / t.close); row.to = Math.max(row.to, at + t.w / t.close);
      }
      rows.push(row);
      if (row.free.length === 1 || row.free.includes(free)) lane = row.free.length === 1 ? row.free[0] : free;
      at = row.to + VAN.WIDE / 0.6 + pace(n + 1) * (0.5 + random() * 0.32);
    }
    const g = { van: true, things, rows, home: at + 20, at: 0, lane: 1, y: VAN.LANE, over: 0, phase: 'run', wait: HZ * 1.9, left }; // y: lights from the top lane. It stays in its lane until you steer
    const held = [false, false];
    return {
      state: g,
      press(i, down) {
        if (g.phase !== 'run' || held[i] === down) return;
        held[i] = down;
        const to = Math.max(0, Math.min(VAN.LANES - 1, g.lane + (i ? 1 : -1)));
        if (!down || to === g.lane) return;
        g.lane = to;
        on('steer');
      },
      tick() {
        if (g.phase !== 'run') return;
        const aim = g.lane * VAN.LANE, step = SLIDE / HZ;
        g.y += Math.max(-step, Math.min(step, aim - g.y));
        if (g.wait > 0) { g.wait--; return; }
        g.at += pace(g.over) / HZ;
        // Two lights of mercy on every side.
        for (const t of things) { const x = left(t, g.at); if (Math.abs(t.lane * VAN.LANE - g.y) < VAN.TALL - 2 && x < VAN.X + VAN.WIDE - 2 && x + t.w > VAN.X + 2) { g.phase = 'crash'; return on('crash'); } }
        if (g.over < rows.length && g.at > rows[g.over].to) { g.over++; on('over'); }
        if (g.at > g.home) { g.phase = 'home'; on('home'); }
      },
      // A careful driver, [left, right]: looks at the next row only, and steers once the last one is behind the van.
      think() {
        const row = rows[g.over];
        if (!row || g.wait > 0 || held[0] || held[1] || row.free.includes(g.lane) || g.y !== g.lane * VAN.LANE) return [false, false];
        const to = row.free.reduce((a, b) => Math.abs(b - g.lane) < Math.abs(a - g.lane) ? b : a);
        return [to < g.lane, to > g.lane];
      },
    };
  };
  PT.HOP = HOP;
  PT.VAN = VAN;
})(globalThis);
