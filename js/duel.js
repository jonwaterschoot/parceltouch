/* The warehouse duel: two employees of the depot take turns throwing a rubber duck at each other, over racks and pallets of parcels.
   This file knows how a duck flies, what it knocks over, the delay that causes, and the bot. js/warehouse.js draws it, js/play-duel.js is the page.
   Under the roof, lamps swing when they are hit, and a sky crane takes parcels away. It moves one step per send('pass'),
   which the page does while somebody aims, and one per tick of a flight. So it is in another place for every throw, but the same throw
   from the same moment always goes the same way.
   A throw is two whole numbers from 0 to 127, the same as a fader sends: aim (from a bit down to straight up, towards the other) and force.

   No browser calls and no clock. All places and speeds are whole numbers (1/256 of a pixel), as in js/throw.js. */
(function (root) {
  const PT = root.PT = root.PT || {}, U = 256;
  const W = 360, H = 180, FLOOR = 168, CELL = 12, ROW = 11, COLS = W / CELL; // a parcel is CELL wide and ROW high
  const GRAVITY = 22, SLOW = 420, FAST = 1560, DUCK = 3; // the pull down, the speed at force 0 and 127, half a duck
  const HALF = 6, TALL = 22; // an employee: to each side, and high
  const SOFT = 520, HARD = 330; // slower than SOFT a duck only rolls past somebody, and past the thrower at twice that. Faster than HARD it knocks a parcel over
  const WEAK = 0.55, LONG = 200; // the share of a full rack at which it falls, and the ticks a duck goes on after its first touch
  const WINS = 3, LIMIT = 21 * 24; // hits to win, and the hours of delay at which the owl sends you home
  const PARCEL = 3, RACK = 12; // hours of delay for a parcel, and for a rack that falls over
  const LOW = -15, HIGH = 90; // degrees
  const DIR = Array.from({ length: 128 }, (_, a) => { const r = (LOW + a * (HIGH - LOW) / 127) * Math.PI / 180; return [Math.round(Math.cos(r) * U), Math.round(Math.sin(r) * U)]; });
  const part = (v, percent) => Math.trunc(v * percent / 100);
  const WAY = [1, -1]; // which way the two throw. Where they stand is g.at, in pixels
  const ROOF = 10, STUCK = 45; // the lowest beam, and in how many of 100 times a duck gets stuck there
  const LAMPS = [72, 180, 288], LAMP = { cord: 18, half: 8, high: 4 }, FAR = 15000, TURN = 65536; // the cord from the roof to its middle, and how far it swings to a side: 82 degrees, with 65536 for a whole turn
  const SIN = Array.from({ length: 1024 }, (_, i) => Math.round(Math.sin(i / 512 * Math.PI) * U)), sin = a => SIN[a >> 6 & 1023], cos = a => sin(a + TURN / 4);
  const RIDE = 110, LIFT = 200, CLAW = 34, OUT = 20, EVERY = 200; // the sky crane: its speeds, how low the claw hangs, how far it goes out of sight, and pixels between two claws

  // Stacks stand next to each other from left to right. rows: from the floor up, each with a kind (1 to 4) per column, or 0.
  // Pallets have no gaps: what is above a gap drops. A rack keeps its shelves, so a duck can fly through.
  const height = s => { let n = s.rows.length; while (n && !s.rows[n - 1].some(Boolean)) n--; return n; };
  const count = s => s.rows.flat().filter(Boolean).length;
  const copy = stacks => stacks.map(s => ({ ...s, rows: s.rows.map(r => [...r]) }));
  function lookup(stacks) {
    const at = new Array(COLS).fill(null);
    for (const s of stacks) for (let i = 0; i < s.w; i++) at[s.x + i] = s;
    return (c, r) => { const s = at[c]; return !!(s && s.rows[r] && s.rows[r][c - s.x]); };
  }
  // The height at which an employee stands, in pixels from the top.
  function feet(stacks, x) {
    const c = x / CELL | 0, s = stacks.find(s => c >= s.x && c < s.x + s.w);
    if (!s) return FLOOR;
    let n = s.rows.length;
    while (n && !s.rows[n - 1][c - s.x]) n--;
    return FLOOR - n * ROW;
  }

  function build(random) {
    const kind = () => 1 + random() % 4, fill = (x, w, h, type, open = 0) => {
      const s = { x, w, type, rows: Array.from({ length: h }, () => Array.from({ length: w }, () => open && random() % 100 < open ? 0 : kind())) };
      if (type === 'rack' && !s.rows[h - 1].some(Boolean)) s.rows[h - 1][0] = kind();
      return { ...s, full: count(s) };
    };
    // Both stand somewhere else in every round, so what hit before does not hit again.
    const first = random() % 5, last = 27 - random() % 5, from = first + 4, to = last - 1, middle = (from + to) / 2;
    const stacks = [fill(first, 3, 2 + random() % 6, 'pallet')];
    for (let x = from; x < to;) {
      const left = to - x, w = left <= 4 ? left : Math.min(2 + random() % 3, left - 3), near = Math.abs(x + w / 2 - middle) < 5;
      const rack = w > 1 && random() % 5 < 3, tall = (rack ? 5 : 3) + random() % 4 + (near ? random() % 3 : 0);
      stacks.push(fill(x, w, tall, rack ? 'rack' : 'pallet', rack ? 14 : 0));
      x += w + 1;
    }
    stacks.push(fill(last, 3, 2 + random() % 6, 'pallet'));
    return { stacks, at: [(first + 1.5) * CELL, (last + 1.5) * CELL] };
  }

  // What moves under the roof: w has stacks, cranes, lamps, dice and picked.
  const roll = w => { w.dice = Math.imul(w.dice, 1103515245) + 12345 >>> 0; return w.dice >>> 16; };
  // The column where a claw goes down next: one in the middle, to the right of where it is.
  const choose = (w, c) => { const all = w.stacks.slice(1, -1).flatMap(s => Array.from({ length: s.w }, (_, i) => s.x + i)).filter(i => (i + 0.5) * CELL * U > c.x); c.to = all.length ? all[roll(w) % all.length] : -1; };
  const topOf = (stacks, col) => { const s = stacks.find(s => col >= s.x && col < s.x + s.w); let r = s ? s.rows.length - 1 : -1; while (r >= 0 && !s.rows[r][col - s.x]) r--; return [s, r]; };
  // One tick. Returns the parcel that a claw takes, as [column, row, kind], or null. The stacks are then a new list.
  function pass(w) {
    let took = null;
    for (const l of w.lamps) {
      l.v = part(l.v - Math.trunc(sin(l.a) / 4), 99.4); l.a += l.v; // a pendulum. a: its angle, above 0 to the right
      if (Math.abs(l.a) > FAR) { l.a = Math.sign(l.a) * FAR; l.v = -part(l.v, 30); }
    }
    for (const c of w.cranes) {
      if (c.mode === 0) { // riding
        const before = c.x, stop = (c.to + 0.5) * CELL * U;
        c.x += RIDE;
        if (c.to >= 0 && !c.kind && !w.picked && before < stop && c.x >= stop) { c.x = stop; c.mode = 1; }
        if (c.x > (W + OUT) * U) { c.x -= 2 * EVERY * U; c.kind = 0; choose(w, c); }
      } else if (c.mode === 1) { // down to the highest parcel
        const [s, r] = topOf(w.stacks, c.to), top = (FLOOR - (r + 1) * ROW) * U;
        if (r < 0 || w.picked) { c.mode = 2; continue; }
        c.y = Math.min(top, c.y + LIFT);
        if (c.y < top) continue;
        c.kind = s.rows[r][c.to - s.x]; c.mode = 2; w.picked = true;
        w.stacks = copy(w.stacks);
        const mine = w.stacks.find(o => o.x === s.x);
        mine.rows[r][c.to - s.x] = 0; mine.full--;
        took = [c.to, r, c.kind];
      } else { c.y = Math.max(CLAW * U, c.y - LIFT); if (c.y === CLAW * U) c.mode = 0; } // up again
    }
    return took;
  }
  const look = w => ({ cranes: w.cranes.map(c => [c.x / U, c.y / U, c.kind]), lamps: w.lamps.map(l => l.a / TURN * 2 * Math.PI) }); // for the drawing

  const drop = s => { if (s.type === 'pallet') for (let i = 0; i < s.w; i++) { const all = s.rows.map(r => r[i]).filter(Boolean); s.rows.forEach((r, j) => { r[i] = all[j] || 0; }); } };
  // Takes parcels out at x, y, within a radius, and lets racks fall that have too little left. way: 1 to the right.
  // Returns one event per thing that happens. Each has the parcels that went, and the stacks after it.
  function knock(stacks, x, y, radius, way, t) {
    const events = [], gone = [];
    for (const s of stacks) {
      s.rows.forEach((row, r) => row.forEach((kind, i) => {
        const cx = (s.x + i + 0.5) * CELL, cy = FLOOR - (r + 0.5) * ROW;
        if (kind && (cx - x) ** 2 + (cy - y) ** 2 < radius * radius) { gone.push([s.x + i, r, kind]); row[i] = 0; }
      }));
    }
    stacks.forEach(drop);
    events.push({ t, type: 'knock', x, y, way, gone, hours: gone.length * PARCEL, stacks: copy(stacks) });
    const weak = s => s.type === 'rack' && count(s) <= s.full * WEAK;
    for (let i = stacks.findIndex(weak), n = 1; i >= 0; i = stacks.findIndex(weak), n++) {
      const s = stacks[i], before = copy([s])[0], all = [], high = height(s);
      s.rows.forEach((row, r) => row.forEach((kind, i) => { if (kind) all.push([s.x + i, r, kind]); }));
      // What was in it lies on the floor, one row high, and is not a rack any more.
      s.type = 'pallet';
      s.rows = [Array.from({ length: s.w }, (_, i) => all[i]?.[2] || 0)];
      const next = stacks[i + way], hit = []; // it takes the upper corner of the next stack along
      if (next && high > 2 && (way > 0 ? next.x - s.x - s.w : s.x - next.x - next.w) < 3) {
        const c = way > 0 ? 0 : next.w - 1;
        for (let r = Math.min(high, next.rows.length) - 1; r > 0 && hit.length < 2; r--) if (next.rows[r][c]) { hit.push([next.x + c, r, next.rows[r][c]]); next.rows[r][c] = 0; }
        drop(next);
      }
      events.push({ t: t + n * 14, type: 'fall', way, rack: before, gone: [...all, ...hit], loose: hit, hours: RACK + (all.length + hit.length) * PARCEL, stacks: copy(stacks) });
    }
    return events;
  }

  // Where a duck goes, one place per tick, until it lies still, gets stuck or hits somebody. who: 0 left, 1 right.
  // Everybody else in g.at can be hit. In the night shift that are more than one: those in g.down are out already.
  // clear: the tick of the first touch. hit: who is hit, or -1. stuck: it hangs in the roof. scene: the cranes and lamps at every tick.
  // world: how everything is afterwards. With quick it stops at the first touch, and near is how close it came to the other one.
  function fly(g, who, aim, force, quick = false) {
    const v = SLOW + Math.round(force * (FAST - SLOW) / 127), D = DUCK * U, way = WAY[who], at = g.at, from = feet(g.stacks, at[who]) - TALL - 2;
    const w = { stacks: g.stacks, cranes: g.cranes.map(c => ({ ...c })), lamps: g.lamps.map(l => ({ ...l })), dice: g.dice, picked: g.picked };
    let solid = lookup(w.stacks), feetOf = at.map(x => feet(w.stacks, x));
    let x = at[who] * U, y = from * U, vx = way * Math.trunc(DIR[aim][0] * v / U), vy = -Math.trunc(DIR[aim][1] * v / U);
    const path = [], events = [], scene = [], others = at.map((_, i) => i).filter(i => i !== who && !g.down?.[i]);
    let clear = -1, hit = -1, away = false, near = 1e9, rolling = false, spent = false, stuck = false, free = 0; // spent: a wall took its speed, so it hits nobody. free: until this tick nothing under the roof is in the way
    const touch = (type, more) => { if (clear < 0) clear = path.length; events.push({ t: path.length, type, x: x / U, y: y / U, ...more }); };
    const changed = () => { solid = lookup(w.stacks); feetOf = at.map(x => feet(w.stacks, x)); };
    const push = () => { path.push([x / U, y / U]); scene.push(look(w)); };
    // The parcel that the duck is in, or null.
    const inside = () => {
      for (const b of [y + D - 1, y - D]) for (const a of [x + D - 1, x - D]) {
        const c = Math.floor(a / (CELL * U)), r = Math.floor((FLOOR * U - 1 - b) / (ROW * U));
        if (r >= 0 && c >= 0 && c < COLS && solid(c, r)) return [c, r];
      }
      return null;
    };
    // Against a lamp or a claw, with its middle at mx, my: back from the side it came from.
    const against = (mx, my, half, high) => {
      if (Math.abs(x - mx) >= half * U + D || Math.abs(y - my) >= high * U + D) return false;
      free = path.length + 14;
      if (Math.abs(x - mx) / half > Math.abs(y - my) / high) vx = Math.sign(x - mx || -vx) * Math.abs(part(vx, 35)); else vy = Math.sign(y - my || -vy) * Math.abs(part(vy, 45));
      return true;
    };
    for (let n = 0; n < 1200; n++) {
      const px = x, py = y, took = pass(w);
      if (took) { changed(); if (!quick) events.push({ t: path.length, type: 'take', parcel: took, stacks: copy(w.stacks) }); }
      vx += rolling || spent ? 0 : g.wind; vy += GRAVITY; x += vx; y += vy;
      rolling = false;
      if (Math.abs(x - at[who] * U) + Math.abs(y - from * U) > 20 * U) away = true; // it has left the hand
      for (const p of [...others, who]) if ((p !== who || away) && hit < 0 && !spent && Math.abs(vx) + Math.abs(vy) > (p === who ? 2 * SOFT : SOFT)) {
        const dx = Math.abs(x - at[p] * U), top = (feetOf[p] - TALL) * U;
        if (dx < HALF * U + D && y + D > top && y - D < feetOf[p] * U) hit = p;
      }
      if (quick) for (const p of others) near = Math.min(near, Math.hypot(x / U - at[p], y / U - (feetOf[p] - TALL / 2)));
      if (hit >= 0) { x = Math.max(D, Math.min(W * U - D, x)); y = Math.min(FLOOR * U - D, y); touch('hit', { who: hit }); push(); break; }
      if (x < D || x > W * U - D) { // a wall of the warehouse: it falls down along it
        x = x < D ? D : W * U - D;
        if (quick) break;
        if (Math.abs(vx) > 100) touch('bounce');
        vx = -part(vx, 8); vy = Math.max(vy, 0); spent = true;
      }
      if (y < ROOF * U + D) {
        if (quick) break;
        y = ROOF * U + D;
        w.dice = w.dice + path.length * 7919 >>> 0;
        roll(w);
        if (roll(w) % 100 < STUCK) { stuck = true; touch('stuck'); push(); break; }
        touch('bounce'); vy = Math.abs(part(vy, 50)); vx = part(vx, 70);
      }
      if (path.length >= free) {
        const l = w.lamps.findIndex((l, i) => { const s = sin(l.a), k = cos(l.a), push = Math.trunc((vx * k - vy * s) / U), wide = Math.abs(s), flat = Math.abs(k); if (!against(LAMPS[i] * U + LAMP.cord * s, ROOF * U + LAMP.cord * k, (LAMP.half * flat + LAMP.high * wide) / U, (LAMP.high * flat + LAMP.half * wide) / U)) return false; l.v += part(push, 95); return true; });
        const c = l < 0 ? w.cranes.find(c => against(c.x, c.y + (c.kind ? 4 : -2) * U, 6, c.kind ? 7 : 3)) : null;
        if (quick && (l >= 0 || c)) break;
        if (l >= 0) touch('lamp', { lamp: l });
        if (c) { // what it carries falls
          touch('claw', c.kind ? { kind: c.kind, hours: PARCEL } : {});
          c.kind = 0;
        }
      }
      const cell = inside();
      if (cell) {
        if (quick) break;
        const speed = Math.hypot(vx, vy), [c, r] = cell, top = FLOOR - (r + 1) * ROW, above = py + D <= top * U + 2 * U && vy > 0;
        const side = !above && (px + D <= c * CELL * U + U || px - D >= (c + 1) * CELL * U - U);
        x = px; y = above ? top * U - D : py;
        if (speed > HARD && !spent) {
          if (clear < 0) clear = path.length;
          w.stacks = copy(w.stacks);
          w.picked = true; // the claws wait until the dust has settled
          // The nearest point of that parcel, so that it always goes itself.
          const hx = Math.max(c * CELL + 3, Math.min((c + 1) * CELL - 3, x / U)), hy = Math.max(top + 3, Math.min(top + ROW - 3, y / U));
          events.push(...knock(w.stacks, hx, hy, 11 + speed * 8 / FAST, vx ? Math.sign(vx) : way, path.length));
          changed();
          if (above) { vy = -part(vy, 35); vx = part(vx, 45); } else { vx = -part(vx, 25); vy = part(vy, 40); }
        } else if (above) {
          if (vy > 200) { touch('bounce'); vy = -part(vy, 30); vx = part(vx, 60); } else { if (clear < 0) clear = path.length; vy = 0; vx = part(vx, 92); rolling = true; }
        } else { if (clear < 0) clear = path.length; if (side) vx = -part(vx, 30); else { vy = Math.max(0, -part(vy, 30)); if (!vy) vx = part(vx, 80); } }
      }
      if (y >= FLOOR * U - D) {
        if (quick) break;
        y = FLOOR * U - D;
        if (vy > 260) { touch('bounce'); vy = -part(vy, 30); vx = part(vx, 60); } else { if (clear < 0) clear = path.length; vy = 0; vx = part(vx, 92); rolling = true; }
      }
      if (!quick) push();
      if (rolling && Math.abs(vx) < 16) break;
      if (clear >= 0 && path.length > clear + LONG) break;
    }
    if (quick) return { hit, near };
    return { path, events, scene, clear: clear < 0 ? path.length : clear, hit, stuck, world: w };
  }

  // The throw of the bot: the best of many, with a hand that shakes. tries: how many it threw before in this round.
  function think(g, tries, random) {
    let best = [72, 70], low = 1e9;
    const good = [];
    for (let a = 0; a < 120; a += 3) for (let f = 0; f < 128; f += 3) {
      const { hit, near } = fly(g, g.turn, a, f, true);
      if (hit >= 0 && hit !== g.turn) good.push([a, f]); else if (hit < 0 && near < low) { low = near; best = [a, f]; }
    }
    if (good.length) best = good[random() % good.length];
    const shake = Math.max(7, 44 - 8 * tries), off = () => random() % (shake + 1) - random() % (shake + 1);
    return best.map(v => Math.max(0, Math.min(127, v + off())));
  }
  // The lamps hang still, and two claws ride somewhere on the belt.
  function above(g, random) {
    g.dice = random(); g.picked = false; g.stuck = [];
    g.lamps = LAMPS.map(() => ({ a: 0, v: 0 }));
    const x = random() % EVERY;
    g.cranes = [x, x + EVERY].map(x => ({ x: (x - OUT) * U, y: CLAW * U, mode: 0, to: -1, kind: 0 }));
    g.cranes.forEach(c => choose(g, c));
  }

  // bot: the right one is played by the computer. It sees what a throw would do, but its hand is not steady:
  // it gets steadier with every throw of a round.
  PT.createDuel = function (seed, bot = false) {
    const random = PT.random(seed), ears = [];
    // phase: aim, fly (until the page has shown the throw, then send settle) or done.
    const g = { bot, phase: 'aim', round: 0, turn: 0, wind: 0, stacks: [], at: [0, 0], cranes: [], lamps: [], dice: 0, picked: false, stuck: [], points: [0, 0], delay: [0, 0], ducks: [0, 0], tries: [0, 0], aims: [[72, 70], [72, 70]], winner: -1, why: '' };
    const emit = e => ears.forEach(fn => fn(e));
    let last = null;
    function round(turn) {
      g.round++; g.turn = turn; g.tries = [0, 0];
      // Never one in which the last aim of either of them, or one close to it, hits right away: real faders stay where they were.
      const again = who => [-3, 0, 3].some(a => [-3, 0, 3].some(f => fly(g, who, ...g.aims[who].map((v, i) => Math.max(0, Math.min(127, v + (i ? f : a)))), true).hit === 1 - who));
      let n = 0;
      do {
        Object.assign(g, build(random));
        g.wind = g.round === 1 ? 0 : (random() % 2 ? 1 : -1) * (1 + random() % 5);
        above(g, random);
      } while (++n < 60 && (again(0) || again(1)));
    }
    round(0);
    function send(type, a, b) {
      const good = v => Number.isInteger(v) && v >= 0 && v < 128;
      if (type === 'pass') pass(g);
      else if (type === 'throw') {
        if (g.phase !== 'aim' || !good(a) || !good(b)) return;
        const who = g.turn, f = last = fly(g, who, a, b), hours = f.events.reduce((n, e) => n + (e.hours || 0), 0);
        g.aims[who] = [a, b];
        g.ducks[who]++; g.tries[who]++;
        Object.assign(g, f.world);
        if (f.stuck) g.stuck = [...g.stuck, f.path.at(-1)[0]];
        g.delay[who] += hours;
        if (f.hit >= 0) g.points[1 - f.hit]++;
        g.phase = 'fly';
        emit({ type: 'throw', who, aim: a, force: b, ...f, hours });
      } else if (type === 'settle') {
        if (g.phase !== 'fly') return;
        const who = g.turn, won = g.points.findIndex(p => p >= WINS);
        if (won >= 0 || g.delay[who] >= LIMIT) {
          g.phase = 'done'; g.winner = won >= 0 ? won : 1 - who; g.why = won >= 0 ? 'hits' : 'delay';
          return emit({ type: 'done' });
        }
        g.phase = 'aim'; g.picked = false;
        if (last.hit >= 0) { round(last.hit); emit({ type: 'round' }); } // who was hit throws first
        else { g.turn = 1 - who; emit({ type: 'turn' }); }
      }
    }
    return { state: g, send, on: fn => ears.push(fn), fly: (a, f) => fly(g, g.turn, a, f), think: () => think(g, g.tries[g.turn], random), look: () => look(g), feet: who => feet(g.stacks, g.at[who]) };
  };
  PT.DUEL = { rules: { fly, pass, look, feet, think, above, count }, COLS, W, H, FLOOR, CELL, ROW, ROOF, LAMPS, LAMP, WAY, TALL, WINS, LIMIT, LOW, HIGH };
})(globalThis);
