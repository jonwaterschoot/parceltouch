/* Draws the Simple Touch as a 100 by 162 pixel picture and tells which pad is where.
   Places come from the board itself: P pads, S knobs, faders and switches. No game logic in here. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const W = 100, H = 162;
  const PADS = [
    [18,93, 29,92, 33,96, 41,97, 48,113, 37,114, 33,112, 24,113, 20,115, 17,108],
    [42,96, 58,96, 60,104, 52,113, 47,110],
    [60,97, 69,92, 77,105, 82,116, 73,113, 66,112, 60,115],
    [0,123, 12,122, 17,117, 16,130, 19,146, 8,153, 0,158],
    [18,118, 24,114, 33,114, 39,117, 40,130, 39,141, 29,143, 20,147, 17,133],
    [41,115, 49,115, 56,122, 56,136, 54,162, 48,162, 44,145, 41,141],
    [58,122, 62,116, 68,113, 77,117, 85,125, 84,146, 76,147, 69,144, 58,143],
    [87,124, 100,118, 100,158, 92,153, 86,147],
    [10,155, 20,149, 30,145, 41,143, 44,148, 47,162, 12,162],
    [57,145, 68,146, 76,149, 85,148, 90,154, 88,162, 56,162],
    [31,3, 46,3, 45,13, 36,14, 31,10],
    [54,3, 69,3, 69,10, 64,14, 55,13],
  ];
  const inside = (p, x, y) => {
    let hit = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
      if (p[i + 1] > y !== p[j + 1] > y && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
    return hit;
  };
  // Pad number per pixel, or -1.
  const map = new Int8Array(W * H).fill(-1);
  PADS.forEach((p, n) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inside(p, x + 0.5, y + 0.5)) map[y * W + x] = n; });
  const middle = PADS.map(p => [0, 1].map(k => p.filter((_, i) => i % 2 === k).reduce((a, b) => a + b) / (p.length / 2)));

  // Fill, grain and edge colour of a pad, by state.
  const LOOK = { off: 'dnn', idle: 'nmo', hint: 'nml', done: 'nmg', held: 'oho', hit: 'lbl' };

  PT.board = {
    W, H, middle,
    knobs: [[20, 79], [20, 58], [39, 58], [60, 58], [79, 58], [79, 79]], // S30 to S35
    faders: [[6, 50, 90], [93, 50, 90]], // S36, S37: x, top, bottom
    switches: [[37, 106], [56, 114]], // S09/S10, S07/S08
    padAt: (x, y) => map[Math.floor(y) * W + Math.floor(x)] ?? -1,
    // s: pads (12 states), pots (8 values from 0 to 1), switches (2 positions from 0 to 2), on (connected)
    draw(canvas, s) {
      const c = canvas.getContext('2d'), C = PT.art.colours;
      const r = (x, y, w, h, k) => { c.fillStyle = C[k]; c.fillRect(Math.round(x), Math.round(y), w, h); };
      r(0, 0, W, H, 'd');
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const n = map[y * W + x];
        if (n < 0) { // etched triangles beside the pads
          if (y > 91 && y < 124 && (x < 17 && x < y - 84 || x > 82 && 100 - x < y - 84) && (x + (x < 50 ? y : -y)) % 3 === 0) r(x, y, 1, 1, 'b');
          continue;
        }
        const [fill, grain, edge] = LOOK[s.pads[n]], [mx, my] = middle[n];
        const rim = [n !== map[y * W + x - 1] || !x, n !== map[y * W + x + 1] || x === W - 1, n !== map[y * W - W + x], n !== map[y * W + W + x]].some(Boolean);
        const ring = Math.hypot((x - mx) * 0.8 + 5, y - my + 9) + 1.4 * Math.sin((x + y * 0.6 + n * 9) / 4);
        r(x, y, 1, 1, rim ? edge : ring % 4 < 1.3 ? grain : fill);
      }
      for (const y of [20, 38]) { r(2, y - 4, 8, 8, 'b'); r(4, y - 2, 4, 4, 'd'); } // audio in and out
      r(13, 18, 75, 24, 'm'); r(14, 19, 73, 22, 'n'); // the Daisy
      for (let x = 16; x < 86; x += 3) { r(x, 20, 1, 1, 'o'); r(x, 39, 1, 1, 'o'); }
      r(44, 25, 12, 10, 'd'); r(84, 27, 5, 6, 'b'); r(66, 28, 3, 3, s.on ? 'h' : 'm');
      for (let y = 73; y < 92; y += 3) for (let x = 33; x < 68; x += 3) r(x, y, 1, 1, 'm');
      this.knobs.forEach(([x, y], i) => {
        for (let b = -6; b < 6; b++) { const w = Math.round(Math.sqrt(36 - (b + 0.5) ** 2)); r(x - w, y + b, w * 2, 1, b > 3 ? 'm' : 'b'); }
        const a = (s.pots[i] * 270 - 135) * Math.PI / 180;
        for (let d = 1; d < 6; d++) r(x - 1 + Math.sin(a) * d, y - 1 - Math.cos(a) * d, 2, 2, 'd');
      });
      this.faders.forEach(([x, top, bottom], i) => {
        r(x - 1, top, 2, bottom - top, 'm');
        const y = bottom - s.pots[6 + i] * (bottom - top);
        r(x - 5, y - 3, 10, 6, 'b'); r(x - 5, y - 1, 10, 2, 'l');
      });
      this.switches.forEach(([x, y], i) => { r(x - 4, y - 7, 8, 14, 'b'); r(x - 3, y - 6, 6, 12, 'd'); r(x - 2, y - 5 + s.switches[i] * 3, 4, 4, 'l'); });
    },
  };
})(globalThis);
