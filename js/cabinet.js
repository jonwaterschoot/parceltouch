/* Draws the pinball table, js/pinball.js: 180 by 280 pixels, in the colours of the game. Also for the screen in the playground.
   event(e) gets everything the rules report, for lights and the shaking. Knows no points, texts or sounds. */
(function (root) {
  const PT = root.PT = root.PT || {}, C = PT.art.colours, P = PT.PINBALL, { W, H, R } = P;
  const KINDS = ['t', 'b', 'd'], LABELS = ['h', 'o', 'l']; // the heads on the bumpers, and the colours of the three labels
  const TILTED = 900, SHAKEN = 320; // milliseconds
  const r = (c, x, y, w, h, k) => { c.fillStyle = C[k]; c.fillRect(Math.round(x), Math.round(y), w, h); };
  function disc(c, x, y, R, k) { for (let j = -R; j <= R; j++) { const w = Math.round(Math.sqrt(Math.max(0, R * R + R * 0.7 - j * j))); r(c, x - w, y + j, w * 2 + 1, 1, k); } }
  function line(c, a, b, thick, k) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); for (let i = 0; i <= n; i++) r(c, a[0] + (b[0] - a[0]) * i / n - thick / 2, a[1] + (b[1] - a[1]) * i / n - thick / 2, thick, thick, k); }
  const path = (c, points, thick, k) => { for (let i = 1; i < points.length; i++) line(c, points[i - 1], points[i], thick, k); };
  const sheet = fn => { const s = Object.assign(document.createElement('canvas'), { width: W, height: H }); fn(s.getContext('2d')); return s; };
  const mirror = ([x, y]) => [167 - x, y];
  const { RAMP, RAIL } = P, side = (i, d) => { const [a, b] = [RAIL[Math.max(0, i - 3)], RAIL[Math.min(RAIL.length - 1, i + 3)]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [RAIL[i][0] - (b[1] - a[1]) / l * d, RAIL[i][1] + (b[0] - a[0]) / l * d]; };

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
    for (let y = 98; y < 134; y++) { const w = 10 + Math.max(0, y - 108) * 0.35; r(c, 129 - w, y, w * 2, 1, y % 6 < 2 ? 'm' : 'n'); }
    path(c, [[104, 146], [118, 108], [118, 98]], 2, 'o'); path(c, [[140, 98], [140, 108], [151, 146]], 2, 'o');
  }
  function rails(c) {
    for (let i = 12; i < RAIL.length - 4; i += 11) line(c, side(i, -5), side(i, 5), 1, 'm');
    for (const d of [-6, 6]) for (let i = 2; i < RAIL.length; i++) { const [x, y] = side(i, d); r(c, x, y, 2, 2, i % 11 < 2 ? 'l' : 'b'); }
  }
  let back = null, over = null, heads = null; // drawn once, for every table on the page
  function ready() {
    back = sheet(floor); over = sheet(rails);
    heads = KINDS.map(k => { const s = Object.assign(document.createElement('canvas'), { width: 20, height: 15 }), c = s.getContext('2d'); for (let y = 0; y < 15; y++) for (let x = 0; x < 20; x++) { const q = PT.art.head(k, x, y); if (q) r(c, x, y, 1, 1, q); } return s; });
  }

  PT.createTable = function (canvas, o = {}) {
    if (!back) ready();
    const c = canvas.getContext('2d'), still = o.still, lit = [0, 0, 0], sling = [0, 0], trail = [];
    let time = 0, shaken = 0, way = 0, dizzy = 0, flash = 0;
    function event(e) {
      if (e.type === 'bumper') lit[e.n] = 130;
      if (e.type === 'sling') sling[e.side] = 110;
      if (e.type === 'ramp' || e.type === 'bank') flash = 500;
      if (e.type === 'tilt') dizzy = TILTED;
      if (e.type === 'lane') trail.length = 0;
    }
    function ball(x, y) {
      disc(c, x, y, R, 'd'); disc(c, x, y, R - 1, 'l');
      r(c, x - 1, y + 2, 4, 1, 'b'); r(c, x + 2, y, 1, 2, 'b'); r(c, x - 2, y - 2, 1, 1, 'p');
    }
    // top: the first row of the table that shows, for a low screen.
    function draw(g, dt = 0, top = 0) {
      time += dt;
      for (const list of [lit, sling]) list.forEach((v, i) => { list[i] = Math.max(0, v - dt); });
      shaken = Math.max(0, shaken - dt); dizzy = Math.max(0, dizzy - dt); flash = Math.max(0, flash - dt);
      const w = shaken / SHAKEN, dx = still ? 0 : Math.round(Math.sin(shaken / 22) * 4 * w + way * 3 * w), dy = still || way ? 0 : Math.round(-4 * w), blink = still || Math.floor(time / 260) % 2;
      c.setTransform(1, 0, 0, 1, 0, 0);
      r(c, 0, 0, canvas.width, canvas.height, 'd');
      c.translate(dx, dy - Math.round(top));
      c.drawImage(back, 0, 0);
      const live = !g.tilt;
      P.TARGETS.forEach((t, i) => { const down = g.targets[i], [x, y] = t.a; r(c, 5, y, down ? 2 : 5, 13, down ? 'm' : LABELS[i]); if (!down) { r(c, 5, y + 12, 5, 1, 'd'); r(c, 9, y, 1, 13, 'b'); } disc(c, 16, y + 6, 1, down && live ? LABELS[i] : 'm'); });
      for (let i = 0; i < 3; i++) { // ramps in a row, and the arrow that asks for the next
        const y = 164 - i * 8, on = live && (g.row > i || flash > 0 && blink), next = live && g.row === i && g.phase !== 'ready' && blink;
        for (let j = 0; j < 4; j++) r(c, 129 - j - (i ? 0 : 0) + (164 - y) * -0.02, y + j, j * 2 + 1, 1, on ? 'o' : next ? 'h' : 'm');
      }
      P.BUMPERS.forEach((b, i) => { const on = lit[i] > 0; disc(c, b.x, b.y, b.r, on ? 'l' : 'b'); disc(c, b.x, b.y, b.r - 1, on ? 'o' : 'd'); c.drawImage(heads[i], b.x - 8, b.y - 6, 16, 12); });
      sling.forEach((v, i) => { const [a, , b] = P.SLING.map(i ? mirror : p => p); line(c, a, b, v ? 3 : 2, v ? 'l' : 'o'); });
      if (g.gate) line(c, [163, 84], [175, 74], 2, 'o');
      // The plunger, pulled down by how long you hold.
      const y = P.LANE.y + R + 2 + g.plunger * 8 * (g.pulled ? 1 : 0);
      r(c, 165, y, 9, 2, 'l'); for (let i = 0; i < 4; i++) r(c, 167, y + 3 + i * 3, 5, 1, 'b');
      P.FLIPPERS.forEach((f, i) => {
        const a = g.flips[i], n = P.LONG;
        for (let d = 0; d <= n; d++) { const q = Math.round(3.6 - d / n * 1.2); disc(c, f.x + Math.cos(a) * d * f.way, f.y + Math.sin(a) * d, q, 'd'); }
        for (let d = 0; d <= n; d++) { const q = Math.round(2.8 - d / n * 1.2); disc(c, f.x + Math.cos(a) * d * f.way, f.y + Math.sin(a) * d, q, live ? 'o' : 'm'); }
        disc(c, f.x, f.y, 1, 'l');
      });
      const shows = !['ready', 'over', 'gone'].includes(g.phase), high = g.rail || g.phase === 'hop';
      if (shows && !still) { trail.push([g.x, g.y]); if (trail.length > 6) trail.shift(); if (g.phase === 'play') trail.forEach(([x, y], i) => { if (i % 2) r(c, x - 1, y - 1, 2, 2, 'b'); }); }
      if (shows && !high) ball(g.x, g.y + (g.pulled ? g.plunger * 8 : 0));
      c.drawImage(over, 0, 0);
      if (shows && high) ball(g.x, g.y);
      if (g.tilt || g.phase === 'hop') { c.fillStyle = '#12130f99'; c.fillRect(-9, -9, W + 18, H + 18); }
      if (dizzy && !still) { // the glitch: slices that jump sideways
        c.setTransform(1, 0, 0, 1, 0, 0);
        for (let i = 0; i < 9; i++) { const y = (i * 47 + (time / 70 | 0) * 31) % canvas.height, h = 3 + i % 4 * 3; c.drawImage(canvas, 0, y, W, h, Math.round(Math.sin(i * 9 + time / 60) * 14 * dizzy / TILTED), y, W, h); r(c, (i * 37) % W, y, 22, 1, i % 2 ? 'h' : 'l'); }
      }
    }
    return { event, draw, shake(to) { shaken = SHAKEN; way = to; } };
  };
})(globalThis);
