/* The ending: the front door, the artist's studio behind it, and the instruments that come out of the parcel.
   Draws only. js/view.js decides what happens when, js/game.js what was unwrapped.
   Pictures are 180 pixels high and any width. Everything that matters stays within 66 pixels of the middle. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const H = 180, FLOOR = 126, BENCH = 98;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const part = (t, a, b) => clamp((t - a) / (b - a)); // how far t is on the way from a to b
  // A pen that takes the colour letters of js/art.js, or a mix of two.
  const pen = c => { const x = c.getContext('2d'), C = PT.art.colours; return (a, b, w, h, k) => { x.fillStyle = C[k] || k; x.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }; };
  const mix = (a, b, u) => '#' + [1, 3, 5].map(i => Math.round([a, b].map(k => parseInt((PT.art.colours[k] || k).slice(i, i + 2), 16)).reduce((p, q) => p + (q - p) * u)).toString(16).padStart(2, '0')).join('');
  const grid = (r, rows, x, y, map = {}) => rows.forEach((q, j) => [...q].forEach((k, i) => { if (k !== '.') r(x + i, y + j, 1, 1, map[k] || k); }));
  function disc(r, x, y, R, k, hole = 0) {
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const d = i * i + j * j; if (d <= R * R + R * 0.6 && d >= hole * hole) r(x + i, y + j, 1, 1, k); }
  }
  // A hanging patch cable.
  function cable(r, x1, y1, x2, y2, sag, k) {
    const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) + Math.abs(sag) * 2);
    for (let i = 0; i <= n; i++) { const u = i / n; r(x1 + (x2 - x1) * u, y1 + (y2 - y1) * u + Math.sin(u * Math.PI) * sag, 1, 1, k); }
  }

  /* The instruments. x is the left, y the bottom of the case. s: walk (legs move), eyes, lit (it plays), T (time). */
  const looks = [
    { id: 'audrey', draw(r, x, y, s) {
      box(r, x, y, this.w, this.h);
      const ring = (a, b, R, k) => { const n = R * 8; for (let i = 0; i < n; i++) { const u = i / n * Math.PI * 2, c = k(i / n); if (c) r(x + a + Math.cos(u) * R, y + b + Math.sin(u) * R, 1, 1, c); } };
      const turn = s.lit ? s.T / 9 : 0;
      ring(12, 11, 7, () => 'm'); // the big Feed dial, with light running between its rings
      ring(12, 11, 5.4, u => (u + turn) % 0.5 < 0.32 ? 'h' : 'm');
      ring(12, 11, 3.8, u => (u + 1 - turn % 1) % 0.5 < 0.25 ? 'o' : 'm');
      ring(24, 19, 4.6, u => u * 24 % 3 < 2 ? 'm' : ''); // Body
      ring(34, 11, 3.6, u => u * 20 % 2 < 1 ? 'm' : ''); // tape delay
      for (const [a, b] of [[12, 11], [5, 20], [24, 19], [42, 20]]) { disc(r, x + a, y + b, 2, 'b'); r(x + a, y + b - 2, 1, 2, 'l'); }
      for (const [a, b] of [[2, 5], [18, 3], [24, 3], [30, 3], [43, 3], [36, 7], [30, 11], [36, 14]]) { r(x + a, y + b, 2, 2, 'b'); r(x + a, y + b, 1, 1, 'l'); }
      for (let i = 0; i < 5; i++) r(x + 42 + (i >> 1), y + 10 + i, 1, 1, 'm'); // the Decay fader stands at an angle
      r(x + 41 + (s.lit ? s.T % 4 >> 1 : 0), y + (s.lit ? 10 + s.T % 4 : 11), 3, 1, 'l');
      r(x + 21, y + 11, 7, 2, 'p'); r(x + 24, y + 10, 1, 1, 'h'); r(x + 23, y + 11, 3, 2, 'h'); // the name, with its drop
      [5, 11, 17, 31, 37, 43].forEach((a, i) => { // six of the eight touch plates, each with a light
        const on = s.lit && (s.T >> 1) % 6 === i;
        r(x + a - 1, y + 24, 2, 2, on ? 'l' : i % 3 ? 'o' : 'h'); r(x + a + 1, y + 26, 1, 1, 'p'); r(x + a - 2, y + 23, 1, 1, 'p');
      });
      r(x + 2, y + 13, 1, 2, 'l'); r(x + 2, y + 10, 1, 1, 'p'); r(x + 2, y + 17, 1, 1, 'p'); // the other two, up and down
    } },
    { id: 'touch', draw(r, x, y, s) {
      const B = PT.board, on = s.lit ? (s.T >> 1) * 7 % 10 : -1;
      box(r, x, y, this.w, this.h);
      for (let j = 23; j < 39; j++) for (let i = 1; i < 24; i++) { // the pads, from the real outlines
        const n = B.padAt(i * 4 + 2, j * 4 + 1);
        if (n >= 0 && n === B.padAt(i * 4 + 6, j * 4 + 1) && n === B.padAt(i * 4 + 2, Math.min(159, j * 4 + 5))) r(x + i, y + j, 1, 1, n === on ? 'l' : 'o');
      }
      B.knobs.forEach(([a, b]) => knob(r, x + a / 4 - 1, y + b / 4 - 1));
      B.faders.forEach(([a, top, low], i) => { r(x + clamp(a / 4, 2, 22), y + top / 4, 1, (low - top) / 4, 'm'); r(x + clamp(a / 4, 2, 22) - 1, y + top / 4 + (s.lit ? (s.T + i * 3) % 6 : 3), 3, 2, 'l'); });
      r(x + 16, y + 3, 7, 5, 'g'); r(x + 18, y + 4, 2, 2, 'd'); r(x + 22, y + 5, 1, 1, s.lit ? 'h' : 'l'); // the Daisy
      r(x + 3, y + 3, 2, 2, 'b'); r(x + 3, y + 7, 2, 2, 'b');
    } },
    { id: 'spotykach', draw(r, x, y, s) {
      box(r, x, y, this.w, this.h);
      [10, 31].forEach((a, n) => { // two rings of light around the big knobs
        for (let i = 0; i < 16; i++) { const u = i / 16 * Math.PI * 2; r(x + a + Math.cos(u) * 5.4, y + 9 + Math.sin(u) * 5.4, 1, 1, s.lit ? ((i + (n ? -s.T : s.T) + 64) % 8 < 3 ? 'l' : 'o') : 'o'); }
        disc(r, x + a, y + 9, 2, 'b'); r(x + a, y + 7, 1, 2, 'd');
      });
      knob(r, x + 19, y + 3); knob(r, x + 19, y + 8); r(x + 18, y + 14, 5, 1, 'b'); r(x + 2, y + 2, 2, 2, 'l'); r(x + 38, y + 2, 2, 2, 'l');
      const tape = [['ll.l', '.ll.', 'l.ll', '.ll.', 'll.l'], ['.lll', 'll..', '.ll.', '..ll', 'lll.']]; // pads like spliced tape
      for (let i = 0; i < 8; i++) grid(r, tape[i % 2], x + 2 + i * 5, y + 18, { l: s.lit && (s.T >> 1) % 8 === i ? 'l' : 'p' });
    } },
    { id: 'kit', draw(r, x, y, s) {
      r(x, y, 28, 19, 'g'); r(x, y + 18, 28, 1, 'm'); r(x, y, 28, 1, 'm');
      for (const [a, b] of [[1, 1], [26, 1], [1, 16], [26, 16]]) r(x + a, y + b, 1, 1, 'd');
      for (let i = 0; i < 7; i++) { r(x + 4 + i * 2, y + 3, 1, 1, 'l'); r(x + 4 + i * 2, y + 8, 1, 1, 'l'); }
      r(x + 3, y + 4, 15, 4, 'd'); r(x + 5, y + 5, 3, 1, 'b'); // the chip
      r(x + 21, y + 3, 4, 4, 'h'); r(x + 22, y + 4, 1, 1, s.lit && s.T % 4 < 2 ? 'l' : 'p');
      r(x + 20, y + 9, 5, 1, 'm'); knob(r, x + 4, y + 11); knob(r, x + 10, y + 11); r(x + 16, y + 11, 8, 4, 'o'); r(x + 17, y + 12, 6, 1, 'd');
    } },
    { id: 'guitar', draw(r, x, y, s) {
      r(x + 8, y, 5, 7, 'l'); for (let i = 0; i < 3; i++) r(x + 6, y + 1 + i * 2, 2, 1, 'b'); // head and pegs
      r(x + 9, y + 7, 3, 28, 'b'); for (let i = 0; i < 6; i++) r(x + 9, y + 10 + i * 4, 3, 1, 'd');
      grid(r, ['..hh.........hh...', '.hhhh.......hhhh..', '.hhhhh.....hhhhh..', '.hhhhhh...hhhhhh..', '..hhhhhhhhhhhhh...', '..hhhhhhhhhhhhh...', '...hhhhhhhhhhh....', '...hhhhhhhhhhh....', '...hhhhhhhhhhh....', '..hhhhhhhhhhhhh...', '..hhhhhhhhhhhhhh..', '.hhhhhhhhhhhhhhhh.', '.hhhhhhhhhhhhhhhh.', 'hhhhhhhhhhhhhhhhhh', 'hhhhhhhhhhhhhhhhhh', 'hhhhhhhhhhhhhhhhhh', '.hhhhhhhhhhhhhhhh.', '.hhhhhhhhhhhhhhhh.', '..hhhhhhhhhhhhhh..', '....hhhhhhhhhh....'], x + 1, y + 32);
      r(x + 9, y + 32, 3, 5, 'b'); r(x + 7, y + 39, 7, 2, 'd'); r(x + 7, y + 43, 7, 2, 'd'); r(x + 7, y + 48, 7, 1, 'l'); r(x + 15, y + 46, 1, 1, 'l'); r(x + 16, y + 49, 1, 1, 'l');
      for (let i = 0; i < 2; i++) r(x + 9 + i * 2 + (s.lit && s.T % 2 ? 1 : 0), y + 7, 1, 41, 'l'); // strings
    } },
    { id: 'rhythm', draw(r, x, y, s) {
      box(r, x, y, this.w, this.h);
      for (let i = 0; i < 4; i++) knob(r, x + 3 + i * 5, y + 3);
      r(x + 24, y + 3, 7, 4, 'h'); r(x + 25 + (s.lit ? s.T % 5 : 1), y + 4, 1, 2, 'l');
      for (let i = 0; i < 10; i++) r(x + 2 + i * 3, y + 9, 2, 4, s.lit && s.T % 10 === i ? 'l' : i % 4 ? i % 2 ? 'p' : 'b' : 'o');
    } },
    { id: 'drums', draw(r, x, y, s) { // four rubber pads, and a row of steps below them
      box(r, x, y, this.w, this.h);
      ['h', 'o', 'p', 'g'].forEach((k, i) => { const on = s.lit && (s.T >> 1) % 4 === i; r(x + 3 + i * 8, y + 3, 6, 6, on ? 'l' : k); r(x + 4 + i * 8, y + 4, 2, 1, 'l'); });
      knob(r, x + 36, y + 3); knob(r, x + 40, y + 3); r(x + 36, y + 7, 6, 2, 'm'); r(x + 36 + (s.lit ? s.T % 5 : 2), y + 7, 1, 2, 'l');
      for (let i = 0; i < 13; i++) r(x + 3 + i * 3, y + 12, 2, 3, s.lit && s.T % 13 === i ? 'l' : i % 4 ? 'm' : 'o');
    } },
  ];
  const gifts = looks.map((x, n) => ({ ...PT.collection.kinds[n], ...x }));
  // The loose parts that follow the DIY kit out of the parcel: resistor, capacitor, lamp, knob.
  const parts = [['.bb.oohoo.bb.', '....oohoo....'], ['.hhh.', '.hhh.', '.hhh.', '.b.b.', '.b.b.'], ['.oo.', 'oloo', 'oooo', '.b.b', '.b.b'], ['.ll.', 'blbb', 'bbbb', '.bb.']];
  const box = (r, x, y, w, h) => { r(x, y, w, h, 'b'); r(x + 1, y + 1, w - 2, h - 2, 'd'); };
  const knob = (r, x, y) => { r(x, y, 3, 3, 'b'); r(x + 1, y, 1, 1, 'l'); };

  function gift(r, n, x, y, s = {}) {
    const g = gifts[n], top = y - g.h - (s.walk || s.eyes ? 4 : 0), step = s.walk ? s.T % 2 : 0;
    if (s.walk || s.eyes) { // legs under the case, eyes on top
      const l = x + g.w * 0.25 | 0, q = x + g.w * 0.7 | 0;
      r(l, y - 5, 2, 4 - step, 'b'); r(l - 2, y - 1 - step, 4, 1, 'b');
      r(q, y - 5, 2, 3 + step, 'b'); r(q, y - 2 + step, 4, 1, 'b');
    }
    g.draw(r, x, top, { T: s.T || 0, lit: s.lit });
    if (s.eyes) for (const a of [0.3, 0.62]) { const e = x + g.w * a | 0; r(e, top - 4, 5, 5, 'l'); if (s.T % 24 < 22) r(e + 2, top - 2, 2, 2, 'd'); else r(e, top - 4, 5, 3, 'b'); }
  }

  // The owl, 20 by 25: feather tufts, brush marks.
  const OWL = ['l..l............l..l', 'll.ll..........ll.ll', '.llllll.l..l.llllll.', '..lllllllllllllllll.', '..lldddllllldddlll..', '..ldllldllldllldll..', '..ldlddldoldlddldl..', '..ldlddldoldlddldl..', '..ldllldlolldllldl..', '..lldddllollldddll..', '...llllllllllllll...', '..lllldllllldlllll..', '.lllldlldlldlldllll.', '.lldllllldlllllldll.', 'llldlldllllldlldllll', 'lldlllldlldllllldlll', 'lldlldllllllldlldlll', 'lllllllldlldlllllll.', '.lldllldllllldllldl.', '..llllllldlllllllll.', '...lllllllllllllll..', '....llllllllllll....', '.....oo......oo.....', '.....oo......oo.....', '....oooo....oooo....'];
  const owl = (r, x, y) => grid(r, OWL, x, y - 25);

  // A tree or a brain on a small body, 20 by 38. y is the floor.
  function resident(r, kind, x, y, s) {
    const top = y - 38 + (s.bob ? 1 : 0);
    r(x + 6, y - 9, 3, 8, 'b'); r(x + 11, y - 9, 3, 8, 'b'); r(x + 4, y - 2, 5, 2, 'b'); r(x + 11, y - 2, 5, 2, 'b');
    for (let j = 0; j < 14; j++) { const w = 4 + j * 0.28 | 0; r(x + 10 - w, top + 15 + j, w * 2, 1, 'b'); r(x + 9 + w, top + 15 + j, 1, 1, 'm'); }
    for (const [a, side] of [[x + 3, 0], [x + 15, 1]]) { const up = s.cheer && (s.T >> 1) % 2 === side; r(a, top + (up ? 9 : 16), 2, 10, 'b'); }
    for (let j = 0; j < 15; j++) for (let i = 0; i < 20; i++) { const k = PT.art.head(kind, i, j); if (k) r(x + i, top + j, 1, 1, k); }
    const e = top + (kind === 't' ? 9 : 6), look = s.look || 0;
    for (const a of [4, 12]) { r(x + a, e, 4, 4, 'l'); if (s.T % 40 > 1) r(x + a + 1 + look, e + 1, 2, 2, 'd'); }
  }

  // The parcel, 44 by 32. shut is 1 with tape, 0 with the flaps open.
  const PW = 44, PH = 32;
  function parcel(r, x, y, s) {
    const top = y - PH;
    if (s.open) { // back flap and the dark inside
      r(x + 3, top - 6, PW - 6, 6, 'm'); r(x + 2, top - 1, PW - 4, 5, 'd');
      for (let i = 4; i < PW - 5; i++) r(x + i, top - (i * 7 % 3), 1, 4, i % 3 ? 'l' : 'p'); // packing paper
    }
    r(x, top + 2, PW, PH - 2, 'b');
    for (let j = 2; j < PH; j++) for (let i = PW - 9; i < PW; i++) if ((i + j) % 2) r(x + i, top + j, 1, 1, 'm');
    r(x, y - 1, PW, 1, 'm');
    if (s.open) { for (let i = 0; i < 9; i++) { r(x - 1 - i, top + 2 + i * 0.7, 2, 3, 'b'); r(x + PW - 1 + i, top + 2 + i * 0.7, 2, 3, 'm'); } }
    else r(x - 1, top, PW + 2, 5, 'b'), r(x - 1, top + 5, PW + 2, 1, 'm');
    const tape = PH * (1 - s.peel);
    if (tape > 0) { r(x + 19, top + PH - tape, 6, tape, 'o'); if (s.peel > 0) { r(x + 16, top + PH - tape - 2, 12, 3, 'o'); r(x + 26, top + PH - tape - 5, 3, 4, 'o'); } }
    r(x + 4, top + 11, 13, 10, 'l');
    grid(r, ['.hh.hh.', 'hhhhhhh', '.hhhhh.', '..hhh..', '...h...'], x + 7, top + 13);
    r(x + 29, top + 12, 9, 1, 'd'); r(x + 29, top + 15, 7, 1, 'd'); r(x + 29, top + 18, 9, 1, 'd');
  }

  // Wedges of foam, 14 by 14, turned one way or the other.
  const foam = (r, x, y, turn) => { r(x, y, 13, 13, 'd'); for (let i = 0; i < 4; i++) { const k = i * 3 + 1; if (turn) { r(x + k, y + 1, 2, 11, 'm'); r(x + k, y + 1, 1, 11, 'g'); } else { r(x + 1, y + k, 11, 2, 'm'); r(x + 1, y + k, 11, 1, 'g'); } } };

  /* The world outside, one for all windows: it is drawn as wide as the room, below the picture of the room, whose windows are holes.
     So there is one moon, and what leaves one window comes by in the next. All of it follows from T, in steps of 120 ms. */
  const DAY = 2000; // steps in a day and a night: 4 minutes
  const SKY = [[0, 'd'], [0.4, 'd'], [0.45, '#5a3a35'], [0.49, '#d99a78'], [0.55, '#c9cfa6'], [0.88, '#c9cfa6'], [0.93, '#e0905a'], [0.97, '#5a3032'], [1, 'd']];
  const chance = n => { let h = Math.imul(n + 7, 2654435761); h = Math.imul(h ^ h >>> 15, 2246822519); return ((h ^ h >>> 13) >>> 0) / 2 ** 32; }; // the same number for the same n
  function outside(r, W, T, views, cheer) {
    const m = W >> 1, u = (T / DAY + 0.17) % 1, at = SKY.findIndex(([a]) => a > u), [a0, k0] = SKY[at - 1], [a1, k1] = SKY[at];
    const sky = mix(k0, k1, Math.round((u - a0) / (a1 - a0) * 8) / 8), bright = clamp(Math.min((u - 0.42) / 0.1, (0.98 - u) / 0.1)), ground = mix('m', 'g', bright * 0.45);
    r(0, 0, W, 80, sky);
    if (bright < 0.4) for (let i = 0; i < W / 5; i++) r(i * 47 % W, 14 + i * 29 % 30, 1, 1, i % 3 ? 'b' : (i + (T >> 3)) % 9 ? 'l' : 'b');
    const across = (from, to) => { const v = (u - from) / (to - from); return [m + (v - 0.5) * W, 30 - Math.sin(v * Math.PI) * 8]; };
    if (u < 0.43) { const [x, y] = across(0, 0.43); disc(r, x | 0, y | 0, 4, 'l'); disc(r, (x | 0) - 2, (y | 0) - 1, 3, sky); }
    else if (u > 0.47 && u < 0.95) { const [x, y] = across(0.47, 0.95); disc(r, x | 0, y | 0, 5, 'o'); disc(r, x | 0, y | 0, 3, 'l'); }
    if (bright) for (let i = 0; i < W / 110; i++) { const x = (i * 131 + T / 6) % (W + 40) - 30, y = 19 + i * 7 % 13, k = mix(sky, 'l', bright * 0.7); r(x, y, 20, 3, k); r(x + 4, y - 2, 9, 2, k); r(x + 3, y + 3, 12, 1, k); }
    const far = mix(sky, 'g', 0.4); // hills
    for (let x = 0; x < W; x += 2) { const h = 8 + Math.sin(x / 23) * 3 + Math.sin(x / 9 + 1) * 1.5; r(x, 54 - h, 2, h + 4, far); }

    // An owl with a parcel, now and then.
    const fly = T % 700 * 2 - 500, fy = 24 + Math.sin(fly / 17) * 3, up = T % 4 < 2;
    if (fly > -20 && fly < W + 20) { r(fly, fy, 9, 5, 'l'); r(fly + 7, fy - 2, 5, 5, 'l'); r(fly + 10, fy - 1, 1, 1, 'd'); r(fly + 12, fy, 1, 1, 'o'); r(fly + 1, fy + (up ? -5 : 4), 5, 5, 'b'); r(fly + 2, fy + 8, 8, 6, 'b'); r(fly + 5, fy + 8, 2, 6, 'o'); r(fly + 3, fy + 5, 1, 3, 'b'); }
    // The road, with a van, a car or a truck on it. Lamps on at night.
    r(0, 52, W, 7, mix('n', 'b', bright * 0.4)); r(0, 58, W, 20, ground);
    const n = Math.floor(T / 260), east = chance(n) < 0.5, gone = T % 260 * 5 - 60, kind = Math.floor(chance(n + 99) * 3);
    if (gone < W + 60) {
      const L = [26, 20, 36][kind], x0 = east ? gone : W - gone, y = 56, dark = bright < 0.5, paint = 'hog'[Math.floor(chance(n + 31) * 3)];
      const p = (a, b, w, h, k) => r(east ? x0 + a : x0 + L - a - w, y + b, w, h, k); // drawn driving to the right
      if (kind === 0) { p(0, -13, 19, 11, 'l'); p(19, -9, 7, 7, 'l'); p(20, -8, 4, 3, 'd'); p(6, -10, 5, 2, 'h'); p(7, -8, 3, 2, 'h'); p(8, -6, 1, 1, 'h'); }
      if (kind === 1) { p(0, -6, 20, 4, paint); p(4, -10, 11, 4, paint); p(5, -9, 4, 3, 'd'); p(10, -9, 4, 3, 'd'); }
      if (kind === 2) { p(0, -15, 26, 13, 'b'); p(2, -13, 22, 1, 'm'); p(2, -9, 22, 1, 'm'); p(28, -11, 8, 9, paint); p(31, -10, 4, 4, 'd'); p(26, -4, 3, 2, 'd'); }
      for (const a of [4, L - 7]) { p(a - 1, -3, 5, 4, 'd'); p(a, -2, 3, 2, 'b'); }
      p(L - 1, -5, 1, 2, dark ? 'l' : 'o'); p(0, -5, 1, 2, 'h');
      if (dark) for (let i = 0; i < 12; i++) p(L + i, -5 + (i >> 3), 1, 2 + (i >> 2), i % 2 ? 'o' : ground);
    }
    for (let i = 0, x = m % 34 - 34; x < W + 20; x += 34, i++) { // trees and drops along the hedge
      const c = chance(i), b = 66;
      if (c < 0.7) { const h = 12 + c * 14 | 0; for (let y = 0; y < h; y++) { const w = 1 + y * 0.34 | 0; r(x - w, b - h + y, w * 2, 1, y % 4 === 3 ? 'n' : 'g'); } }
      else for (let y = 0; y < 9; y++) { const w = y < 5 ? Math.ceil(y * 0.5) : Math.ceil((9 - y) * 0.7 + 0.6); r(x - w, b - 9 + y, w * 2, 1, 'h'); }
    }
    // Somebody out for a walk. They stop at some of the windows and look in.
    const LEG = W + 60, STAY = 45, turn = LEG + views.length * STAY + 60, k = Math.floor(T / turn), right = chance(k + 5) < 0.5;
    const stops = views.map(v => Math.round(v.x + v.w / 2)).map(x => right ? x + 30 : W - x + 30).sort((a, b) => a - b).filter((_, i) => chance(k * 31 + i) < 0.6);
    let left = T % turn, looks = false;
    let way = left;
    for (const s of stops) { if (left <= s) break; if (left < s + STAY) { way = s; looks = true; break; } left -= STAY; way = left; }
    if (way < LEG) resident(r, 'tbdp'[Math.floor(chance(k + 50) * 4)], (right ? way - 30 : W + 30 - way) - 10, 73, { T, bob: looks ? cheer && T % 4 < 2 : T % 4 < 2, cheer: looks && cheer, look: looks ? 0 : right ? 1 : -1 });
  }
  // A window's glass: a hole in the picture of the room, for the world outside.
  const glass = (c, x, y, w, h) => c.getContext('2d').clearRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));

  // What lies in front of the workbench. rug is an id from PT.DECOR, or none for the one that was there.
  function carpet(r, m, rug) {
    const half = y => 54 + (y + 17) * 0.35; // of a square one, wider towards you
    const square = f => { for (let y = -17; y <= 17; y++) { const w = Math.round(half(y)); for (let x = -w; x < w; x++) r(m + x, 158 + y, 1, 1, f(x / w, (y + 17) / 34, x, y)); } };
    if (rug === 'carpet-check') return square((u, v, x, y) => Math.abs(u) > 0.95 || Math.abs(y) > 15 ? 'h' : (Math.floor(u * 6 + 12) + Math.floor(v * 4)) % 2 ? 'l' : 'd');
    if (rug === 'carpet-keys') return square((u, v) => { // a keyboard: 14 white keys, and black ones between them
      const key = (u + 1) * 7, n = Math.floor(key + 0.5) % 7;
      if (v < 0.06 || v > 0.95) return 'h';
      return v < 0.6 && n !== 0 && n !== 3 && Math.abs(key - Math.round(key)) < 0.28 ? 'd' : key % 1 < 0.08 ? 'b' : 'l';
    });
    for (let y = -17; y <= 17; y++) for (let x = -66; x < 66; x++) {
      const d = Math.hypot(x / 64, y / 17), c = chance(x * 91 + y * 577);
      if (rug === 'carpet-moss') { // long hair, a ragged edge, and what grows in it
        if (d + c * 0.1 < 1.02) r(m + x, 158 + y - (c > 0.8 ? 1 : 0), 1, c > 0.6 ? 2 : 1, c < 0.22 ? 'n' : c < 0.5 ? 'm' : c > 0.96 ? 'l' : 'g');
      } else if (rug === 'carpet-brain') { // folds, and the line between the two halves
        const q = Math.sin(x / 5 + Math.sin(y / 3) * 2.2) + Math.sin(y / 2.1 + Math.sin(x / 7) * 2.4), edge = 1 + Math.sin(Math.atan2(y * 3.7, x) * 9) * 0.03;
        if (d < edge) r(m + x, 158 + y, 1, 1, d > edge - 0.07 || Math.abs(x + Math.sin(y / 3)) < 1.5 || Math.abs(q) < 0.24 ? 'h' : 'p');
      } else if (d < 1) r(m + x, 158 + y, 1, 1, d > 0.94 ? 'l' : d > 0.86 ? 'h' : d > 0.6 ? 'n' : d > 0.52 ? 'o' : d > 0.28 ? 'n' : 'h');
    }
    if (rug === 'carpet-moss') for (const [a, b] of [[-38, -4], [27, 7], [44, -5], [-12, 10]]) { r(m + a, 158 + b, 2, 3, 'l'); r(m + a - 2, 156 + b, 6, 2, 'h'); r(m + a, 156 + b, 1, 1, 'l'); }
  }

  // The steel door to the depot, in both studios. Unlike the red front door it leads to the parcels.
  const WORK = { x: -120, y: 23, w: 40, h: 103 };
  const LETTERS = { G: ['###', '#..', '#.#', '#.#', '###'], O: ['###', '#.#', '#.#', '#.#', '###'], T: ['###', '.#.', '.#.', '.#.', '.#.'], W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'], R: ['##.', '#.#', '##.', '#.#', '#.#'], K: ['#.#', '#.#', '##.', '#.#', '#.#'] };
  function workDoor(r, m) {
    const x = m + WORK.x, y = 46, text = (word, a, b, z, k) => { for (const l of word) { LETTERS[l].forEach((q, j) => [...q].forEach((c, i) => { if (c === '#') r(a + i * z, b + j * z, z, z, k); })); a += (LETTERS[l][0].length + 1) * z; } };
    r(x, WORK.y, 40, 21, 'o'); r(x + 1, WORK.y + 1, 38, 19, 'd'); // the sign
    text('GO', x + 12, WORK.y + 2, 1, 'l'); text('TO', x + 21, WORK.y + 2, 1, 'l'); text('WORK', x + 3, WORK.y + 9, 2, 'o');
    r(x, y, 40, 80, 'l'); r(x + 2, y + 2, 36, 78, 'd'); r(x + 3, y + 3, 34, 77, 'g'); r(x + 3, y + 3, 1, 77, 'l'); r(x + 36, y + 3, 1, 77, 'm');
    r(x + 9, y + 9, 22, 24, 'd'); r(x + 10, y + 10, 20, 22, 'o'); // a window on the depot, with racks and a parcel
    r(x + 10, y + 19, 20, 1, 'd'); r(x + 10, y + 29, 20, 1, 'd');
    r(x + 12, y + 14, 6, 5, 'b'); r(x + 14, y + 14, 2, 5, 'm'); r(x + 21, y + 12, 7, 7, 'h'); r(x + 24, y + 12, 1, 7, 'd'); r(x + 14, y + 22, 9, 7, 'b'); r(x + 18, y + 22, 2, 7, 'm');
    r(x + 6, y + 42, 28, 3, 'l'); r(x + 6, y + 45, 28, 1, 'm'); // push bar
    for (let j = 0; j < 12; j++) for (let i = 0; i < 34; i++) r(x + 3 + i, y + 66 + j, 1, 1, (i + j) % 10 < 5 ? 'o' : 'd'); // hazard stripes
  }

  // What stands still, drawn once for each width and look. size and decor as in js/game.js.
  const still = document.createElement('canvas');
  let drawn = '';
  let views = []; // its windows
  function room(W, size = 0, decor = {}) {
    const paint = PT.DECOR.find(d => d.tint && decor[d.id])?.tint, rug = PT.DECOR.find(d => d.group === 'carpet' && decor[d.id])?.id, look = [W, size, paint, rug, decor.panels, decor.fridge].join();
    if (drawn === look) return still;
    drawn = look;
    views = [];
    still.width = W; still.height = H;
    const r = pen(still), m = W >> 1, { SIDE, rightOf, leftOf } = PT.collection, more = Array.from({ length: size }, (_, i) => i);
    const [wall, shade, light] = paint ? [mix('n', paint, 0.32), mix('d', paint, 0.2), mix('m', paint, 0.45)] : 'ndm';
    r(0, 0, W, H, wall);
    for (let y = 0; y < FLOOR; y++) for (let x = y % 2; x < W; x += 2) { // lamplight fades to the sides
      const d = Math.hypot((x - m) * 0.8, y - 60);
      if (d > 64 && (d > 100 || (x + y * 2) % 4 === 0)) r(x, y, 1, 1, shade);
      else if (d < 34 && x % 4 === 0) r(x, y, 1, 1, light);
    }
    for (let y = FLOOR; y < H; y++) for (let x = 0; x < W; x++) { // floorboards
      const row = (y - FLOOR) / 9 | 0, seam = (y - FLOOR) % 9 === 8 || (x + row * 37 + 400 - (m % 74)) % 74 === 0;
      r(x, y, 1, 1, seam ? 'd' : (x + row * 23) % 31 < 9 && (y - FLOOR) % 9 === 3 ? 'n' : 'm');
    }
    r(0, FLOOR - 4, W, 4, 'b'); r(0, FLOOR - 1, W, 1, 'd');
    if (decor.panels) for (const [x, y, cols, rows] of [[-28, 38, 4, 4], [-201, 15, 3, 5], [195, 15, 2, 5], ...more.map(i => [rightOf(i) + 58, 15, 2, 5])])
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) foam(r, m + x + i * 14, y + j * 14, (i + j) % 2);

    const drop = (a, b, h) => { for (let y = 0; y < h; y++) { const w = y < h * 0.6 ? Math.ceil(y * 0.5) : Math.ceil((h - y) * 0.7 + 0.6); r(a - w, b - h + y, w * 2, 1, 'h'); } r(a - 1, b - h * 0.4, 1, 2, 'p'); };
    const windowAt = (x, y, w, h) => {
      r(x - 3, y - 3, w + 6, h + 6, 'b'); glass(still, x, y, w, h); views.push({ x, w });
      r(x + (w >> 1), y, 2, h, 'b'); r(x, y + (h * 0.45), w, 2, 'b'); r(x - 5, y + h + 3, w + 10, 2, 'l');
    };
    const pot = (a, b, h) => { for (let i = -3; i < 4; i++) cable(r, a, b - 8, a + i * 4, b - 8 - h + Math.abs(i) * 4, -3, 'g'), r(a + i * 4 - 1, b - 9 - h + Math.abs(i) * 4, 3, 3, 'g'); r(a - 5, b - 9, 10, 2, 'h'); r(a - 4, b - 7, 8, 7, 'h'); };
    windowAt(m - 62, 12, 27, 42);
    // Pegs with patch cables, and the shelf for the kit.
    r(m + 34, 14, 30, 2, 'b');
    [['h', 12], ['g', 7], ['o', 14], ['p', 9]].forEach(([k, s], i) => { cable(r, m + 36 + i * 7, 16, m + 40 + i * 7, 16, s, k); r(m + 36 + i * 7, 14, 1, 4, 'l'); });
    r(m + 32, 52, 34, 3, 'b'); r(m + 32, 55, 34, 1, 'd');

    // Workbench, with what lives under it.
    r(m - 68, BENCH, 136, 4, 'b'); r(m - 68, BENCH + 4, 136, 2, 'd'); for (const a of [-65, 61]) r(m + a, BENCH + 6, 4, 28, 'b');
    r(m - 58, 110, 24, 20, 'd'); r(m - 58, 110, 24, 1, 'b'); disc(r, m - 46, 121, 7, 'b', 5); disc(r, m - 46, 121, 2, 'b'); // a small amplifier
    for (let i = 0; i < 4; i++) r(m - 55 + i * 4, 112, 2, 1, 'o');
    r(m + 30, 114, 26, 16, 'b'); r(m + 41, 114, 4, 16, 'm'); r(m + 34, 106, 18, 8, 'm'); r(m + 41, 106, 4, 8, 'n'); // old parcels
    carpet(r, m, rug);

    // From here on, only wider screens show it.
    const L = m - 76, R = m + 76;
    r(L - 98, 85, 40, 41, 'b'); r(L - 96, 86, 36, 39, 'd'); // modular synth
    for (let row = 0; row < 2; row++) for (let i = 0; i < 6; i++) { r(L - 96 + i * 6, 86 + row * 20, 1, 18, 'm'); knob(r, L - 94 + i * 6, 88 + row * 20); if ((i + row) % 2) knob(r, L - 94 + i * 6, 93 + row * 20); r(L - 93 + i * 6, 100 + row * 20, 2, 2, 'b'); }
    [['h', -92, 101, -69, 121, 6], ['g', -81, 101, -63, 121, 4], ['o', -68, 101, -87, 121, 5]].forEach(([k, a, b, c, d, s]) => cable(r, L + a, b, L + c, d, s, k));
    workDoor(r, m);
    // The moss instrument with drops and a brain, on a stand.
    r(R + 4, 100, 46, 12, 'b'); r(R + 4, 96, 46, 5, 'g'); for (let i = 0; i < 46; i += 2) r(R + 4 + i, 95 + i % 3, 1, 1, 'g'); for (let i = 1; i < 46; i += 5) r(R + 4 + i, 102, 1, 10, 'm');
    r(R + 8, 112, 3, 16, 'b'); r(R + 43, 112, 3, 16, 'b');
    for (let j = 0; j < 15; j++) for (let i = 0; i < 20; i++) { const k = PT.art.head('b', i, j); if (k) r(R + 4 + i, 82 + j, 1, 1, k); }
    drop(R + 29, 97, 13); drop(R + 37, 97, 9); drop(R + 44, 97, 12); cable(r, R + 22, 95, R + 47, 95, -30, 'g');
    // A guitar on the wall.
    r(R + 25, 10, 3, 34, 'b'); for (let i = 0; i < 5; i++) r(R + 25, 14 + i * 5, 3, 1, 'd'); r(R + 24, 6, 5, 6, 'b'); disc(r, R + 26, 47, 6, 'o'); disc(r, R + 26, 57, 9, 'o'); disc(r, R + 26, 50, 2, 'd'); r(R + 23, 60, 7, 2, 'd');
    r(m - 146, 14, 5, 2, 'b'); for (const a of [228, 249]) r(m + a, 14, 5, 2, 'b'); // hooks for guitars
    for (const i of more) r(m + leftOf(i) + 10, 14, 5, 2, 'b');
    for (const [a, w] of [[134, 86], [-260, 86], ...more.flatMap(i => [[rightOf(i), 86], [leftOf(i) + 30, 62]])]) { // more tables, for the collection
      r(m + a, BENCH, w, 4, 'b'); r(m + a, BENCH + 4, w, 2, 'd');
      for (const b of [6, w - 10]) { r(m + a + b, BENCH + 6, 3, 28, 'b'); r(m + a + b - 3, BENCH + 32, 9, 2, 'b'); }
      r(m + a + 22, 112, 24, 18, 'b'); r(m + a + 32, 112, 4, 18, 'm'); if (w > 80) r(m + a + 48, 118, 18, 12, 'm'), r(m + a + 55, 118, 4, 12, 'n');
    }
    for (const i of more) { windowAt(m + rightOf(i) + 18, 14, 34, 50); windowAt(m + leftOf(i) + 44, 14, 34, 50); }
    windowAt(m + 160, 14, 34, 50); windowAt(m - 236, 14, 34, 50);
    r(L - 99, 75, 42, 10, 'b'); r(L - 98, 76, 40, 8, 'd'); r(L - 98, 79, 40, 5, 'l'); for (let i = 0; i < 19; i++) if (i % 7 !== 2 && i % 7 !== 6) r(L - 97 + i * 2, 79, 1, 3, 'd'); // keyboard, on top of it
    if (!decor.fridge) pot(m + 241, FLOOR + 6, 26);
    for (let a = 300 + size * SIDE; a < m; a += 60) { windowAt(m - a - 30, 14, 34, 50); windowAt(m + a - 4, 14, 34, 50); pot(m - a - 40, FLOOR + 4, 18); pot(m + a + 40, FLOOR + 4, 18); }
    return still;
  }

  /* The friend's studio: the same tables and hooks, so js/collection.js fits both. Everything else cost more.
     A garden window, a tiled floor, a wall of speakers, and what all of it came in. */
  const rich = document.createElement('canvas');
  let richViews = [];
  function richRoom(W) {
    if (rich.width === W && rich.height === H) return rich;
    rich.width = W; rich.height = H;
    richViews = [];
    const r = pen(rich), m = W >> 1;
    r(0, 0, W, H, 'd');
    for (let x = m % 16 - 16; x < W; x += 16) r(x, 0, 8, FLOOR, 'n'); // striped wallpaper with drops
    for (let y = 20, k = 0; y < 92; y += 24, k++) for (let x = m % 32 - 32 + k % 2 * 16; x < W; x += 32) { r(x + 11, y, 1, 1, 'm'); r(x + 10, y + 1, 3, 2, 'm'); r(x + 11, y + 3, 1, 1, 'm'); }
    r(0, 104, W, FLOOR - 104, 'm'); r(0, 102, W, 2, 'o'); for (let x = m % 22 - 22; x < W; x += 22) { r(x, 107, 18, 14, 'n'); r(x + 1, 108, 16, 12, 'm'); } // panelling
    r(0, FLOOR - 3, W, 3, 'o'); r(0, FLOOR - 1, W, 1, 'd');
    for (let y = FLOOR; y < H; y++) for (let x = 0; x < W; x++) { // tiles that get wider towards you
      const v = (y - FLOOR) / 54, row = Math.floor(Math.sqrt(v) * 5), col = Math.floor((x - m) / (14 + v * 12) + 100);
      r(x, y, 1, 1, (row + col) % 2 ? 'b' : (x + y) % 2 && y < FLOOR + 6 ? 'd' : 'n');
    }
    const drop = (a, b, h, k = 'h') => { for (let y = 0; y < h; y++) { const w = y < h * 0.6 ? Math.ceil(y * 0.5) : Math.ceil((h - y) * 0.7 + 0.6); r(a - w, b - h + y, w * 2, 1, k); } r(a - 1, b - h * 0.4, 1, 2, 'p'); };
    const arch = (x, y, w, h) => { // a tall round window on the garden
      const R = w / 2;
      for (let j = -3; j < h + 3; j++) { const d = j < R ? Math.sqrt(Math.max(0, (R + 3) ** 2 - (R - j) ** 2)) : R + 3; r(x + R - d, y + j, d * 2, 1, 'o'); }
      for (let j = 0; j < h; j++) { const d = j < R ? Math.sqrt(R * R - (R - j) ** 2) : R; glass(rich, x + R - d, y + j, d * 2, 1); }
      richViews.push({ x, w });
      r(x + R - 1, y, 2, h, 'o'); r(x - 5, y + h + 3, w + 10, 2, 'l');
    };
    // An opened parcel, any size. Its label says who it was for.
    const carton = (x, y, w, h) => { r(x, y - h, w, h, 'b'); r(x + (w >> 1) - 2, y - h, 4, h, 'm'); r(x + w - 3, y - h, 3, h, 'm'); r(x, y - 1, w, 1, 'm'); r(x + 3, y - h + 4, 6, 4, 'l'); r(x + 5, y - h + 5, 2, 2, 'h'); };
    const flaps = (x, y, w) => { for (let i = 0; i < 5; i++) { r(x - 1 - i, y + i, 2, 2, 'b'); r(x + w - 1 + i, y + i, 2, 2, 'm'); } for (let i = 2; i < w - 2; i += 3) r(x + i, y - 2 - i % 2, 2, 3, i % 2 ? 'l' : 'p'); };
    arch(m - 63, 12, 30, 48);
    r(m + 32, 52, 34, 3, 'o'); r(m + 32, 55, 34, 1, 'd'); // the shelf
    r(m + 34, 14, 30, 2, 'o'); [['p', 9], ['h', 14], ['o', 7], ['g', 12], ['l', 10]].forEach(([k, s], i) => cable(r, m + 35 + i * 6, 16, m + 39 + i * 6, 16, s, k));
    const table = (x, w) => { r(x, BENCH, w, 4, 'o'); r(x, BENCH + 4, w, 2, 'd'); for (const a of [5, w - 9]) { r(x + a, BENCH + 6, 4, 28, 'l'); r(x + a + 3, BENCH + 6, 1, 28, 'b'); } };
    table(m - 68, 136); table(m + 134, 86); table(m - 260, 86);
    carton(m - 40, 130, 26, 18); flaps(m - 40, 112, 26); carton(m - 10, 130, 20, 12); carton(m + 14, 130, 22, 22); flaps(m + 14, 108, 22);
    for (const a of [-240, 154]) { carton(m + a, 130, 24, 20); carton(m + a + 27, 130, 18, 13); flaps(m + a + 27, 117, 18); }
    // Rug: a brain's worth of rings.
    for (let y = -17; y <= 17; y++) for (let x = -64; x < 64; x++) { const d = Math.hypot(x / 64, y / 17); if (d < 1) r(m + x, 158 + y, 1, 1, d > 0.93 ? 'l' : d > 0.8 ? 'o' : d > 0.72 ? 'd' : d > 0.4 ? 'p' : d > 0.3 ? 'd' : 'h'); }

    // From here on, only wider screens show it.
    const speaker = (x, y, w, h) => { r(x, y - h, w, h, 'b'); r(x + 1, y - h + 1, w - 2, h - 2, 'd'); disc(r, x + (w >> 1), y - (h * 0.33 | 0), w * 0.36 | 0, 'b'); disc(r, x + (w >> 1), y - (h * 0.33 | 0), w * 0.28 | 0, 'n'); disc(r, x + (w >> 1), y - (h * 0.33 | 0), 2, 'o'); disc(r, x + (w >> 1), y - (h * 0.76 | 0), w * 0.18 | 0, 'b'); };
    for (const x of [-174, -148]) speaker(m + x, 128, 26, 42);
    drop(m - 161, 86, 13); drop(m - 135, 86, 10, 'o'); // too good for the garden
    workDoor(r, m);
    carton(m + 72, 130, 40, 34); speaker(m + 72, 96, 20, 32); speaker(m + 92, 96, 20, 32); speaker(m + 72, 64, 20, 32); speaker(m + 92, 64, 20, 32); carton(m + 113, 130, 18, 14);
    for (const a of [-148, 226, 247]) r(m + a, 14, 5, 2, 'o'); // hooks for guitars
    for (const a of [-236, 160]) arch(m + a, 12, 34, 50);
    for (let a = 290; a < m + 40; a += 60) { arch(m - a - 30, 12, 34, 50); arch(m + a - 4, 12, 34, 50); carton(m - a - 34, 130, 34, 28); carton(m + a, 130, 34, 28); }
    return rich;
  }
  /* What the shop delivers and does more than hang on the wall. T moves the cones while something plays. */
  const cone = (r, x, y, R, push) => { disc(r, x, y, R, 'b'); disc(r, x, y, R - 1, 'd'); disc(r, x, y, R - 3 + push, 'm'); disc(r, x, y, Math.max(1, (R >> 2) + push), 'o'); };
  function speakers(r, m, T, lit) {
    for (const x of [m - 138, m + 114]) {
      const push = lit && T % 4 < 2 ? 1 : 0;
      r(x, 108, 23, 50, 'b'); r(x + 1, 109, 21, 48, 'n'); r(x + 2, 158, 3, 3, 'b'); r(x + 18, 158, 3, 3, 'b');
      disc(r, x + 11, 115, 3, 'b'); r(x + 11, 115, 1, 1, 'l'); cone(r, x + 11, 128, 7, push); cone(r, x + 11, 146, 8, push);
    }
  }
  function sub(r, m, T, lit) {
    const x = m + 144, y = 134 - (lit && T % 4 === 0 ? 1 : 0);
    r(x, y, 34, 30, 'b'); r(x + 1, y + 1, 32, 28, 'd'); r(x + 2, 164, 4, 2, 'b'); r(x + 28, 164, 4, 2, 'b');
    cone(r, x + 17, y + 14, 12, lit && T % 4 < 2 ? 1 : 0); r(x + 29, y + 26, 2, 1, lit ? 'h' : 'g');
    if (lit) for (const i of [0, 1]) { const u = (T + i * 3) % 6; r(x - 3 - u, y + 8, 1, 14, 'm'); r(x + 36 + u, y + 8, 1, 14, 'm'); }
  }
  const FRIDGE = { x: 228, y: 76, w: 25, h: 54 };
  function fridge(r, m, open) {
    const x = m + FRIDGE.x, { y, w, h } = FRIDGE;
    r(x + 1, y + h - 2, 3, 2, 'd'); r(x + w - 4, y + h - 2, 3, 2, 'd');
    r(x + 1, y, w - 2, 1, 'l'); r(x, y + 1, w, h - 3, 'l'); r(x + w - 2, y + 1, 2, h - 3, 'b'); r(x, y + h - 3, w, 1, 'b');
    r(x, y + 15, w, 1, 'd'); r(x + 3, y + 6, 2, 6, 'b'); // the freezer, with its handle
    if (!open) {
      r(x + 3, y + 19, 2, 11, 'b');
      grid(r, ['h.h', 'hhh', '.h.'], x + 9, y + 21); r(x + 15, y + 20, 5, 6, 'o'); r(x + 16, y + 22, 3, 1, 'd'); r(x + 10, y + 30, 3, 3, 'g'); // magnets and a note
      return;
    }
    r(x + 2, y + 17, w - 4, h - 22, 'o'); r(x + 3, y + 18, w - 6, h - 24, 'p');
    for (const j of [27, 38]) r(x + 3, y + j, w - 6, 1, 'b');
    r(x + 5, y + 21, 3, 6, 'g'); r(x + 6, y + 19, 1, 2, 'g'); r(x + 10, y + 21, 3, 6, 'g'); r(x + 11, y + 19, 1, 2, 'g'); r(x + 15, y + 23, 5, 4, 'h'); // bottles, and a drop in a jar
    r(x + 5, y + 34, 8, 4, 'l'); r(x + 6, y + 35, 6, 1, 'h'); // cake
    r(x + 6, y + 44, 9, 4, 'o'); r(x + 12, y + 40, 5, 5, 'o'); r(x + 17, y + 42, 2, 1, 'h'); r(x + 15, y + 41, 1, 1, 'd'); // a rubber duck
    r(x + w, y + 14, 5, h - 14, 'b'); r(x + w + 1, y + 15, 3, h - 16, 'l'); // the door
  }
  // The pinball table, seen from its front: the LED panel, the glass with the ball on it, and a coin door. It opens pinball.html.
  const PINBALL = { x: -216, y: 98, w: 44, h: 72 };
  const RUNNER = ['l.l', 'lll', 'oo.', '.o.'];
  function pinball(r, m, T, lit) {
    const x = m + PINBALL.x, y = PINBALL.y, blink = (T >> 2) % 3;
    r(x + 3, y, 38, 19, 'h'); r(x + 5, y + 2, 34, 15, 'd'); // the head, with an owl that runs over its panel
    for (let i = 0; i < 16; i++) r(x + 6 + i * 2, y + 14, 1, 1, 'o');
    const at = T % 22, hop = [0, 2, 3, 2, 0][at % 11 - 4] || 0;
    grid(r, RUNNER, x + 10, y + 10 - hop);
    for (const a of [0, 11, 22]) { const b = x + 35 + a - at; if (b > x + 5 && b < x + 38) r(b, y + 11, 2, 3, 'h'); }
    for (let i = 0; i < 5; i++) r(x + 14 + i * 4, y + 4, 2, 2, i % 3 === blink ? 'l' : 'b');
    for (let j = 0; j < 25; j++) { const w = 17 + j * 0.2 | 0; r(x + 22 - w - 1, y + 19 + j, w * 2 + 2, 1, 'b'); r(x + 22 - w, y + 19 + j, w * 2, 1, 'n'); } // the table gets wider towards you
    const up = lit && T % 4 < 2;
    [['h', 10, 25], ['p', 26, 24], ['g', 18, 30]].forEach(([k, a, b], i) => { disc(r, x + a + 3, y + b, 3, i === blink ? 'l' : k); r(x + a + 2, y + b, 1, 1, 'd'); r(x + a + 4, y + b, 1, 1, 'd'); });
    r(x + 35, y + 22, 2, 14, 'o'); r(x + 7, y + 33, 2, 5, 'h'); r(x + 34, y + 38, 1, 5, 'l');
    r(x + 12, y + (up ? 39 : 40), 7, 2, 'l'); r(x + 24, y + (up ? 39 : 40), 7, 2, 'l'); // flippers
    const u = T % 26 / 13, v = u < 1 ? u : 2 - u; r(x + 11 + Math.sin(T / 5) * 5 + 9, y + 22 + v * v * 16, 2, 2, 'l');
    r(x, y + 44, 44, 13, 'h'); r(x, y + 44, 44, 2, 'b'); r(x + 1, y + 55, 42, 2, 'd'); // the front, with two buttons, a coin door and the plunger
    r(x + 1, y + 48, 2, 3, 'l'); r(x + 41, y + 48, 2, 3, 'l'); r(x + 16, y + 48, 12, 7, 'd'); r(x + 19, y + 50, 2, 3, 'o'); r(x + 23, y + 50, 2, 3, 'o'); r(x + 34, y + 49, 3, 3, 'b'); r(x + 35, y + 52, 1, 3, 'l');
    for (const a of [3, 37]) { r(x + a, y + 57, 4, 13, 'b'); r(x + a - 1, y + 70, 6, 2, 'd'); r(x + a, y + 57, 1, 13, 'l'); }
  }
  /* The tape recorder, on a trolley beside the rug. s: { mode: 'record', 'play' or nothing, at: 0 to 1 of the tape, level, time, T }, or none when it stands still.
     A reel has a brown pack of tape, and a light flange with three arms that turns. */
  const TAPE = { x: -111, y: 116, w: 42, h: 54 };
  const BROWN = '#7a4632';
  function reel(r, x, y, R, full, turn) {
    disc(r, x, y, R, 'm');
    disc(r, x, y, Math.round(R * (0.42 + 0.45 * Math.sqrt(full))), BROWN);
    const seen = new Set();
    for (let arm = 0; arm < 3; arm++) for (let i = 1; i < R * 2; i++) {
      const u = turn + arm * Math.PI * 2 / 3, a = Math.round(x + Math.cos(u) * i / 2), b = Math.round(y + Math.sin(u) * i / 2);
      if (!seen.has(a + ',' + b)) { seen.add(a + ',' + b); r(a, b, R > 9 ? 2 : 1, R > 9 ? 2 : 1, 'l'); }
    }
    for (let i = 0; i < R * 8; i++) { const u = i / R / 4 * Math.PI; r(x + Math.cos(u) * R, y + Math.sin(u) * R, 1, 1, 'l'); }
    disc(r, x, y, R > 9 ? 3 : 2, 'l'); r(x, y, 1, 1, 'd');
  }
  function recorder(r, m, s, friend) {
    const x = m + TAPE.x, { y } = TAPE, at = s?.at || 0, turn = s?.mode ? s.T / 3 : 0.5, wood = friend ? 'o' : 'b', leg = friend ? 'l' : 'b';
    r(x, y, 42, 35, wood); r(x + 1, y + 1, 40, 33, 'd');
    reel(r, x + 11, y + 11, 8, 1 - at, turn); reel(r, x + 30, y + 11, 8, at, turn);
    r(x + 4, y + 20, 1, 2, BROWN); r(x + 5, y + 22, 32, 1, BROWN); r(x + 37, y + 20, 1, 2, BROWN); // the tape runs past the heads
    r(x + 16, y + 20, 10, 4, 'b'); r(x + 18, y + 21, 2, 1, 'l'); r(x + 22, y + 21, 2, 1, 'l');
    for (const [i, a] of [[0, 3], [1, 13]]) { r(x + a, y + 26, 8, 6, 'l'); r(x + a + 1 + Math.min(5, Math.round((s?.level || 0) * (i ? 5 : 6))), y + 27, 1, 4, 'h'); }
    r(x + 24, y + 26, 3, 3, s?.mode === 'record' ? s.T % 10 < 7 ? 'h' : 'n' : 'n');
    for (let i = 0; i < 4; i++) r(x + 24 + i * 4, y + 30, 3, 2, i ? 'b' : 'h');
    r(x, y + 35, 42, 3, wood); r(x, y + 38, 42, 1, 'd'); r(x + 3, y + 47, 36, 2, wood); // the trolley
    for (const a of [2, 37]) { r(x + a, y + 39, 3, 12, leg); r(x + a, y + 51, 3, 3, 'd'); r(x + a + 1, y + 52, 1, 1, 'b'); }
    r(x + 9, y + 43, 10, 4, 'h'); r(x + 20, y + 42, 9, 5, 'l'); r(x + 22, y + 44, 5, 1, 'd'); // boxes of tape
  }
  // The same recorder from close by, for its controls: 84 by 46.
  function deck(c, s) {
    const r = pen(c), turn = s.mode ? s.T / 4 : 0.5;
    r(0, 0, 84, 46, 'b'); r(2, 1, 80, 44, 'd');
    reel(r, 17, 16, 13, 1 - s.at, turn); reel(r, 66, 16, 13, s.at, turn);
    r(6, 27, 1, 4, BROWN); r(7, 31, 70, 1, BROWN); r(77, 27, 1, 4, BROWN);
    r(33, 27, 18, 7, 'b'); for (let i = 0; i < 3; i++) r(35 + i * 5, 29, 4, 3, i === 1 ? 'l' : 'm'); // erase, record and play heads
    r(32, 3, 20, 9, 'l'); r(33, 4, 18, 7, 'd'); // the counter: minutes and seconds
    const t = Math.floor(s.time), digit = (n, a) => DIGITS[n].forEach((row, j) => [...row].forEach((k, i) => { if (k === '#') r(a + i, 5 + j, 1, 1, 'l'); }));
    digit(t / 60 % 10 | 0, 34); r(39, 6, 1, 1, 'o'); r(39, 8, 1, 1, 'o'); digit(t % 60 / 10 | 0, 42); digit(t % 10, 46);
    for (const [i, a] of [[0, 6], [1, 21]]) { // two needles
      r(a, 35, 13, 9, 'l'); r(a + 9, 36, 3, 1, 'h'); r(a + 1, 36, 7, 1, 'b');
      const u = -2.5 + Math.min(1, s.level * (i ? 1.25 : 1.4)) * 1.9;
      for (let k = 0; k < 7; k++) r(a + 6 + Math.cos(u) * k, 43 + Math.sin(u) * k, 1, 1, 'd');
    }
    r(40, 15, 4, 4, s.mode === 'record' ? s.T % 12 < 8 ? 'h' : 'n' : 'n'); r(40, 20, 4, 4, s.mode === 'play' ? 'g' : 'n');
    for (let i = 0; i < 5; i++) { const down = (s.mode === 'record' && !i) || (s.mode === 'play' && i === 1); r(38 + i * 8, 37 + down, 7, 6 - down, i ? 'l' : 'h'); r(38 + i * 8, 42, 7, 1, 'b'); }
  }
  // A computer on its own desk, with a bug on its screen. It opens the bug hunt.
  const COMPUTER = { x: 68, y: 116, w: 42, h: 54 };
  const BUG = ['g.g.....g', '.g.....g.', '..ggggg..', 'g.gdgdg.g', '.ggggggg.', '..ggggg..', '.g.ggg.g.', 'g.......g'];
  function computer(r, m, T, friend) {
    const x = m + COMPUTER.x, y = COMPUTER.y, a = x + 5, wood = friend ? 'o' : 'b', leg = friend ? 'l' : 'b';
    r(x + 2, y + 32, 3, 22, leg); r(x + 37, y + 32, 3, 22, leg); // the desk, with a drawer
    r(x, y + 28, 42, 4, wood); r(x, y + 32, 42, 2, 'd'); r(x + 23, y + 34, 14, 9, wood); r(x + 24, y + 35, 12, 7, 'd'); r(x + 28, y + 38, 4, 1, 'l');
    r(a, y, 25, 20, 'l'); r(a, y + 18, 25, 2, 'b'); r(a + 2, y + 2, 21, 15, 'd'); r(a + 9, y + 20, 7, 3, 'b'); r(a + 2, y + 23, 21, 3, 'l'); // screen and keyboard
    for (let i = 0; i < 9; i++) r(a + 4 + i * 2, y + 24, 1, 1, 'd');
    r(x + 34, y + 23, 5, 5, 'h'); r(x + 39, y + 24, 1, 3, 'h'); r(x + 34, y + 23, 5, 1, 'd'); // a mug
    r(a, y + 26, 25, 2, 'm');
    r(a + 3, y + 3, 4, 1, 'o'); r(a + 3, y + 5, 2, 1, 'p'); r(a + 20, y + 18, 2, 1, 'h');
    grid(r, BUG, a + 9 + (T >> 2) % 3, y + 6);
  }
  // A small LED display with the three best scores of the week. It opens the leaderboard. scores: { n, me }, or none while it is not known.
  const SCORES = { x: 65, y: 8, w: 34, h: 39 };
  const DIGITS = ['###,#.#,#.#,#.#,###', '.#.,##.,.#.,.#.,###', '###,..#,###,#..,###', '###,..#,.##,..#,###', '#.#,#.#,###,..#,..#', '###,#..,###,..#,###', '###,#..,###,#.#,###', '###,..#,..#,.#.,.#.', '###,#.#,###,#.#,###', '###,#.#,###,..#,###'].map(d => d.split(','));
  function scoreboard(r, m, scores = []) {
    const { x, y, w, h } = SCORES, dots = (rows, a, b, k) => rows.forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') r(a + i * 2, b + j * 2, 2, 2, k); }));
    r(m + x, y, w, h, 'b'); r(m + x + 2, y + 2, w - 4, h - 4, 'd');
    for (let i = 0; i < 3; i++) {
      const s = scores[i], b = y + 3 + i * 12;
      if (!s) { for (let k = 0; k < 3; k++) r(m + x + 7 + k * 8, b + 4, 4, 2, 'm'); continue; }
      const text = String(s.n), a = m + x + (w >> 1) + 1 - text.length * 4;
      [...text].forEach((d, k) => dots(DIGITS[d], a + k * 8, b, s.me ? 'g' : 'o'));
    }
  }
  // Drop head, sunglasses, indoors, at night. T moves them down for a look now and then.
  function friend(r, x, y, s) {
    resident(r, 'd', x, y, s);
    const top = y - 38 + (s.bob ? 1 : 0) + 6 + (s.T % 60 < 8 && !s.cheer ? 3 : 0);
    r(x + 1, top, 18, 1, 'd'); for (const a of [2, 11]) { r(x + a, top, 7, 4, 'd'); r(x + a + 1, top + 1, 2, 1, 'l'); }
    r(x + 9, top + 14, 2, 2, 'o'); r(x + 7, top + 12, 1, 1, 'o'); r(x + 12, top + 12, 1, 1, 'o'); // a chain
  }
  // A mirror ball. It turns while something plays.
  function ball(r, x, T, lit) {
    r(x, 0, 1, 8, 'b'); disc(r, x, 15, 7, 'b');
    for (let j = -6; j <= 6; j += 2) for (let i = -6; i <= 6; i += 2) if (i * i + j * j < 44) r(x + i, 15 + j, 1, 1, (i + j * 3 + (lit ? T : 0) + 60) % 7 < 2 ? 'l' : (i + j + 60) % 4 ? 'd' : 'p');
    if (lit) for (let i = 0; i < 16; i++) { const u = i * 0.79 + T / 14; r(x + Math.cos(u) * (40 + i * 37 % 150), 62 + Math.sin(u * 1.3) * (20 + i * 11 % 36), 2, 1, 'lpo'[i % 3]); }
  }

  // The lamp grid on the wall spells HERE once the parcel is open, and TOYS at the friend's.
  const HERE = ['#.#.###.##..###', '#.#.#...#.#.#..', '###.##..##..##.', '#.#.#...#.#.#..', '#.#.###.#.#.###'];
  const TOYS = ['###.###.#.#.###', '.#..#.#.#.#.#..', '.#..#.#..#..###', '.#..#.#..#....#', '.#..###..#..###'];
  function lamps(r, m, s) {
    r(m - 28, 8, 55, 25, 'm');
    for (let y = 0; y < 7; y++) for (let x = 0; x < 17; x++) {
      const on = s.on > x / 17 && (s.word || HERE)[y - 1]?.[x - 1] === '#', wave = s.lit && (x + s.T) % 17 === y;
      r(m - 26 + x * 3, 10 + y * 3, 2, 2, on ? 'h' : wave ? 'b' : 'd');
    }
  }

  /* The studio. s:
     phase  'home' (a visit), 'empty', 'enter' (the owl brings the parcel), 'shut', 'open' (it is being unwrapped)
     t      0 to 1, how far that phase is
     friend the friend's studio instead, for a visit
     size, decor  what the shop built and delivered, as in js/game.js. fridge: true while it is open
     count  how many parcels were unwrapped before this one. js/collection.js knows where those instruments stand
     computer  true: the computer with the bug hunt stands beside the rug
     tape   what the tape recorder does, see recorder()
     scores what the LED display shows, and false without a leaderboard
     sky    time outside, when it is not T
     on     the instruments that sound now, by their place. T: time in steps of 120 ms
     Returns where to look, in pixels from the middle. */
  function draw(c, s) {
    const W = c.width, m = W >> 1, T = s.T, r = pen(c), ctx = c.getContext('2d'), { places, holds, kindAt } = PT.collection, size = s.friend ? 0 : s.size || 0, decor = !s.friend && s.decor || {};
    const back = s.friend ? richRoom(W) : room(W, size, decor);
    outside(r, W, s.sky ?? T, s.friend ? richViews : views, s.on.length > 0);
    ctx.drawImage(back, 0, 0);
    for (let i = 0; i < W / 14; i++) { const y = 3 + Math.sin(i / 2.2) * 2; r(i * 14, y, 14, 1, 'd'); r(i * 14 + 6, y + 1, 2, 2, (i + (T >> 3)) % 4 ? 'o' : 'l'); } // string lights
    if (!s.friend) for (let i = 0; i < 12; i++) if ((i * 7 + (T >> 2)) % 5 < 2) r(m - 169 + i % 6 * 6, 98 + (i / 6 | 0) * 20, 1, 1, i % 2 ? 'h' : 'l'); // the modular blinks
    // place is where the new one goes. In a full room it has none and walks on to a friend.
    const n = s.count, place = n < holds[size] ? places[n] : undefined, again = !place, g = gifts[kindAt(n)];
    const t = s.phase === 'open' ? s.t : 0, done = t >= 1, home = part(t, 0.84, 0.86) === 1;
    const on = t > 0.86 && t < 1 && !again ? [...s.on, n] : s.on;
    lamps(r, m, { on: s.phase === 'home' ? +(n > 0) : part(t, 0.86, 0.96), lit: on.length > 0, T, word: s.friend && TOYS });
    if (s.friend) ball(r, m + 76, T, on.length > 0);
    places.slice(0, n + (home ? 1 : 0)).forEach((p, i) => gift(r, p.kind, m + p.x, p.y - (on.includes(i) && T % 2 ? 1 : 0), { T, lit: on.includes(i) }));
    if (decor.fridge) fridge(r, m, s.fridge);
    if (decor.pinball || s.friend) pinball(r, m, T, on.length > 0);
    if (s.computer) computer(r, m, T, s.friend);
    recorder(r, m, s.tape, s.friend);
    if (decor.speakers) speakers(r, m, T, on.length > 0);
    if (decor.sub) sub(r, m, T, on.length > 0);
    if (s.scores && !s.friend) scoreboard(r, m, s.scores);
    const cheer = on.length > 0, bob = T % 8 < 4;
    const quiet = s.phase === 'empty' || s.phase === 'home', walkX = part(t, 0.5, 0.75);
    if (s.friend) {
      friend(r, m - 66, 146, { T, bob, cheer });
      owl(r, m + 46, 148 - (cheer && T % 4 < 2 ? 2 : 0)); // knows where it all came from
      return 0;
    }
    resident(r, 't', m - 66, 146, { T, bob, cheer, look: quiet ? 0 : 1 });
    resident(r, 'b', m + 46, 146, { T: T + 13, bob: !bob, cheer, look: quiet ? 0 : -1 });
    if (quiet) return 0;

    // The owl comes in from the right with the parcel, puts it down and steps aside.
    const come = s.phase === 'enter' ? part(s.t, 0, 0.7) : 1, aside = s.phase === 'enter' ? part(s.t, 0.7, 1) : 1;
    const bx = m - PW / 2 + (1 - come) * (W / 2 + 30), hop = come < 1 ? Math.abs(Math.sin(come * 16)) * 4 : 0;
    const shaking = t > 0.02 && t < 0.16 && (T % 4 < 2) || (s.phase === 'shut' && T % 28 < 3), opened = t > 0.27;
    parcel(r, bx + (shaking ? (T % 2 ? 1 : -1) : 0), 166 - hop - (shaking && T % 2 ? 1 : 0), { open: opened, peel: s.phase === 'open' ? part(t, 0.16, 0.25) : 0 });
    owl(r, bx + 12 + aside * 28, 166 - hop - PH * (1 - aside) + (aside === 1 ? 8 : 0) - Math.sin(aside * Math.PI) * 10);
    if (s.phase !== 'open') { // it hums
      if (s.phase === 'shut') for (let i = 0; i < 3; i++) { const u = (T + i * 9) % 27; if (u < 18) { r(m - 14 + i * 13 + Math.sin(u / 3) * 2, 130 - u, 2, 2, 'o'); r(m - 12 + i * 13 + Math.sin(u / 3) * 2, 125 - u, 1, 6, 'o'); } }
      return 0;
    }
    if (opened && t < 0.5) for (let i = 0; i < 26; i++) { // light and scraps of paper
      const u = part(t, 0.27, 0.5), a = -Math.PI * (0.12 + 0.76 * ((i * 7) % 26) / 26), v = 34 + i * 11 % 30;
      r(m + Math.cos(a) * v * u * 1.3, 134 + Math.sin(a) * v * u * 1.6 + u * u * 74, 2 + i % 2, 1 + i % 3 % 2, 'lopg'[i % 4]);
    }
    for (let i = 0; opened && i < 9; i++) if (t > 0.48) r(m - 50 + i * 13 % 96, 164 + i * 7 % 13, 3, 1, 'lopg'[i % 4]);
    if (t <= 0.27 || (again && done)) return 0;
    if (home && !again) return place.x + g.w / 2;

    // Out of the box in an arc, a look around, then on foot to its place.
    const leap = part(t, 0.27, 0.4), hopUp = again ? 0 : part(t, 0.75, 0.84), land = m - g.w / 2 - 8;
    const to = again ? -g.w - 6 : m + place.x, ground = 176;
    let x = land + (to - land) * walkX, y = ground;
    if (again) x = land + (to - land) * part(t, 0.5, 0.96);
    if (leap < 1) { x = m - g.w / 2 - 8 * leap; y = 150 + (ground - 150) * leap - Math.sin(leap * Math.PI) * 62; }
    if (hopUp) y = ground + (place.y - ground) * hopUp - Math.sin(hopUp * Math.PI) * 16;
    const walking = again ? t > 0.5 : walkX > 0 && walkX < 1;
    if (g.id === 'kit') parts.forEach((p, i) => { // the parts jump after it and follow in a row
      const u = part(t, 0.3 + i * 0.025, 0.42 + i * 0.025);
      if (!u || (hopUp > 0.6 && !again)) return;
      const row = land - 12 - i * 10 + (walking || hopUp ? (x - land) + (to > land ? 0 : 58) * Math.min(1, walkX * 4) : 0);
      grid(r, p, m + (row - m) * u, (150 + (ground - 150) * u) - p.length - Math.sin(u * Math.PI) * 44 - (walking && (T + i) % 2 ? 2 : 0));
    });
    gift(r, kindAt(n), x, y - (walking && T % 2 ? 1 : 0), { T, walk: walking, eyes: true });
    return part(t, 0.4, 0.5) * (x - m + g.w / 2);
  }

  // Three knocks, the door swings open, and the studio behind it grows until it fills the picture.
  const behind = document.createElement('canvas');
  function door(c, t, s) {
    const W = c.width, m = W >> 1, r = pen(c), T = s.T;
    const D = { x: m - 40, y: 36, w: 64, h: 124 }, knock = [0.09, 0.21, 0.34].some(k => t > k && t < k + 0.05), open = part(t, 0.48, 0.72), grow = part(t, 0.74, 1);
    r(0, 0, W, H, 'd');
    for (let y = 0; y < 158; y += 8) for (let x = y / 8 % 2 * 8 - 24 + m % 16; x < W; x += 16) r(x, y, 15, 7, ((x - m) * 5 + y * 3) % 11 === 0 ? 'n' : 'm');
    for (let i = 0; i < W; i++) if (i * 7 % 11 < 5) r(i, 157, 1, 3, 'g');
    r(0, 160, W, 20, 'n'); for (let x = m % 24 - 24; x < W; x += 24) r(x, 160, 1, 20, 'd');
    for (let i = 0; i < 6; i++) { const k = (i % 2 ? 1 : -1) * (74 + i * 22); for (let y = 0; y < 34; y++) { const w = 1 + y * 0.36 | 0; r(m + k - w, 126 + y, w * 2, 1, y % 4 === 3 ? 'n' : 'g'); } } // trees by the wall
    r(D.x - 6, D.y - 6, D.w + 12, D.h + 6, 'b'); r(D.x - 9, D.y - 9, D.w + 18, 4, 'l');
    disc(r, m + 38, 52, 4, knock ? 'l' : 'o'); r(m + 36, 45, 5, 3, 'b'); r(m + 38, 42, 1, 3, 'b'); // porch lamp
    for (let j = 0; j < 40; j++) for (let i = -(j >> 1); i <= j >> 1; i++) if ((i + j * 2 + 80) % 4 === 0 && j % 2) r(m + 38 + i, 58 + j, 1, 1, 'o');
    r(D.x - 2, 160, D.w + 4, 5, 'g'); r(D.x - 2, 164, D.w + 4, 1, 'm');
    if (open) {
      if (behind.width !== W) { behind.width = W; behind.height = H; }
      draw(behind, { ...s, phase: 'empty', t: 0, on: [] });
      const g = Math.round(grow * 12) / 12, a = Math.round(D.x * (1 - g)), b = Math.round(D.y * (1 - g)), w = Math.round(D.w + (W - D.w) * g), h = Math.round(D.h + (H - D.h) * g);
      c.getContext('2d').drawImage(behind, a, b, w, h, a, b, w, h);
      if (grow) { r(a - 4, b, 4, h, 'b'); r(a + w, b, 4, h, 'b'); r(a - 4, b - 4, w + 8, 4, 'b'); }
      else for (let y = 160; y < 180; y++) for (let x = D.x - (y - 160); x < D.x + D.w * open + (y - 160); x += 2) r(x + y % 2, y, 1, 1, 'o'); // light on the step
    }
    if (!grow) {
      const w = D.w * (1 - open * 0.88), a = D.x + (knock ? 1 : 0);
      r(a, D.y, w, D.h, 'h');
      for (const [y, h] of [[8, 40], [66, 48]]) { r(a + w * 0.14, D.y + y, w * 0.72, h, 'd'); r(a + w * 0.14 + 1, D.y + y + 2, w * 0.72 - 1, h - 2, 'h'); }
      r(a + w * 0.3, D.y + 55, w * 0.4, 4, 'l'); r(a + w * 0.85, D.y + 58, Math.max(1, w * 0.08), 6, 'l'); r(a + w * 0.4, D.y + 20, w * 0.2, 7, 'o');
      if (knock) for (const [x, y] of [[-10, 18], [-14, 28], [-10, 38]]) r(D.x + D.w + 2 + x, D.y + y, 5, 2, 'l');
      const lean = knock ? -4 : 0;
      parcel(r, m + 32, 172, { peel: 0 });
      owl(r, m + 42 + lean, 172 - PH + (knock ? 1 : 0));
    }
  }

  // One instrument in the middle of a canvas, standing on its lower edge. s as for gift().
  function portrait(c, kind, s) {
    c.getContext('2d').clearRect(0, 0, c.width, c.height);
    gift(pen(c), kind, (c.width - gifts[kind].w) / 2, c.height - (s.hop ? 3 : 0), s);
  }

  PT.studio = { H, width: (size = 0) => (PT.collection.HALF + PT.collection.SIDE * size) * 2, COMPUTER, SCORES, FRIDGE, PINBALL, WORK, TAPE, draw, deck, door, portrait };
})(globalThis);
