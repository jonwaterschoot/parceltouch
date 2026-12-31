/* Draws the duck throw of the bug hunt, js/throw.js: the owl, stacks of boxes, wind and flying ducks.
   It keeps the aim and shows a throw at the speed it flies. Knows no points, texts or sounds: js/hunt.js does those, and js/ducks.js in the parcel game. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const GLITCH = 700, LINE = 3 / 8; // milliseconds, and the share of the way that the guide line shows at most
  const SETTLE = 1900, AGAIN = 250; // milliseconds after a hit and after a miss
  const CLOUDS = [[20, 22, 34], [95, 40, 26], [150, 14, 40], [60, 62, 22]];
  const SIGNS = [0b111101101101111, 0b010110010010111, 0b001010100010001, 0b100010001010100, 0b010000010010100, 0b000111000111000, 0b011010110010011, 0b110010011010110]; // 3 by 5, for what is left of a bug
  // 1 to 5, from what the wind does to a duck. 0 is no wind.
  PT.windStrength = w => w ? Math.max(1, Math.min(5, Math.round((Math.abs(w) - 2) / 2))) : 0;

  // The aim changes all sounds. Direction is a filter: it closes to the left and takes the bass away to the right.
  // Force is grit and echo. side: -1 to 1. f, the force, and base, where the echo knob is, are from 0 to 1, and so is what comes back.
  PT.throwSound = (side, f, base) => ({ filter: Math.abs(side) < 0.02 ? 0.5 : 0.5 + Math.sign(side) * Math.sqrt(Math.abs(side)) * (side < 0 ? 0.46 : 0.4), echo: Math.min(1, base * 0.2 + f * 0.9), dirt: 0.2 + f * 0.7 });

  const HTML = `<div class="stand"><div class="view"><canvas class="sky" width="180" height="160"></canvas><canvas class="boxes" width="180" height="160"></canvas><div class="owl"></div>
    <canvas class="front" width="180" height="160" role="img" aria-label="The owl, stacks of boxes and the creatures on them. Drag to aim."></canvas></div><button id="throw">Throw <small id="at"></small></button></div>`;
  // host: gets the picture and the Throw button. css: yard.css. o.parts(c): a creature as a list of [x, y, w, h, colour].
  // o.aim(aim, force): the aim changed. o.touch(event, kind): the duck touches something. o.landed(event): it lies still.
  // o.still: no movement for people who asked for less of it.
  PT.createYard = function (host, o) {
    const { W, H, FLOOR, X, COLS, HALF, BOX } = PT.THROW, C = PT.art.colours, KINDS = [...PT.KINDS], still = o.still;
    host.innerHTML = HTML;
    const $ = name => host.querySelector('.' + name), field = $('view');
    let hunt = null, g = null, aim = 84, force = 70, goal = null, flight = null, view = { wind: 0, out: [] }, trail = [], litter = [], bits = [];
    let time = 0, drift = 0, ticks = 0, due = 0, turn = 0, running = 0, last = 0; // turn: goes up with every view, so that a late timer does nothing
    $('owl').innerHTML = PT.art.courier;

    const r = (c, x, y, w, k, h = w) => { c.fillStyle = C[k]; c.fillRect(Math.round(x), Math.round(y), w, h); };
    const sheet = (w, h, fn) => { const s = Object.assign(document.createElement('canvas'), { width: w, height: h }); fn(s.getContext('2d')); return s; };
    const head = (c, kind, x, y) => { for (let j = 0; j < 15; j++) for (let i = 0; i < 20; i++) { const q = PT.art.head(KINDS[kind], i, j); if (q) r(c, x + i, y + j, 1, q); } };
    const HEADS = KINDS.map((_, kind) => sheet(20, 15, c => head(c, kind, 0, 0)));
    const DUCK = sheet(12, 12, c => { for (const [x, y, w, k, h] of [[2, 6, 8, 'o', 2], [3, 8, 6, 'o', 1], [6, 2, 4, 'o', 4], [10, 4, 2, 'h', 1], [8, 3, 1, 'd', 1], [3, 6, 3, 'p', 1]]) r(c, x, y, w, k, h); });
    // The middle of the duck is at x, y. angle in radians.
    function duck(c, x, y, right, angle = 0) {
      c.save(); c.translate(Math.round(x), Math.round(y)); c.rotate(angle); if (!right) c.scale(-1, 1);
      c.imageSmoothingEnabled = false; c.drawImage(DUCK, -6, -6); c.restore();
    }
    const topOf = b => FLOOR - b.stack * BOX;
    // The ground, the boxes and the creatures. When every place is for one kind of head, that head is printed on the boxes.
    function paint() {
      const c = $('boxes').getContext('2d');
      c.clearRect(0, 0, W, H);
      r(c, 0, FLOOR, W, 'm', 1); r(c, 0, FLOOR + 1, W, 'n', H);
      for (let x = 0; x < W; x += 3) if (x * 7 % 5 < 3) r(c, x, FLOOR - 1, 2, 'g', 1);
      for (const b of view.out) {
        const x = COLS[b.place], print = b.type !== undefined;
        for (let s = 0; s < b.stack; s++) {
          const y = FLOOR - (s + 1) * BOX;
          r(c, x - HALF, y, HALF * 2, 'n', BOX);
          if (print && s === b.stack - 2) continue; // the two top boxes are one, with the head on it
          r(c, x - HALF, y, HALF * 2, 'b', 1);
          if (!print || s < b.stack - 2) { r(c, x - 2, y + 1, 4, 'm', BOX - 1); r(c, x + 5, y + 4, 5, 'l', 3); }
        }
        if (b.stack) for (const side of [-HALF, HALF - 1]) r(c, x + side, topOf(b), 1, 'b', b.stack * BOX);
        if (print) c.drawImage(HEADS[b.type], x - 10, topOf(b) + 6);
        if (!b.gone && !(b.glitch > time)) c.drawImage(b.art, x - 10, topOf(b) - 22);
      }
    }
    const wrap = (v, n) => ((v % n) + n) % n;
    // Stars, and in the wind also light clouds and specks that go along with it.
    function sky() {
      const c = $('sky').getContext('2d'), wind = Math.abs(view.wind), d = Math.sign(view.wind);
      r(c, 0, 0, W, 'd', H);
      for (let i = 0; i < 40; i++) r(c, (i * 67) % W, (i * 41) % 100, 1, i % 3 ? 'n' : 'm');
      if (!wind) return;
      CLOUDS.forEach(([x, y, w], i) => {
        const at = wrap(x + drift * (0.5 + i % 2 * 0.25), W + 60) - 50;
        c.globalAlpha = 0.5;
        r(c, at + 5, y - 6, w * 0.4 | 0, 'm', 4); r(c, at + w * 0.35, y - 9, w * 0.35 | 0, 'm', 7); r(c, at, y - 2, w, 'm', 5);
        c.globalAlpha = 0.35; r(c, at + w * 0.35, y - 9, w * 0.35 | 0, 'b', 1); r(c, at + 5, y - 6, w * 0.3 | 0, 'b', 1);
      });
      c.globalAlpha = 0.75;
      const long = 1 + wind * 0.8 | 0;
      for (let i = 0; i < 8 + wind * 3; i++) {
        const x = wrap(i * 53 + drift * (1.6 + i % 3 * 0.5), W + 20) - 10, y = (i * 37) % 128 + Math.sin(time / 500 + i) * 3;
        r(c, d > 0 ? x : x - long, y, long, i % 4 ? 'b' : 'g', 1);
      }
      c.globalAlpha = 1;
      windsock(c, PT.windStrength(view.wind), d);
    }
    // It lifts and gets longer in more wind. Below it are five bars.
    function windsock(c, n, d) {
      const x = X - d * 14, y = 7, down = (1 - n / 5) * 0.95, wave = still ? 0 : 1 + n * 0.25;
      r(c, x - 1, y - 2, 2, 'b', 20); r(c, x - 2, y - 3, 4, 'l', 1);
      for (let i = 0; i < 10 + n * 4; i++) { // one column at a time, thinner to the end
        const at = i * Math.cos(down), high = Math.max(2, 8 - i * 0.18 | 0), low = i * Math.sin(down) + Math.sin(i * 0.4 - time * 0.004 * (1 + n)) * wave * i / 24;
        r(c, x + d * (2 + at), y + (8 - high) / 2 + low, 2, i / 5 & 1 ? 'l' : 'h', high);
      }
      for (let i = 0; i < 5; i++) r(c, X - 14 + (d > 0 ? i : 4 - i) * 6, 30, 4, i < n ? 'o' : 'm', 3);
    }
    // A bug bursts into pixels, and those fly up as signs in straight columns.
    function pop(b) {
      if (still) return;
      const art = b.art.getContext('2d').getImageData(0, 0, 20, 22).data;
      for (let i = 0; i < 46; i++) {
        const x = Math.random() * 20 | 0, y = Math.random() * 22 | 0, k = (y * 20 + x) * 4;
        if (art[k + 3]) bits.push({ x: COLS[b.place] - 10 + x, y: topOf(b) - 21 + y, vx: (x - 10) * 9 + Math.random() * 20 - 10, vy: -20 - Math.random() * 60, rise: 45 + Math.random() * 75, born: time, life: 1300 + Math.random() * 1100, colour: `rgb(${art[k]},${art[k + 1]},${art[k + 2]})`, sign: Math.random() * 8 | 0 });
      }
    }
    function drawBits(c, dt) {
      bits = bits.filter(b => time - b.born < b.life && b.y > -30);
      for (const b of bits) {
        const age = time - b.born, early = age < 260;
        b.x += b.vx * dt / 1000; b.y += b.vy * dt / 1000;
        b.vx *= Math.pow(0.004, dt / 1000);
        if (early) { c.fillStyle = b.colour; c.fillRect(Math.round(b.x), Math.round(b.y), 2, 2); continue; }
        b.vy += (-b.rise * 1.6 - b.vy) * Math.min(1, dt / 220);
        const fade = 1 - age / b.life, x = Math.round(b.x / 4) * 4;
        for (let t = 0; t < 4; t++) { // a sign with its trail below it
          const y = Math.round(b.y / 2) * 2 + t * 6, s = SIGNS[(b.sign + t + (age / 130 | 0)) % 8];
          c.globalAlpha = Math.max(0, fade * (1 - t * 0.27));
          c.fillStyle = t ? C.g : C.l;
          for (let i = 0; i < 15; i++) if (s >> (14 - i) & 1) c.fillRect(x + i % 3, y + (i / 3 | 0), 1, 1);
        }
        c.globalAlpha = 1;
      }
    }
    // A hit feature: slices that jump sideways, with red and green ghosts.
    function glitch(c, b) {
      b.ghosts ||= ['h', 'g'].map(k => sheet(20, 22, s => { s.drawImage(b.art, 0, 0); s.globalCompositeOperation = 'source-in'; r(s, 0, 0, 20, k, 22); }));
      const x = COLS[b.place] - 10, y = topOf(b) - 22, n = time / 60 | 0, left = still ? 0 : (b.glitch - time) / GLITCH;
      for (let j = 0; j < 22; j += 3) {
        const q = Math.sin((j + 1) * 91.7 + n * 47.3), dx = Math.round(q * 7 * left);
        if (still || Math.abs(q) > 0.4) b.ghosts.forEach((s, i) => c.drawImage(s, 0, j, 20, 3, x + dx + (i ? 2 : -2), y + j, 20, 3));
        c.drawImage(b.art, 0, j, 20, 3, x + dx, y + j, 20, 3);
      }
    }
    const ready = () => !!g && !flight && g.phase === 'hunt' && !g.due;
    function draw(dt) {
      const c = $('front').getContext('2d');
      c.clearRect(0, 0, W, H);
      trail.forEach(([x, y], i) => { if (i % 5 === 0) r(c, x, y, 1, 'b'); }); // where the last one went
      for (const b of view.out) if (b.glitch > time) glitch(c, b); else if (b.glitch) { b.glitch = 0; paint(); }
      for (const l of litter) duck(c, l.x, l.y, l.right, l.angle);
      for (const b of view.out) if (b.duck) { // it takes the place of the bug, with a waggle that dies out
        const t = (time - b.duck.at) / 1000, k = still ? 1 : Math.min(1, t / 0.14), way = still ? 0 : Math.exp(-t * 3.2), low = topOf(b) - 3;
        duck(c, b.duck.x + (COLS[b.place] - b.duck.x) * k, b.duck.y + (low - b.duck.y) * k - Math.abs(Math.sin(t * 9)) * 5 * way, b.duck.right, Math.sin(t * 17) * 0.5 * way);
      }
      if (ready()) {
        const { path, clear } = hunt.fly(Math.round(aim), Math.round(force)), n = Math.round(Math.min(g.guide, clear * LINE));
        for (let i = 2; i < n; i += 3) { c.globalAlpha = 1 - i / n; r(c, path[i][0] - 1, path[i][1] - 1, 2, 'l'); }
        c.globalAlpha = 1;
        duck(c, path[1][0], path[1][1] - 2, aim > 63);
      }
      if (flight && !flight.down) { const i = Math.min(ticks, flight.path.length - 1); duck(c, ...flight.path[i], flight.right, flight.angles[i]); }
      drawBits(c, dt);
    }
    // How far a duck has turned: slowly in the air, and by the distance once it rolls. It comes to rest on a side.
    function angles({ path, clear }) {
      let a = 0;
      const all = path.map(([x], i) => { const dx = i ? x - path[i - 1][0] : 0; return a += i < clear ? dx * 0.02 : dx / 5; });
      const end = all.length - 1, off = Math.round(all[end] / (Math.PI / 2)) * Math.PI / 2 - all[end];
      for (let i = Math.max(clear, end - 24); i <= end; i++) all[i] += off * (1 - (end - i) / 25);
      return all;
    }
    function touch(e) {
      const b = view.out.find(b => b.place === e.place), [x, y] = flight.path[Math.min(e.t, flight.path.length - 1)];
      if (e.type === 'bug') { b.gone = true; b.duck = { x, y, right: flight.right, at: time }; flight.down = true; paint(); pop(b); }
      if (e.type === 'feature') { b.glitch = time + GLITCH; paint(); }
      o.touch(e, b?.kind);
    }
    function land() {
      const e = flight, id = turn, [x, y] = e.path.at(-1), out = e.events.some(v => v.type === 'out');
      trail = e.path.slice(0, e.clear);
      e.landed = e.down = true;
      if (!e.bug && !out) litter.push({ x, y, right: e.right, angle: e.angles.at(-1) });
      o.landed(e, out);
      setTimeout(() => {
        if (id !== turn) return;
        flight = null;
        if (e.bug) hunt.send('settle'); else o.ready();
      }, e.bug ? SETTLE : AGAIN);
    }
    function frame(now) {
      if (!running) return;
      const dt = Math.min(60, now - (last || now));
      last = now;
      time += dt;
      if (!still && !g.paused) drift += view.wind * dt * 0.007;
      if (goal) { // the aim of a developer
        const step = dt / 12, near = (a, b) => Math.abs(b - a) <= step ? b : a + Math.sign(b - a) * step;
        change(near(aim, goal[0]), near(force, goal[1]));
        if (aim === goal[0] && force === goal[1]) goal = null;
      }
      if (flight && !flight.landed) {
        due += dt;
        while (due >= 1000 / 60) { ticks++; due -= 1000 / 60; }
        if (still) ticks = 1e4;
        while (flight.next < flight.events.length && flight.events[flight.next].t <= ticks) touch(flight.events[flight.next++]);
        if (ticks >= flight.path.length) land();
      } else due = 0;
      sky();
      draw(dt);
      running = requestAnimationFrame(frame);
    }
    const clamp = v => Math.max(0, Math.min(127, v));
    function change(a, f) { aim = goal ? clamp(a) : Math.round(clamp(a)); force = goal ? clamp(f) : Math.round(clamp(f)); o.aim(Math.round(aim), Math.round(force)); }
    // From a person. A developer aims without help.
    function set(a, f) { if (!g?.hired) change(a, f); }

    // Dragging moves from where the aim was, so a finger never has to cover the bug.
    let from = null;
    field.addEventListener('pointerdown', e => { if (from || e.button) return; from = { id: e.pointerId, x: e.clientX, y: e.clientY, aim, force }; field.setPointerCapture(e.pointerId); });
    field.addEventListener('pointermove', e => { if (from?.id === e.pointerId) { const k = 127 / field.clientWidth; set(from.aim + (e.clientX - from.x) * k, from.force + (from.y - e.clientY) * k); } });
    for (const x of ['pointerup', 'pointercancel']) field.addEventListener(x, e => { if (from?.id === e.pointerId) from = null; });

    function show() {
      turn++;
      flight = goal = null; trail = []; litter = []; bits = still ? [] : bits;
      const typed = g.types.length && PT.FILES[g.file].typed;
      view = { wind: g.wind, out: g.out.map(b => ({ ...b, type: typed ? g.types[b.place] : undefined, art: sheet(20, 22, c => { c.drawImage(HEADS[b.kind], 0, 4); for (const [x, y, w, h, k] of o.parts(b)) r(c, x, y, w, k, h); }) })) };
      if (g.hired) goal = [...hunt.best()];
      paint();
    }
    const angle = () => { const a = Math.round((aim - 63.5) / 63.5 * 75); return `${Math.abs(a)}° ${a < 0 ? 'left' : 'right'}`; };
    return {
      show, set, ready, angle,
      said: () => `${angle()}, force ${Math.round(force / 1.27)}`,
      effects: base => PT.throwSound(Math.round(aim) / 63.5 - 1, Math.round(force) / 127, base),
      get aim() { return Math.round(aim); }, get force() { return Math.round(force); }, get flying() { return !!flight; },
      // The duck throw is on the page, or no longer.
      open(h) { hunt = h; g = h.state; show(); if (!running) { last = 0; running = requestAnimationFrame(frame); } },
      close() { turn++; cancelAnimationFrame(running); running = 0; flight = goal = g = null; bits = []; },
      // Lands the duck at once: behind another tab nothing is drawn.
      finish() { if (flight && !flight.landed) { flight.events.slice(flight.next).forEach(touch); flight.next = flight.events.length; land(); } },
      // A throw by js/throw.js, to show now.
      toss(e) {
        goal = null;
        change(e.aim, e.force);
        flight = { ...e, right: e.aim > 63, angles: angles(e), next: 0, down: false };
        ticks = 0; trail = [];
        const owl = $('owl');
        owl.classList.remove('toss'); void owl.offsetWidth; owl.classList.add('toss');
      },
    };
  };
})(globalThis);
