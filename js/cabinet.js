/* Draws the pinball table, js/pinball.js: 180 by 280 pixels, in the colours of the game. Also for the screen in the playground.
   event(e) gets everything the rules report, for lights and the shaking. Knows no points, texts or sounds. */
(function (root) {
  const PT = root.PT = root.PT || {}, C = PT.art.colours, P = PT.PINBALL, { W, H, R } = P;
  const KINDS = ['t', 'b', 'd', 'p'], LABELS = ['h', 'o', 'l']; // the heads on the bumpers, and the colours of the three labels
  const GOLD = '#ffc233'; // only for the magnet
  const LIGHT = [242, 165, 102], RED = [229, 55, 46], tense = t => `rgb(${LIGHT.map((v, i) => Math.round(v + (RED[i] - v) * t))})`; // the upper flippers, and while they hold
  const SQUEEZE = 300, squeeze = ms => { const t = 1 - ms / SQUEEZE; return ms > 0 ? -Math.cos(t * 9.4) * (1 - t) * 0.38 : 0; }; // a head that is hit gets thin, springs out too far and settles
  const TILTED = 900, SHAKEN = 320; // milliseconds
  const r = (c, x, y, w, h, k) => { c.fillStyle = C[k] || k; c.fillRect(Math.round(x), Math.round(y), w, h); };
  function disc(c, x, y, R, k) { for (let j = -R; j <= R; j++) { const w = Math.round(Math.sqrt(Math.max(0, R * R + R * 0.7 - j * j))); r(c, x - w, y + j, w * 2 + 1, 1, k); } }
  function line(c, a, b, thick, k) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); for (let i = 0; i <= n; i++) r(c, a[0] + (b[0] - a[0]) * i / n - thick / 2, a[1] + (b[1] - a[1]) * i / n - thick / 2, thick, thick, k); }
  const path = (c, points, thick, k) => { for (let i = 1; i < points.length; i++) line(c, points[i - 1], points[i], thick, k); };
  // The launch pads follow the arch, just inside it.
  const along = P.PADS.map(x => Array.from({ length: P.PAD * 2 - 3 }, (_, i) => { const u = (x + i - P.PAD + 2 - 90) / 82; return [x + i - P.PAD + 2, 60 - 52 * Math.sqrt(1 - u * u)]; }).filter(p => p[0] < 171));
  const sheet = fn => { const s = Object.assign(document.createElement('canvas'), { width: W, height: H }); fn(s.getContext('2d')); return s; };
  const mirror = ([x, y]) => [167 - x, y];
  const { RAIL, POCKET, BACK, LATE, TOP } = P, side = (rail, i, d) => { const [a, b] = [rail[Math.max(0, i - 3)], rail[Math.min(rail.length - 1, i + 3)]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [rail[i][0] - (b[1] - a[1]) / l * d, rail[i][1] + (b[0] - a[0]) / l * d]; };
  const STOCK = ['###.###.###.###.#.#', '#....#..#.#.#...#.#', '###..#..#.#.#...##.', '..#..#..#.#.#...#.#', '###..#..###.###.#.#'], PIPE = [[34, 88], [34, 73], [48, 73], [48, 67]];
  const HOLD = ['#.#.###.#...##.', '#.#.#.#.#...#.#', '###.#.#.#...#.#', '#.#.#.#.#...#.#', '#.#.###.###.##.'];
  const WC = ['#...#.###', '#...#.#..', '#.#.#.#..', '#.#.#.#..', '.#.#..###'];

  function floor(c) {
    r(c, 0, 0, W, H, 'd');
    // The night garden: moss with rings, as on Jon's panels.
    const inside = (x, y) => y > 60 ? x > 4 && x < 163 : ((x - 90) / 86) ** 2 + ((y - 60) / 56) ** 2 < 1;
    for (let y = 4; y < H; y++) for (let x = 4; x < 176; x++) {
      if (!inside(x, y)) continue;
      const d = Math.hypot(x - 83.5, (y - 176) * 1.15), e = Math.hypot(x - 78, y - 82);
      const ring = d < 44 ? Math.floor(d + 1.6 * Math.sin((x + y * 0.6) / 5)) % 7 < 2 : e < 58 && Math.floor(e) % 9 === 0;
      if (ring) r(c, x, y, 1, 1, d < 44 ? 'm' : 'n'); else if ((x + (y % 4 >> 1) * 2) % 4 === 0 && y % 2 === 0) r(c, x, y, 1, 1, 'n');
    }
    for (let y = 90; y < 262; y += 8) for (let i = 0; i < 4; i++) { r(c, P.LANE.x - i, y + i, 1, 1, 'm'); r(c, P.LANE.x + i, y + i, 1, 1, 'm'); } // the way up
    for (const s of [p => p, mirror]) { // slings
      const [a, b, d] = P.SLING.map(s);
      for (let y = a[1]; y <= d[1]; y++) { const edge = a[0] + (d[0] - a[0]) * (y - a[1]) / (d[1] - a[1]), low = y <= b[1] ? a[0] : b[0] + (d[0] - b[0]) * (y - b[1]) / (d[1] - b[1]); r(c, Math.min(edge, low), y, Math.abs(edge - low) + 1, 1, y % 3 ? 'm' : 'g'); }
      path(c, [a, b, d], 2, 'b'); path(c, P.GUIDE.map(s), 2, 'b');
    }
    path(c, [[4, H], [4, 60], ...P.arch, [176, 60], [176, H]], 3, 'b');
    path(c, [[P.LANE.left, 84], [P.LANE.left, H]], 3, 'b');
    // The mouth of the ramp.
    for (let y = 98; y < 126; y++) { const w = 8 + Math.max(0, y - 117) * 0.42; r(c, 129 - w, y, w * 2, 1, y % 6 < 2 ? 'm' : 'n'); }
    // The small ramp, and the pocket with its little roof at the end.
    for (let y = 112; y < 121; y++) { const w = 7 + (y - 112) * 0.3; r(c, POCKET.x - w, y, w * 2, 1, y % 6 < 2 ? 'm' : 'n'); }
    disc(c, POCKET.x, POCKET.hole, 6, 'd');
    path(c, POCKET.walls, 2, 'p');
    path(c, P.RAMP.walls.slice(0, 3), 2, 'o'); path(c, P.RAMP.walls.slice(3), 2, 'o');
    // The toilet, and the way in to the overtime ramp.
    disc(c, BACK.x, BACK.hole, 6, 'd'); path(c, BACK.walls, 2, 'l');
    WC.forEach((row, j) => [...row].forEach((q, i) => { if (q === '#') r(c, 44 + i, 60 + j, 1, 1, 'b'); }));
    STOCK.forEach((row, j) => [...row].forEach((q, i) => { if (q === '#') r(c, 27 + i, 132 + j, 1, 1, 'b'); }));
    path(c, PIPE, 3, 'n'); path(c, PIPE, 1, 'm');
    for (let x = 113; x < 124; x++) r(c, x, 82, 1, 13, x % 4 < 2 ? 'm' : 'n');
    path(c, LATE.walls.slice(0, 2), 2, 'g'); path(c, LATE.walls.slice(2), 2, 'g');

  }
  function rails(c) {
    for (const [{ points: p }, k] of P.RAILS.map((x, i) => [x, i ? 'g' : 'b'])) {
      const d = k === 'g' ? 5 : 6, last = p.length - (k === 'g' ? 8 : 0);
      for (let i = 12; i < last - 4; i += 11) line(c, side(p, i, 1 - d), side(p, i, d - 1), 1, 'm');
      for (const way of [-d, d]) for (let i = 2; i < last; i++) { const [x, y] = side(p, i, way); r(c, x, y, k === 'g' ? 1 : 2, k === 'g' ? 1 : 2, i % 11 < 2 ? 'l' : k); }
    }
  }
  let back = null, over = null, heads = null; // drawn once, for every table on the page
  function ready() {
    back = sheet(floor); over = sheet(rails);
    heads = KINDS.map(k => { const s = Object.assign(document.createElement('canvas'), { width: 20, height: 15 }), c = s.getContext('2d'); for (let y = 0; y < 15; y++) for (let x = 0; x < 20; x++) { const q = PT.art.head(k, x, y); if (q) r(c, x, y, 1, 1, q); } return s; });
  }

  PT.createTable = function (canvas, o = {}) {
    if (!back) ready();
    const c = canvas.getContext('2d'), still = o.still, trails = new WeakMap(), lit = KINDS.map(() => 0), flat = [], posts = [0, 0], sling = [0, 0];
    let aim = -1, hit = 0, drop = 0; // where the last launch came down, and the milliseconds that it still shows
    let time = 0, shaken = 0, way = 0, dizzy = 0, flash = 0, caught = 0, blast = 0;
    function event(e) {
      if (e.type === 'bumper') { lit[e.n] = SQUEEZE; flat[e.n] = e.flat; }
      if (e.type === 'post') posts[e.n] = 160;
      if (e.type === 'sling') sling[e.side] = 110;
      if (e.type === 'ramp' || e.type === 'push' || e.type === 'bank') flash = 500;
      if (e.type === 'pocket' || e.type === 'bonus') caught = 700;
      if (e.type === 'multi') blast = 1800;
      if (e.type === 'landed') { aim = e.n; hit = e.hit ? 1400 : 0; drop = 700; }
      if (e.type === 'jackpot') flash = caught = blast = 1800;
      if (e.type === 'tilt') dizzy = TILTED;
    }
    function ball(x, y) {
      disc(c, x, y, R, 'd'); disc(c, x, y, R - 1, 'l');
      r(c, x - 1, y + 2, 4, 1, 'b'); r(c, x + 2, y, 1, 2, 'b'); r(c, x - 2, y - 2, 1, 1, 'p');
    }
    // top: the first row of the table that shows, for a low screen.
    function draw(g, dt = 0, top = 0) {
      time += dt;
      for (const list of [lit, posts, sling]) list.forEach((v, i) => { list[i] = Math.max(0, v - dt); });
      shaken = Math.max(0, shaken - dt); hit = Math.max(0, hit - dt); drop = Math.max(0, drop - dt); dizzy = Math.max(0, dizzy - dt); flash = Math.max(0, flash - dt); caught = Math.max(0, caught - dt); blast = Math.max(0, blast - dt);
      const w = shaken / SHAKEN, dx = still ? 0 : Math.round(Math.sin(shaken / 22) * 4 * w + way * 3 * w), dy = still || way ? 0 : Math.round(-4 * w), blink = still || Math.floor(time / 260) % 2;
      c.setTransform(1, 0, 0, 1, 0, 0);
      r(c, 0, 0, canvas.width, canvas.height, 'd');
      c.translate(dx, dy - Math.round(top));
      c.drawImage(back, 0, 0);
      const live = !g.tilt;
      P.TARGETS.forEach((t, i) => { const down = g.targets[i], [x, y] = t.a; r(c, 5, y, down ? 2 : 5, 13, down ? 'm' : LABELS[i]); if (!down) { r(c, 5, y + 12, 5, 1, 'd'); r(c, 9, y, 1, 13, 'b'); } disc(c, 16, y + 6, 1, live && g.lock === 1 && !down ? blink ? GOLD : 'm' : down && live ? LABELS[i] : 'm'); });
      // The three chores.
      if (live && g.chores) [[129, 150], [108, 90], [POCKET.x, 149]].forEach(([x, y], i) => { if (!g.chores[i]) { disc(c, x, y, 4, blink ? 'h' : 'm'); r(c, x, y - 2, 1, 3, 'l'); r(c, x, y + 2, 1, 1, 'l'); } });
      if (g.pulled) for (let i = 0; i < g.plunger * 21; i++) { const y = 250 - i * 8; if (y > 86) for (let j = 0; j < 4; j++) { r(c, P.LANE.x - j, y + j, 1, 1, 'o'); r(c, P.LANE.x + j, y + j, 1, 1, 'o'); } }
      // The magnet, its three pads and the side exits that it shuts.
      const { x: mx, y: my } = P.MAGNET, gold = live && (g.magnet && !g.multi || g.lock === 1);
      P.SIDE.forEach((s, i) => { const [x, y] = s.a, on = live && (g.pads[i] || g.lock === 1); r(c, x - 2, y, 3, 13, on ? GOLD : 'b'); r(c, x - 2, y, 1, 13, on ? 'l' : 'm'); });
      const pulls = !g.lock || g.ticks % P.MAGNET.wave <= P.MAGNET.on; // it lets go for a moment
      if (gold) for (let k = pulls ? 0 : 3; k < 3; k++) { const d = still ? 14 + k * 12 : 42 - (time / 45 + k * 14) % 42, n = Math.ceil(d * 1.6); for (let i = 0; i < n; i++) if (d < 13 || i % 6 < 4) { const a = i / n * 6.283 + k; r(c, mx + Math.cos(a) * d, my + Math.sin(a) * d, d < 13 ? 2 : 1, d < 13 ? 2 : 1, GOLD); } }
      if (gold) disc(c, mx, my, 2, GOLD);
      if (gold) { path(c, PIPE, 1, 'o'); const at = still ? 1 : (time / 90 | 0) % 3; PIPE.slice(1).forEach(([x, y], i) => { if (i === at) r(c, x - 1, y - 1, 3, 3, GOLD); }); }
      // The gates of the side exits, only there with a gold magnet, and the posts that kick.
      for (const s of [p => p, mirror]) if (live && g.shut) line(c, ...P.SHUT.map(s), 3, GOLD);
      P.POSTS.forEach((p, i) => { const on = posts[i] > 0; disc(c, p.x, p.y, on ? 4 : 3, on ? 'l' : 'o'); disc(c, p.x, p.y, 1, on ? 'o' : 'd'); });
      // What still has to be hit to free the ball, and the two places for the jackpot.
      const wanted = n => live && g.lock === 1 && !g.free[n];
      // The counts of the ramp and the pocket, and the arrow that asks for the next.
      const arrows = (x, n, of, glow, k) => { if (g.lock) { n = g.lock === 2 && g.balls.some(b => b.wait && (b.rail ? 'o' : 'p') === k) ? of : 0; if (g.lock === 1) n = -1; } for (let i = 0; i < of; i++) for (let j = 0; j < 4; j++) r(c, x - j, 169 - i * 7 + j, j * 2 + 1, 1, live && (n > i || glow && blink) ? k : live && n === i && g.phase !== 'ready' && blink ? 'h' : 'm'); };
      arrows(129, g.multi ? g.push : g.row, g.multi ? 4 : 3, flash > 0, 'o');
      arrows(POCKET.x, g.multi ? g.more : g.fed, g.multi ? 4 : 3, caught > 0, 'p');
      if (live && (caught > 0 && blink || blast > 0)) for (let a = 0; a < 12; a++) { const d = 11 + (time / 40 + a * 3) % 8; r(c, POCKET.x + Math.cos(a / 12 * 6.283) * d, POCKET.hole + Math.sin(a / 12 * 6.283) * d, 2, 2, a % 2 ? 'p' : 'l'); }
      // The light between the flippers: a ball you lose now comes back.
      const safe = live && (g.save > P.GRACE + 240 || g.save > P.GRACE && Math.floor(time / 130) % 2);
      disc(c, 83, 266, 4, safe ? 'g' : 'n'); if (safe) { r(c, 82, 263, 2, 5, 'l'); r(c, 81, 264, 4, 1, 'l'); }
      if (g.extra) for (let i = 0; i < g.extra; i++) disc(c, 72 - i * 9, 272, 2, 'l'); // extra balls that wait
      P.BUMPERS.forEach((b, i) => { const on = lit[i] > SQUEEZE - 120, q = still ? 0 : squeeze(lit[i]), [w, h] = [q, -q * 0.6].map(v => 1 + v), [sx, sy] = flat[i] ? [w, h] : [h, w], R = b.r + 0.5;
        const oval = (d, k) => { for (let j = -Math.round((R - d) * sy); j <= Math.round((R - d) * sy); j++) { const n = Math.round((R - d) * sx * Math.sqrt(Math.max(0, 1 - (j / ((R - d) * sy + 0.4)) ** 2))); r(c, b.x - n, b.y + j, n * 2 + 1, 1, k); } };
        oval(0, on ? 'l' : wanted(i) ? blink ? GOLD : 'm' : 'b'); oval(1, on ? 'o' : 'd');
        const iw = Math.round(14 * sx), ih = Math.round(11 * sy); c.drawImage(heads[i], Math.round(b.x - iw / 2), Math.round(b.y - ih / 2), iw, ih); });
      sling.forEach((v, i) => { const [a, , b] = P.SLING.map(i ? mirror : p => p); line(c, a, b, v ? 3 : 2, v ? 'l' : 'o'); });
      const inLane = g.balls.find(b => !b.gate);
      if (!inLane) line(c, [163, 84], [175, 74], 2, 'o');
      // The plunger, pulled down by how long you hold.
      const y = P.LANE.y + R + 2 + g.plunger * 8 * (g.pulled ? 1 : 0);
      r(c, 165, y, 9, 2, 'l'); for (let i = 0; i < 4; i++) r(c, 167, y + 3 + i * 3, 5, 1, 'b');
      P.FLIPPERS.forEach((f, i) => {
        const t = i > 1 ? Math.min(1, g.tired[i - 2]) : 0, a = g.flips[i] + (t > 0.6 && !still ? Math.sin(time / 18) * 0.05 * t : 0), n = f.long; // it trembles
        c.save();
        if (i > 1) { c.beginPath(); for (const [x, y] of [[43, 84], [43, 112], [48, 129], [48, 160], [111, 160], [112, 135], [120, 117], [120, 84]]) c.lineTo(x, y); c.clip(); } // it turns under the walls
        for (let d = 0; d <= n; d++) { const q = Math.round(3.6 - d / n * 1.2); disc(c, f.x + Math.cos(a) * d * f.way, f.y + Math.sin(a) * d, q, 'd'); }
        for (let d = 0; d <= n; d++) { const q = Math.round(2.8 - d / n * 1.2); disc(c, f.x + Math.cos(a) * d * f.way, f.y + Math.sin(a) * d, q, live ? i > 1 ? tense(t) : 'o' : 'm'); }
        if (i < 2) disc(c, f.x, f.y, 1, 'l');
        c.restore();
      });
      const held = g.phase === 'hop';
      if (!still) for (const b of g.balls) {
        let t = trails.get(b);
        if (!t) trails.set(b, t = []);
        t.push([b.x, b.y]); if (t.length > 6) t.shift();
        if (g.phase === 'play' && !b.pocket) t.forEach(([x, y], i) => { if (i % 2) r(c, x - 1, y - 1, 2, 2, 'b'); });
      }
      for (const b of g.balls) if (!b.rail) ball(b.x, b.y + (g.pulled && !b.gate ? g.plunger * 8 : 0));
      c.drawImage(over, 0, 0);
      c.drawImage(heads[3], P.BUMPERS[3].x - 7, P.BUMPERS[3].y - 5, 14, 11); // it stands under the ramp, and stays visible
      // On top of the overtime ramp. The launch: one pad is lit, and the one where the ball is or came down.
      const going = g.balls.find(b => b.up?.hand);
      along.forEach((p, i) => { const on = live && (i === g.goal || hit && i === aim && blink), at = live && (going ? going.up.last === i : drop && aim === i); for (const [x, y] of p) r(c, x, y, 1, 4, on ? 'g' : at ? 'b' : 'm'); if (on) for (const [x, y] of p.slice(3, -3)) r(c, x, y + 1, 1, 2, 'l'); });
      for (const b of g.balls) if (b.up) ball(b.x, b.y);
      if (g.tilt || held) { c.fillStyle = '#12130f99'; c.fillRect(-9, -9, W + 18, H + 18); }
      for (const b of g.balls) if (b.rail) ball(b.x, b.y);
      // The catch over the ramp: open while the run waits, shut around the ball while the owl runs.
      const [u, v] = RAIL[TOP], kept = g.balls.some(b => b.wait && b.rail), next = live && (g.lock === 2 || !g.lock && !g.multi && g.row === P.RUN - 1);
      const bars = kept ? GOLD : 'o', lid = kept ? GOLD : 'l';
      r(c, u - 9, v - 9, 2, 18, bars); r(c, u + 8, v - 9, 2, 18, bars);
      // It holds a ball for the jackpot: a sign says so, and the stock blinks for the other one.
      if (kept) { HOLD.forEach((row, j) => [...row].forEach((q, i) => { if (q === '#') r(c, 94 + i, 42 + j, 1, 1, GOLD); })); if (blink) path(c, POCKET.walls, 2, GOLD); }
      if (held || kept) { r(c, u - 9, v - 9, 19, 2, lid); r(c, u - 9, v + 8, 19, 2, lid); } else { r(c, u - 9, v - 10, 6, 2, next && blink ? 'l' : 'o'); r(c, u + 4, v - 10, 6, 2, next && blink ? 'l' : 'o'); r(c, u - 9, v + 9, 6, 2, 'o'); r(c, u + 4, v + 9, 6, 2, 'o'); }
      if (dizzy && !still) { // the glitch: slices that jump sideways
        c.setTransform(1, 0, 0, 1, 0, 0);
        for (let i = 0; i < 9; i++) { const y = (i * 47 + (time / 70 | 0) * 31) % canvas.height, h = 3 + i % 4 * 3; c.drawImage(canvas, 0, y, W, h, Math.round(Math.sin(i * 9 + time / 60) * 14 * dizzy / TILTED), y, W, h); r(c, (i * 37) % W, y, 22, 1, i % 2 ? 'h' : 'l'); }
      }
    }
    return { event, draw, shake(to) { shaken = SHAKEN; way = to; } };
  };
})(globalThis);
