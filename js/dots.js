/* The LED panel above the pinball table: 128 by 32 lights, in three strengths. Draws the score, short messages and the two minigames of js/hop.js.
   Knows no rules and no sounds. */
(function (root) {
  const PT = root.PT = root.PT || {}, { W, H, GROUND, X, TALL } = PT.HOP, C = PT.art.colours;
  const LIGHTS = ['#1c1a12', '#6b3512', '#b0591c', '#ff9a3c'], SIZE = 4; // off to bright, and the pixels per light
  // 5 by 7 letters, a byte per column with the top in bit 0.
  const FONT = Object.fromEntries('0 3e5149453e 1 00427f4000 2 4261514946 3 2141454b31 4 1814127f10 5 2745454539 6 3c4a494930 7 0171090503 8 3649494936 9 064949291e A 7e1111117e B 7f49494936 C 3e41414122 D 7f4141221c E 7f49494941 F 7f09090901 G 3e4149497a H 7f0808087f I 00417f4100 J 2040413f01 K 7f08142241 L 7f40404040 M 7f020c027f N 7f0408107f O 3e4141413e P 7f09090906 Q 3e4151215e R 7f09192946 S 4649494931 T 01017f0101 U 3f4040403f V 1f2040201f W 3f4038403f X 6314081463 Y 0708700807 Z 6151494543 ! 00005f0000 / 2010080402 . 0060600000 , 0050300000 - 0808080808 : 0036360000'
    .split(' ').flatMap((x, i, all) => i % 2 ? [] : [[x, all[i + 1].match(/../g).map(b => parseInt(b, 16))]]));
  // Pictures: 1 to 3 is how bright, a dot is nothing and 0 is dark.
  const OWL = ['3.......3', '33.333.33', '333333333', '300333003', '333313333', '33.333.33', '.3333333.', '.2222222.', '.2221222.', '.2221222.', '..22222..'];
  const LEGS = [['..3...3..', '..3......'], ['...3.3...', '.....3...'], ['.3.....3.', '3.......3']]; // two steps, and in the air
  const PARCEL = ['33333333', '30033003', '30033003', '33333333', '30000003', '30220003', '30220003', '33333333'], SHORT = PARCEL.filter((_, i) => ![2, 5, 6].includes(i));
  const FLAT = ['3.......3', '33.333.33', '330333033', '333313333', '.2222222.', '.2221222.']; // the owl when it crouches
  const STEPS = ['..3...3..', '.3.....3.'], ROPE = Array(13).fill('....2....');
  const THINGS = {
    lamp: [...ROPE, '....3....', '...333...', '..33333..', '.3333333.', '333333333', '333333333', '.1.1.1.1.', '...1.1...'],
    hook: [...ROPE.slice(1).map(r => r + '.'), '...333....', '3333333333', '3000330003', '3000330003', '3333333333', '3000000003', '3022000003', '3022000003', '3333333333'],
    bird: ['.....33....', '3...3333...', '33.33330333', '.3333333333', '..33333333.', '...2222....', '....22.....'], // a rubber duck that learned to fly

    cone: ['...3...', '...3...', '..333..', '..111..', '.33333.', '.11111.', '.33333.', '3333333'],
    duck: ['.....333.', '.....3033', '3....333.', '33333333.', '32222333.', '33333333.', '.333333..'],
    parcel: PARCEL, stack: [...SHORT, ...PARCEL], two: PARCEL.map(r => r + '.' + r),
  };
  // The street, seen from above. Most are the same above and below their middle, so only the upper half is here. Everything drives to the right, but for what is turned.
  const both = rows => [...rows, ...[...rows].reverse()], turned = rows => rows.map(r => [...r].reverse().join(''));
  const VAN = both(['.33333333333.33.', '3333333333330333', '3322222222330033', '3323333332330033']), CAR = both(['.333333333333.', '31111111111113', '31001111001113', '31001111001113']);
  const STREET = {
    car: CAR, oncoming: turned(CAR), parked: both(['.222222222222.', '20000000000002', '20220000220002', '20220000220002']),
    bike: ['........2...', '....333..2..', '...33333.2..', '222333332222', '...33333.2..', '....333..2..', '........2...'], scooter: ['3333.33..2.', '3113333332.', '311333333333', '3113333332.', '3333.33..2.'],
    bin: ['..333..', '.32223.', '3222223', '3233323', '3222223', '.32223.', '..333..'], block: ['33333', '30023', '30223', '32203', '32003', '30023', '30223', '32203', '32003', '33333'], duck: THINGS.duck,
  };
  // The owl with its arms up, its eyes squeezed shut and its teeth clenched. Left and right are the same.
  const LIFTER = [
    '..333.......................333..',
    '..333....22...........22....333..',
    '..333....222.........222....333..',
    '..333....222222222222222....333..',
    '..333...22222222222222222...333..',
    '..333...20022222222222002...333..',
    '..3333..22200222222200222..3333..',
    '.333333.22222002220022222.333333.',
    '333333332220022232220022233333333',
    '333333332002222333222200233333333',
    '333333332222222333222222233333333',
    '.333333.22222222322222222.333333.',
    '..333...22020202020202022...333..',
    '........22020202020202022........',
    '.........222222222222222.........',
    '..........2222222222222..........',
  ];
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
      for (const t of g.things) if (t.x - g.at < W && t.x + t.w > g.at) picture(THINGS[t.kind], t.x - g.at, GROUND + 1 - t.up - t.h);
      picture(DOOR, g.home - g.at + 4, GROUND + 1 - DOOR.length);
      const top = GROUND + 1 - TALL - g.y, legs = LEGS[g.y > 0 ? 2 : g.wait > 0 ? 0 : Math.floor(g.at / 7) % 2];
      if (g.phase === 'crash') { [...OWL].reverse().forEach((row, j) => picture([row], X + (j % 3 - 1) * 2, GROUND + 1 - OWL.length + j)); return middle('OUCH', 4, 3, 2); }
      if (g.low) picture([...FLAT, STEPS[Math.floor(g.at / 7) % 2]], X, GROUND + 1 - PT.HOP.LOW - g.y); else picture([...OWL, ...legs], X, top);
      if (g.wait > 0) { text('LEFT', 30, 3, 3); text('CROUCH', 60, 3, 2); text('RIGHT', 30, 13, 3); text('JUMP', 66, 13, 2); return; }
      if (g.phase === 'home') return middle('DELIVERED!', 6, 3);
      const left = String(g.things.length - g.over);
      text(left, W - wide(left) - 1, 1, 2);
    }
    function sign(words) { const w = wide(words), x = Math.round((W - w) / 2); for (let i = -3; i < w + 3; i++) for (let j = 9; j < 23; j++) put(x + i, j, j === 9 || j === 22 || i === -3 || i === w + 2 ? 3 : 0); text(words, x, 13, 3); }
    function street(g) {
      const { X, WIDE, LANE } = PT.VAN, along = Math.floor(g.at), done = Math.round(g.at / g.home * (W - 1));
      for (let i = 0; i < W; i++) { put(i, 0, i <= done ? 3 : 1); put(i, H - 1, 2); if ((i + along) % 12 < 5) { put(i, 12, 1); put(i, 22, 1); } } // the top row shows how far it is
      const home = X + WIDE + 2 + g.home - g.at; // a roof, with the door where the van stops
      for (let i = 0; i < 26; i++) for (let j = 2; j < H - 1; j++) put(home + i, j, i === 0 ? 3 : i % 4 === 0 || j === 16 ? 2 : (i + j) % 2);
      for (const t of g.things) { const x = g.left(t, g.at), rows = STREET[t.kind]; if (x < W && x + t.w > 0) { const top = 3 + t.lane * LANE + Math.floor((8 - rows.length) / 2); picture(rows, x, top); if (t.kind === 'oncoming') for (const j of [1, 6]) for (let i = 2; i < 9; i++) put(x - i, top + j + (i > 5 ? j > 3 ? 1 : -1 : 0), i < 5 ? 2 : 1); } } // headlights come towards you
      const hit = g.phase === 'crash', y = 3 + g.y;
      if (hit) { VAN.forEach((row, j) => picture([row], X + (j % 3 - 1) * 2, y + j)); for (let i = 0; i < 12; i++) put(X + WIDE + Math.cos(i * 0.52) * 7, y + 4 + Math.sin(i * 0.52) * 7, 2); return sign('OUCH'); }
      picture(VAN, X, y);
      if (g.wait > 0) { text('LEFT', 40, 4, 3); text('UP', 76, 4, 2); text('RIGHT', 40, 22, 3); text('DOWN', 76, 22, 2); return; }
      if (g.phase === 'home') return sign('DELIVERED!');
      if (Math.floor(g.at / 5) % 2) { put(X - 2, y + 2, 1); put(X - 3, y + 1, 1); } // the exhaust
    }
    // The owl pushes the package one of four stages on. At the last one it bursts, and prize is what was in it.
    const stop = n => 14 + n * 22;
    function pushing({ n, at, prize }) {
      const way = Math.min(1, at / 1300), x = stop(n - 1) + (stop(n) - stop(n - 1)) * way, burst = n === 4 ? at - 1300 : -1;
      for (let i = 0; i < W; i++) put(i, GROUND + 1, 2);
      for (let i = 1; i <= 4; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 6; k++) put(stop(i) + 1 + k, GROUND + 2 + j, i < n || i === n && way === 1 ? 3 : 1);
      picture([...OWL, ...LEGS[way < 1 ? Math.floor(at / 130) % 2 : 0]], x - 9, GROUND + 1 - TALL);
      if (burst < 0) { picture(PARCEL, x, GROUND - 7); return middle(n < 4 ? `EXTRA BALL ${n}/4` : 'EXTRA BALL', 2, 2); }
      for (let i = 0; i < 26; i++) { const a = i * 2.4, r = burst / 14 * (0.5 + i % 5 / 6), up = burst / 260; put(x + 4 + Math.cos(a) * r, GROUND - 4 + Math.sin(a) * r * 0.7 + up * up, 3 - Math.min(2, Math.floor(burst / 450))); }
      const y = GROUND - 4 - Math.abs(Math.sin(burst / 330)) * 9;
      for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (i * i + j * j < 12) put(x + 4 + i, y + j, i === -1 && j === -1 ? 1 : 3);
      if (Math.floor(burst / 160) % 3) middle(prize, 2, 3);
    }
    // g.lift: a heavy parcel. It sinks while the owl gets tired, its muscles swell, and the bar shows how long it is up.
    function lifting(g) {
      const { side, ticks } = g.lift, t = Math.min(1, g.tired[side]), beat = Math.floor(g.ticks / 6) % 2, x = 6 + (t > 0.5 ? beat : 0), top = GROUND + 1 - LIFTER.length, y = top - 9 + Math.round(t * 4);
      for (let i = 0; i < W; i++) put(i, GROUND + 1, 2);
      picture(LIFTER, x, top);
      if (beat) for (let j = 6; j < 12; j++) for (const i of [-1, 33]) put(x + i, top + j, 3);
      for (let j = 0; j < 10; j++) for (let i = -3; i < 36; i++) { const edge = j === 0 || j === 9 || i === -3 || i === 35, tape = i > 12 && i < 20 && j < 5; put(x + i, y + j, edge ? 3 : tape && (i === 13 || i === 19 || j === 4) ? 2 : 0); }
      if (t > 0.4) for (const [i, j] of [[-3, 1], [35, 3], [-4, 13], [36, 12]]) put(x + i, top + j + Math.floor(g.ticks / 12) % 3, 2); // sweat
      if (Math.floor(g.ticks / 10) % 3) text(side ? 'TAP LEFT!' : 'TAP RIGHT!', 54, 4, 3);
      const wide = 69, done = ticks / (PT.PINBALL.LIFT.step * 3) * wide;
      for (let i = 0; i <= wide; i++) for (let j = 0; j < 6; j++) put(54 + i, 17 + j, i <= done ? 3 : j % 5 === 0 || i % 23 === 0 ? 1 : 0);
    }
    function count(words, x, n, of) { // a word, and a box for each one that is done
      text(words, x, 23, 2);
      x += wide(words) + 2;
      for (let i = 0; i < of; i++) for (let j = 0; j < 5; j++) for (let k = 0; k < 5; k++) if (i < n || j % 4 === 0 || k % 4 === 0) put(x + i * 7 + k, 24 + j, i < n ? 3 : 1);
    }
    return {
      // The same picture for the OLED of a Simple Touch, which has one strength: the dim lights become every other dot.
      bits(ram) {
        ram.fill(0);
        for (let i = 0; i < now.length; i++) { const x = i % W, y = i / W | 0; if (now[i] > 1 || now[i] && (x + y) % 2) ram[(y >> 3) * W + x] |= 1 << (y & 7); }
        return ram;
      },
      // n: 1 to 4. prize: what comes out at 4.
      push(n, prize = 'EXTRA BALL') { message = { n, prize, at: 0, ms: n < 4 ? 2100 : 3600 }; },
      // Shows up to two lines for so many milliseconds.
      say(lines, ms = 1500) { message = { lines, ms }; },
      clear() { message = null; },
      // g: the state of js/pinball.js. dt: milliseconds since the last time. best: the highest score so far.
      draw(g, dt, best = 0) {
        now.fill(0);
        if (message && (message.ms -= dt) <= 0) message = null; else if (message?.n) message.at += dt;
        const blink = Math.floor(g.ticks / 40) % 2;
        if (g.phase === 'hop') (g.hop.state.van ? street : run)(g.hop.state);
        else if (g.lift && g.lift.ticks > 20) lifting(g);
        else if (message?.n) pushing(message);
        else if (message) {
          const [a, b] = message.lines, big = wide(a, 2) <= W ? 2 : 1;
          middle(a, b ? big > 1 ? 3 : 6 : big > 1 ? 9 : 12, 3, big);
          if (b) middle(b, 22, 2);
        } else if (g.phase === 'ready') { middle('PARCEL', 2, 3, 2); middle('PINBALL', 20, 2); } else if (g.tilt) { if (blink) middle('TILT', 9, 3, 2); } else {
          middle(String(g.score), 3, 3, 2);
          if (g.phase === 'over') middle(blink ? 'GAME OVER' : `BEST ${best}`, 22, 2);
          else {
            const saved = g.save > PT.PINBALL.GRACE;
            if (g.phase === 'lane') { text(g.lock ? 'SECOND' : `BALL${g.ball}`, 2, 23, 2); text('LAUNCH', 90, 23, 2); }
            else if (g.ticks % 480 < 240 && g.chores) { text('CHORES', 2, 23, 2); ['RAMP', 'LATE', 'STOCK'].forEach((w, i) => { if (!g.chores[i]) text(w, [42, 70, 98][i], 23, blink ? 3 : 1); }); }
            else if (g.lock === 1) count('FREE', 26, g.free.filter(Boolean).length, g.free.length);
            else if (g.lock && g.ticks % 360 < 200 && g.balls.some(b => b.wait)) { if (blink) middle(g.balls.some(b => b.wait && b.rail) ? 'NOW THE STOCK' : 'NOW THE RAMP', 23, 3); }
            else if (g.lock) { count('RAMP', 14, +g.balls.some(b => b.wait && b.rail), 1); count('STOCK', 76, +g.balls.some(b => b.wait && b.pocket), 1); }
            else if (g.multi) { count('EXTRA', 2, g.push, 4); count('BALL', 75, g.more, 4); }
            else if (saved && g.ticks % 480 < 240) middle('BALL SAVE', 23, 2);
            else if (g.pot && g.ticks % 720 < 200) middle(`OVERTIME ${g.pot}`, 23, 2);
            else if (g.magnet && g.ticks % 480 < 240) middle('MAGNET ON', 23, 2);
            else { text(`BALL${g.ball}`, 2, 23, 2); count('STOCK', 36, g.fed, 3); count('RUN', 89, g.row, 3); }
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
