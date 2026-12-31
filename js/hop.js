/* The minigame on the LED panel of the pinball table: the owl runs with a parcel, hops over what stands in the way and crouches under what hangs there.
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
    return {
      state: g,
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
  };
  PT.HOP = HOP;
})(globalThis);
