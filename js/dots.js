/* The LED panel above the pinball table: 128 by 32 lights, in three strengths. Draws the score, short messages and the minigame of js/hop.js.
   Knows no rules and no sounds. */
(function (root) {
  const PT = root.PT = root.PT || {}, { W, H, GROUND, X, TALL } = PT.HOP, C = PT.art.colours;
  const LIGHTS = ['#1c1a12', '#6b3512', '#b0591c', '#ff9a3c'], SIZE = 4; // off to bright, and the pixels per light
  // 5 by 7 letters, a byte per column with the top in bit 0.
  const FONT = Object.fromEntries('0 3e5149453e 1 00427f4000 2 4261514946 3 2141454b31 4 1814127f10 5 2745454539 6 3c4a494930 7 0171090503 8 3649494936 9 064949291e A 7e1111117e B 7f49494936 C 3e41414122 D 7f4141221c E 7f49494941 F 7f09090901 G 3e4149497a H 7f0808087f I 00417f4100 J 2040413f01 K 7f08142241 L 7f40404040 M 7f020c027f N 7f0408107f O 3e4141413e P 7f09090906 Q 3e4151215e R 7f09192946 S 4649494931 T 01017f0101 U 3f4040403f V 1f2040201f W 3f4038403f X 6314081463 Y 0708700807 Z 6151494543 ! 00005f0000 . 0060600000 , 0050300000 - 0808080808 : 0036360000'
    .split(' ').flatMap((x, i, all) => i % 2 ? [] : [[x, all[i + 1].match(/../g).map(b => parseInt(b, 16))]]));
  // Pictures: 1 to 3 is how bright, a dot is nothing and 0 is dark.
  const OWL = ['3.......3', '33.333.33', '333333333', '300333003', '333313333', '33.333.33', '.3333333.', '.2222222.', '.2221222.', '.2221222.', '..22222..'];
  const LEGS = [['..3...3..', '..3......'], ['...3.3...', '.....3...'], ['.3.....3.', '3.......3']]; // two steps, and in the air
  const PARCEL = ['33333333', '30033003', '30033003', '33333333', '30000003', '30220003', '30220003', '33333333'], SHORT = PARCEL.filter((_, i) => ![2, 5, 6].includes(i));
  const THINGS = {
    cone: ['...3...', '...3...', '..333..', '..111..', '.33333.', '.11111.', '.33333.', '3333333'],
    duck: ['.....333.', '.....3033', '3....333.', '33333333.', '32222333.', '33333333.', '.333333..'],
    parcel: PARCEL, stack: [...SHORT, ...PARCEL], two: PARCEL.map(r => r + '.' + r),
  };
  const DOOR = ['333333333333', '3..........3', '3.22222222.3', '3.22222222.3', ...Array(5).fill('3.21111112.3'), '3.21111132.3', ...Array(8).fill('3.21111112.3')];

  PT.createDots = function (canvas) {
    Object.assign(canvas, { width: W * SIZE, height: H * SIZE });
    const c = canvas.getContext('2d'), now = new Uint8Array(W * H), shown = new Uint8Array(W * H).fill(9);
    const put = (x, y, k) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && x < W && y >= 0 && y < H) now[y * W + x] = k; };
    const picture = (rows, x, y) => rows.forEach((row, j) => [...row].forEach((k, i) => { if (k !== '.') put(x + i, y + j, +k); }));
    const wide = (text, big = 1) => text.length * 6 * big - big;
    function text(words, x, y, k = 3, big = 1) {
      [...words].forEach((w, n) => (FONT[w] || []).forEach((bits, i) => { for (let j = 0; j < 7; j++) if (bits >> j & 1) for (let a = 0; a < big; a++) for (let b = 0; b < big; b++) put(x + (n * 6 + i) * big + a, y + j * big + b, k); }));
    }
    const middle = (words, y, k, big = 1) => text(words, Math.round((W - wide(words, big)) / 2), y, k, big);
    let message = null;

    function run(g) {
      for (let i = 0; i < W; i++) { put(i, GROUND + 1, 2); if ((i + Math.floor(g.at)) % 9 < 2) put(i, GROUND + 2, 1); }
      for (let i = 0; i < 12; i++) put(((i * 31 - g.at * 0.25) % (W + 8) + W + 8) % (W + 8) - 4, 2 + i * 7 % 13, 1); // stars, further away
      for (const t of g.things) if (t.x - g.at < W && t.x + t.w > g.at) picture(THINGS[t.kind], t.x - g.at, GROUND + 1 - t.h);
      picture(DOOR, g.home - g.at + 4, GROUND + 1 - DOOR.length);
      const top = GROUND + 1 - TALL - g.y, legs = LEGS[g.y > 0 ? 2 : g.wait > 0 ? 0 : Math.floor(g.at / 7) % 2];
      if (g.phase === 'crash') { [...OWL].reverse().forEach((row, j) => picture([row], X + (j % 3 - 1) * 2, GROUND + 1 - OWL.length + j)); return middle('OUCH', 4, 3, 2); }
      picture([...OWL, ...legs], X, top);
      if (g.wait > 0) { middle('FLIP TO HOP', 5, 3); return; }
      if (g.phase === 'home') return middle('DELIVERED!', 6, 3);
      const left = String(g.things.length - g.over);
      text(left, W - wide(left) - 1, 1, 2);
    }
    return {
      // Shows up to two lines for so many milliseconds.
      say(lines, ms = 1500) { message = { lines, ms }; },
      clear() { message = null; },
      // g: the state of js/pinball.js. dt: milliseconds since the last time. best: the highest score so far.
      draw(g, dt, best = 0) {
        now.fill(0);
        if (message && (message.ms -= dt) <= 0) message = null;
        const blink = Math.floor(g.ticks / 40) % 2;
        if (g.phase === 'hop') run(g.hop.state);
        else if (message) {
          const [a, b] = message.lines, big = wide(a, 2) <= W ? 2 : 1;
          middle(a, b ? big > 1 ? 3 : 6 : big > 1 ? 9 : 12, 3, big);
          if (b) middle(b, 22, 2);
        } else if (g.phase === 'ready') { middle('PARCEL', 2, 3, 2); middle('PINBALL', 20, 2); } else if (g.tilt) { if (blink) middle('TILT', 9, 3, 2); } else {
          middle(String(g.score), 3, 3, 2);
          if (g.phase === 'over') middle(blink ? 'GAME OVER' : `BEST ${best}`, 22, 2);
          else {
            text(`BALL ${g.ball}`, 2, 23, 2);
            const words = g.phase === 'lane' ? 'LAUNCH' : g.save > 0 && (g.save > 240 || blink) ? 'BALL SAVE' : '';
            if (words) text(words, W - wide(words) - 2, 23, 2);
            else for (let i = 0; i < 3; i++) { const on = i < g.row; for (let j = 0; j < 6; j++) for (let k = 0; k < 6; k++) if (on || j % 5 === 0 || k % 5 === 0) put(W - 26 + i * 8 + k, 23 + j, on ? 3 : 1); } // ramps in a row
          }
        }
        for (let i = 0; i < now.length; i++) if (now[i] !== shown[i]) {
          const x = i % W * SIZE, y = (i / W | 0) * SIZE;
          c.fillStyle = C.d; c.fillRect(x, y, SIZE, SIZE);
          c.fillStyle = LIGHTS[now[i]]; c.fillRect(x, y, SIZE - 1, SIZE - 1);
          shown[i] = now[i];
        }
      },
    };
  };
})(globalThis);
