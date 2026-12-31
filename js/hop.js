/* The minigame on the LED panel of the pinball table: the owl runs with a parcel and hops over what lies in the way.
   No browser calls. js/pinball.js runs it, js/dots.js draws it. Sizes are lights of the panel, 128 by 32. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const HZ = 120; // ticks per second, as the table
  const HOP = { W: 128, H: 32, GROUND: 29, X: 14, WIDE: 9, TALL: 13, COUNT: 12, HZ };
  const JUMP = 118, PULL = 340, CUT = 45; // lights per second. A short press cuts the hop short
  const FIRST = 62, LAST = 104; // speed at the start and at the end
  // What lies in the way: name, width, height.
  const THINGS = [['cone', 7, 8], ['parcel', 8, 8], ['duck', 9, 7], ['stack', 8, 13], ['two', 17, 8]];

  // random: gives 0 to 1. on(type): 'hop', 'over', 'crash' or 'home'.
  PT.createHop = function (random, on = () => {}) {
    // The way is ready before the start: there is always room to land and to see the next one coming.
    const things = [];
    let x = 150;
    for (let i = 0; i < HOP.COUNT; i++) {
      const [kind, w, h] = THINGS[Math.floor(random() * (i < 3 ? 3 : THINGS.length))], speed = FIRST + (LAST - FIRST) * i / HOP.COUNT;
      things.push({ kind, x, w, h });
      x += w + speed * (1.05 + random() * 0.75);
    }
    const g = { things, home: x + 20, at: 0, y: 0, vy: 0, over: 0, phase: 'run', wait: HZ * 1.3 }; // at: how far it ran. y: height above the ground. wait: ticks until the start
    let held = false;
    return {
      state: g,
      press(down) {
        if (g.phase !== 'run') return;
        if (down && !held && g.y === 0 && g.wait <= 0) { g.vy = JUMP; on('hop'); }
        if (!down && held && g.vy > CUT) g.vy = CUT;
        held = down;
      },
      tick() {
        if (g.phase !== 'run') return;
        if (g.wait > 0) { g.wait--; return; }
        g.at += (FIRST + (LAST - FIRST) * g.over / HOP.COUNT) / HZ;
        if (g.y > 0 || g.vy > 0) { g.y += g.vy / HZ; g.vy -= PULL / HZ; if (g.y <= 0) g.y = g.vy = 0; }
        // Two lights of mercy on every side.
        for (const t of things) if (HOP.X + HOP.WIDE - 2 > t.x - g.at && HOP.X + 2 < t.x + t.w - g.at && g.y < t.h - 2) { g.phase = 'crash'; return on('crash'); }
        const over = things.filter(t => t.x + t.w - g.at < HOP.X).length;
        if (over > g.over) { g.over = over; on('over'); }
        if (g.at + HOP.X > g.home) { g.phase = 'home'; on('home'); }
      },
      // When a careful player would press, for the test and the cabinet in the playground.
      think() {
        const next = things.find(t => t.x + t.w - g.at > HOP.X), speed = FIRST + (LAST - FIRST) * g.over / HOP.COUNT;
        if (!next) return false;
        const middle = next.x + next.w / 2 - g.at - HOP.X - HOP.WIDE / 2; // the top of the hop is above the middle
        return g.y > 0 || middle < speed * JUMP / PULL;
      },
    };
  };
  PT.HOP = HOP;
})(globalThis);
