/* The warehouse duel: two employees of the depot take turns throwing a rubber duck at each other, over racks and pallets of parcels.
   This file knows how a duck flies, what it knocks over, the delay that causes, and the bot. js/warehouse.js draws it, js/play-duel.js is the page.
   A throw is two whole numbers from 0 to 127, the same as a fader sends: aim (from a bit down to straight up, towards the other) and force.

   No browser calls and no clock. All places and speeds are whole numbers (1/256 of a pixel), as in js/throw.js. */
(function (root) {
  const PT = root.PT = root.PT || {}, U = 256;
  const W = 360, H = 180, FLOOR = 168, CELL = 12, ROW = 11, COLS = W / CELL; // a parcel is CELL wide and ROW high
  const GRAVITY = 22, SLOW = 420, FAST = 1560, DUCK = 3; // the pull down, the speed at force 0 and 127, half a duck
  const HALF = 6, TALL = 22; // an employee: to each side, and high
  const SOFT = 520, HARD = 330; // slower than SOFT a duck only rolls past somebody, and past the thrower at twice that. Faster than HARD it knocks a parcel over
  const WEAK = 0.55, LONG = 200; // the share of a full rack at which it falls, and the ticks a duck goes on after its first touch
  const WINS = 3, LIMIT = 14 * 24; // hits to win, and the hours of delay at which the owl sends you home
  const PARCEL = 3, RACK = 12; // hours of delay for a parcel, and for a rack that falls over
  const LOW = -15, HIGH = 90; // degrees
  const DIR = Array.from({ length: 128 }, (_, a) => { const r = (LOW + a * (HIGH - LOW) / 127) * Math.PI / 180; return [Math.round(Math.cos(r) * U), Math.round(Math.sin(r) * U)]; });
  const part = (v, percent) => Math.trunc(v * percent / 100);
  const X = [2.5 * CELL, W - 2.5 * CELL], WAY = [1, -1]; // where the two stand, and which way they throw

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
  function feet(stacks, who) {
    const c = X[who] / CELL | 0, s = stacks.find(s => c >= s.x && c < s.x + s.w);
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
    const stacks = [fill(1, 3, 2 + random() % 4, 'pallet')];
    for (let x = 5; x < 25;) {
      const left = 25 - x, w = left <= 4 ? left : Math.min(2 + random() % 3, left - 3), near = Math.min(x, 25 - x - w + 5);
      const rack = w > 1 && random() % 5 < 3, tall = (rack ? 5 : 3) + random() % 4 + (near > 8 ? random() % 3 : 0);
      stacks.push(fill(x, w, tall, rack ? 'rack' : 'pallet', rack ? 14 : 0));
      x += w + 1;
    }
    stacks.push(fill(26, 3, 2 + random() % 4, 'pallet'));
    return stacks;
  }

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
      if (next && high > 2) {
        const c = way > 0 ? 0 : next.w - 1;
        for (let r = Math.min(high, next.rows.length) - 1; r > 0 && hit.length < 2; r--) if (next.rows[r][c]) { hit.push([next.x + c, r, next.rows[r][c]]); next.rows[r][c] = 0; }
        drop(next);
      }
      events.push({ t: t + n * 14, type: 'fall', way, rack: before, gone: [...all, ...hit], loose: hit, hours: RACK + (all.length + hit.length) * PARCEL, stacks: copy(stacks) });
    }
    return events;
  }

  // Where a duck goes, one place per tick, until it lies still, leaves or hits somebody. who: 0 left, 1 right.
  // clear: the tick of the first touch. hit: who is hit, or -1. stacks: how they are afterwards.
  // With quick it stops at the first touch, and near is how close it came to the other one.
  function fly(g, who, aim, force, quick = false) {
    const v = SLOW + Math.round(force * (FAST - SLOW) / 127), D = DUCK * U, way = WAY[who], from = feet(g.stacks, who) - TALL - 2;
    let stacks = g.stacks, solid = lookup(stacks), feetOf = [feet(stacks, 0), feet(stacks, 1)];
    let x = X[who] * U, y = from * U, vx = way * Math.trunc(DIR[aim][0] * v / U), vy = -Math.trunc(DIR[aim][1] * v / U);
    const path = [], events = [], other = 1 - who;
    let clear = -1, hit = -1, away = false, near = 1e9, rolling = false;
    const touch = (type, more) => { if (clear < 0) clear = path.length; events.push({ t: path.length, type, x: x / U, y: y / U, ...more }); };
    // The parcel that the duck is in, or null.
    const inside = () => {
      for (const b of [y + D - 1, y - D]) for (const a of [x + D - 1, x - D]) {
        const c = Math.floor(a / (CELL * U)), r = Math.floor((FLOOR * U - 1 - b) / (ROW * U));
        if (r >= 0 && c >= 0 && c < COLS && solid(c, r)) return [c, r];
      }
      return null;
    };
    for (let n = 0; n < 1200; n++) {
      const px = x, py = y;
      vx += rolling ? 0 : g.wind; vy += GRAVITY; x += vx; y += vy;
      rolling = false;
      if (Math.abs(x - X[who] * U) + Math.abs(y - from * U) > 20 * U) away = true; // it has left the hand
      for (const p of [other, who]) if ((p === other || away) && hit < 0 && Math.abs(vx) + Math.abs(vy) > (p === who ? 2 * SOFT : SOFT)) {
        const dx = Math.abs(x - X[p] * U), top = (feetOf[p] - TALL) * U;
        if (dx < HALF * U + D && y + D > top && y - D < feetOf[p] * U) hit = p;
      }
      if (quick) near = Math.min(near, Math.hypot(x / U - X[other], y / U - (feetOf[other] - TALL / 2)));
      if (hit >= 0) { x = Math.max(D, Math.min(W * U - D, x)); y = Math.min(FLOOR * U - D, y); touch('hit', { who: hit }); path.push([x / U, y / U]); break; }
      if (x < D || x > W * U - D) { // a wall of the warehouse
        x = x < D ? D : W * U - D;
        if (Math.abs(vx) > 100 && !quick) touch('bounce');
        vx = -part(vx, 50);
      }
      const cell = inside();
      if (cell) {
        if (quick) break;
        const speed = Math.hypot(vx, vy), [c, r] = cell, top = FLOOR - (r + 1) * ROW, above = py + D <= top * U + 2 * U && vy > 0;
        const side = !above && (px + D <= c * CELL * U + U || px - D >= (c + 1) * CELL * U - U);
        x = px; y = above ? top * U - D : py;
        if (speed > HARD) {
          if (clear < 0) clear = path.length;
          if (stacks === g.stacks) stacks = copy(stacks);
          // The nearest point of that parcel, so that it always goes itself.
          const hx = Math.max(c * CELL + 3, Math.min((c + 1) * CELL - 3, x / U)), hy = Math.max(top + 3, Math.min(top + ROW - 3, y / U));
          events.push(...knock(stacks, hx, hy, 11 + speed * 8 / FAST, vx ? Math.sign(vx) : way, path.length));
          solid = lookup(stacks); feetOf = [feet(stacks, 0), feet(stacks, 1)];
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
      if (!quick) path.push([x / U, y / U]);
      if (rolling && Math.abs(vx) < 16) break;
      if (clear >= 0 && path.length > clear + LONG) break;
    }
    if (quick) return { hit, near };
    return { path, events, clear: clear < 0 ? path.length : clear, hit, stacks };
  }

  // bot: the right one is played by the computer. It sees what a throw would do, but its hand is not steady:
  // it gets steadier with every throw of a round.
  PT.createDuel = function (seed, bot = false) {
    const random = PT.random(seed), ears = [];
    // phase: aim, fly (until the page has shown the throw, then send settle) or done.
    const g = { bot, phase: 'aim', round: 0, turn: 0, wind: 0, stacks: [], points: [0, 0], delay: [0, 0], ducks: [0, 0], tries: [0, 0], aims: [[72, 70], [72, 70]], winner: -1, why: '' };
    const emit = e => ears.forEach(fn => fn(e));
    let last = null;
    function round(turn) {
      g.round++; g.turn = turn; g.tries = [0, 0];
      g.stacks = build(random);
      g.wind = g.round === 1 ? 0 : (random() % 2 ? 1 : -1) * (random() % 6);
    }
    round(0);
    function send(type, a, b) {
      const good = v => Number.isInteger(v) && v >= 0 && v < 128;
      if (type === 'throw') {
        if (g.phase !== 'aim' || !good(a) || !good(b)) return;
        const who = g.turn, f = last = fly(g, who, a, b), hours = f.events.reduce((n, e) => n + (e.hours || 0), 0);
        g.aims[who] = [a, b];
        g.ducks[who]++; g.tries[who]++;
        g.stacks = f.stacks;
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
        g.phase = 'aim';
        if (last.hit >= 0) { round(last.hit); emit({ type: 'round' }); } // who was hit throws first
        else { g.turn = 1 - who; emit({ type: 'turn' }); }
      }
    }
    // The throw of the bot: the best of many, with a hand that shakes.
    function think() {
      let best = [72, 70], low = 1e9;
      const good = [];
      for (let a = 0; a < 120; a += 3) for (let f = 0; f < 128; f += 3) {
        const { hit, near } = fly(g, g.turn, a, f, true);
        if (hit === 1 - g.turn) good.push([a, f]); else if (hit < 0 && near < low) { low = near; best = [a, f]; }
      }
      if (good.length) best = good[random() % good.length];
      const shake = Math.max(12, 64 - 9 * g.tries[g.turn]), off = () => random() % (shake + 1) - random() % (shake + 1);
      return best.map(v => Math.max(0, Math.min(127, v + off())));
    }
    return { state: g, send, on: fn => ears.push(fn), fly: (a, f) => fly(g, g.turn, a, f), think, feet: who => feet(g.stacks, who) };
  };
  PT.DUEL = { W, H, FLOOR, CELL, ROW, X, WAY, TALL, WINS, LIMIT, LOW, HIGH };
})(globalThis);
