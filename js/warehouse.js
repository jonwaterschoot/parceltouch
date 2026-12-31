/* Draws the warehouse duel, js/duel.js: the hall, racks and pallets, the two employees and flying ducks.
   It shows a throw at the speed it flies. Knows no points, texts or sounds: js/play-duel.js does those.
   PT.hall has the parts that stand still, also for the screen in the playground. */
(function (root) {
  const PT = root.PT = root.PT || {}, C = PT.art.colours, { W, H, FLOOR, CELL, ROW, ROOF, LAMPS, LAMP, TALL } = PT.DUEL;
  const COLOURS = ['g', 'p']; // of the left and the right employee, as in PT.art.crew
  const r = (c, x, y, w, h, k) => { c.fillStyle = C[k]; c.fillRect(Math.round(x), Math.round(y), w, h); };
  const sheet = (w, h, fn) => { const s = Object.assign(document.createElement('canvas'), { width: w, height: h }); fn(s.getContext('2d')); return s; };

  // The two creatures that also sort the parcels in autoplay, twice as large.
  const CREW = PT.art.crew.map(text => sheet(14, TALL, c => {
    for (const [, x, y, w, k] of text.matchAll(/<rect x="(\d+)" y="(\d+)" width="(\d+)"[^>]*?fill="var\(--(\w)\)"/g)) r(c, x * 2, y * 2, w * 2, 2, k);
  }));
  const BOARD = CREW.map(art => sheet(18, TALL + 2, c => { // of cardboard, for the night shift: a brown edge, dull colours and a foot
    for (const [x, y] of [[1, 1], [3, 1], [2, 0], [2, 2]]) c.drawImage(art, x, y);
    c.globalCompositeOperation = 'source-in'; r(c, 0, 0, 18, TALL + 2, 'o'); c.globalCompositeOperation = 'source-over';
    c.drawImage(art, 2, 1);
    for (let y = 3; y < TALL; y += 3) { c.globalCompositeOperation = 'source-atop'; c.globalAlpha = 0.4; r(c, 0, y, 18, 1, 'd'); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    r(c, 3, TALL, 12, 2, 'o');
  }));
  const GHOSTS = CREW.map(art => ['h', 'l'].map(k => sheet(14, TALL, c => { c.drawImage(art, 0, 0); c.globalCompositeOperation = 'source-in'; r(c, 0, 0, 14, TALL, k); })));
  const DUCK = sheet(12, 12, c => { for (const [x, y, w, k, h] of [[2, 6, 8, 'o', 2], [3, 8, 6, 'o', 1], [6, 2, 4, 'o', 4], [10, 4, 2, 'h', 1], [8, 3, 1, 'd', 1], [3, 6, 3, 'p', 1]]) r(c, x, y, w, h, k); }); // as in js/yard.js
  function duck(c, x, y, right, angle = 0) {
    c.save(); c.translate(Math.round(x), Math.round(y)); c.rotate(angle); if (!right) c.scale(-1, 1);
    c.imageSmoothingEnabled = false; c.drawImage(DUCK, -6, -6); c.restore();
  }

  // A parcel, one for each kind of head: the label has its colour.
  function parcel(c, x, y, kind) {
    const label = 'ghpo'[kind - 1];
    r(c, x, y, CELL, ROW, 'd');
    r(c, x, y, CELL - 1, ROW - 1, kind % 2 ? 'b' : 'm');
    r(c, x, y, CELL - 1, 1, kind % 2 ? 'l' : 'b');
    r(c, x + 5, y + 1, 2, ROW - 2, kind % 2 ? 'm' : 'n');
    r(c, x + (kind < 3 ? 1 : 7), y + 4, 3, 4, label);
  }
  function stack(c, s) {
    const x = s.x * CELL, high = s.rows.length;
    s.rows.forEach((row, j) => row.forEach((kind, i) => {
      const y = FLOOR - (j + 1) * ROW;
      if (s.type === 'rack') r(c, x + i * CELL, y, CELL, ROW, 'd');
      if (kind) parcel(c, x + i * CELL, y, kind);
    }));
    if (s.type === 'rack') { // two posts and a shelf under every row
      for (let j = 0; j < high; j++) r(c, x, FLOOR - j * ROW - 1, s.w * CELL, 1, 'o');
      for (const a of [x - 1, x + s.w * CELL - 1]) { r(c, a, FLOOR - high * ROW - 3, 2, high * ROW + 3, 'o'); for (let y = FLOOR - high * ROW; y < FLOOR; y += 4) r(c, a, y, 1, 1, 'd'); }
    } else { r(c, x, FLOOR, s.w * CELL, 1, 'l'); for (let i = 0; i <= s.w; i++) r(c, x + i * CELL - (i ? 3 : 0), FLOOR + 1, 3, 2, 'b'); } // the pallet
  }
  // lit: as it looks in the light of a lamp.
  function hall(c, lit) {
    const wide = W;
    r(c, 0, 0, W, H, 'd');
    for (let y = 12; y < FLOOR; y++) for (let x = 0; x < wide; x++) { // light is more dots
      if (lit ? (x + y) % 2 === 0 : (x + (y % 8 >> 2) * 4) % 8 === 0 && y % 4 === 0) r(c, x, y, 1, 1, 'n');
    }
    // Far away: more racks, and the door of a dock.
    for (const [x, w, h] of [[0, 50, 96], [56, 58, 112], [246, 58, 112], [310, 50, 96]]) for (let y = FLOOR - h; y < FLOOR; y += 16) {
      r(c, x, y, w, 1, 'm');
      for (let i = 0; i < w - 8; i += 9) if ((x + i * 7 + y * 3) % 5) r(c, x + i + 1, y + 16 - 6 - (i + y) % 6, 8, 6 + (i + y) % 6, lit ? 'm' : 'n');
      r(c, x, y, 1, 16, 'm'); r(c, x + w - 1, y, 1, 16, 'm');
    }
    r(c, 134, FLOOR - 74, 92, 74, 'm'); r(c, 138, FLOOR - 70, 84, 70, 'n');
    for (let y = FLOOR - 66; y < FLOOR; y += 6) r(c, 138, y, 84, 1, 'd');
    for (const [y, w] of [[0, wide], [9, wide]]) r(c, 0, y, w, 1, 'm'); // the roof
    for (let x = 0; x < wide; x += 9) for (let i = 0; i < 9; i++) r(c, x + i, x / 9 % 2 ? i : 9 - i, 1, 1, 'm');
    r(c, 0, FLOOR, wide, H - FLOOR, 'm'); r(c, 0, FLOOR, wide, 1, 'b');
    for (let x = 0; x < wide; x += 12) for (let i = 0; i < 4; i++) r(c, x + i, FLOOR + 5 + i, 6, 1, 'o');
  }
  // The light of the lamps on the walls. bright: the hall as it looks in the light.
  function light(c, look, bright) {
    c.save();
    c.beginPath();
    look.lamps.forEach((a, i) => {
      const s = Math.sin(a), k = Math.cos(a), at = (side, along) => [LAMPS[i] + side * k + along * s, ROOF - side * s + along * k], end = LAMP.cord + 3, far = 260;
      [at(-7, end), at(7, end), at(7 + far * 0.42, end + far), at(-7 - far * 0.42, end + far)].forEach((p, n) => n ? c.lineTo(...p) : c.moveTo(...p));
      c.closePath();
    });
    c.clip();
    c.drawImage(bright, 0, 0);
    c.restore();
  }
  // What moves under the roof: the lamps, the sky crane on its belt, and ducks that got stuck. look: from js/duel.js.
  function roof(c, look, stuck, belt = 0) {
    r(c, 0, ROOF, W, 2, 'n');
    for (let x = belt % 6 - 6; x < W; x += 6) r(c, x, ROOF, 3, 1, 'b');
    look.lamps.forEach((a, i) => {
      // Pixel by pixel, so that it stays sharp at every angle. along and side: the place on the lamp, from where its cord hangs.
      const s = Math.sin(a), k = Math.cos(a), top = LAMP.cord - LAMP.high;
      for (let y = 0; y < 30; y++) for (let x = -30; x <= 30; x++) {
        const along = Math.round(x * s + y * k), side = Math.abs(Math.round(x * k - y * s)), j = along - top;
        const colour = along < 0 ? '' : j < 0 ? side ? '' : 'b' : j < 2 ? side < 5 ? 'b' : '' : j < 5 ? side < 9 ? 'b' : '' : j < 7 && side < 7 ? 'l' : '';
        if (colour) r(c, LAMPS[i] + x, ROOF + y, 1, 1, colour);
      }
    });
    for (const [x, y, kind] of look.cranes) {
      if (x < -12 || x > W + 12) continue;
      r(c, x - 5, ROOF - 2, 10, 4, 'o'); r(c, x - 4, ROOF + 2, 2, 2, 'l'); r(c, x + 2, ROOF + 2, 2, 2, 'l');
      r(c, x, ROOF + 2, 1, Math.max(1, Math.round(y) - ROOF - 7), 'l');
      r(c, x - 3, y - 5, 6, 3, 'o'); r(c, x - 7, y - 3, 14, 2, 'o'); r(c, x - 7, y - 1, 2, 4, 'o'); r(c, x + 5, y - 1, 2, 4, 'o');
      if (kind) parcel(c, Math.round(x) - 6, Math.round(y), kind);
    }
    for (const x of stuck) { duck(c, x, ROOF - 3, x < W / 2, Math.PI * 0.85); r(c, x - 4, ROOF, 9, 1, 'm'); }
  }
  const person = (c, who, x, y) => c.drawImage(CREW[who], x - 7, Math.round(y) - TALL);
  PT.hall = { hall: lit => sheet(W, H, c => hall(c, lit)), light, stack, person, duck, roof };

  const LINE = 18, DIZZY = 900; // ticks of the guide line, and milliseconds of the glitch
  const AFTER = 550, AFTER_HIT = 2300; // milliseconds after a miss and after a hit
  // o.touch(event): something happens in the flight. o.landed(): it is over, and everything lies still.
  PT.createWarehouse = function (canvas, o) {
    Object.assign(canvas, { width: W, height: H });
    const c = canvas.getContext('2d'), still = o.still, back = PT.hall.hall(false), bright = PT.hall.hall(true), front = sheet(W, H, () => {});
    let duel = null, g = null, stacks = [], at = [0, 0], stuck = [], belt = 0, feet = [0, 0], falls = [0, 0], flight = null, guide = null, mark = null, film = null, trails = [[], []];
    let time = 0, last = 0, ticks = 0, due = 0, bits = [], racks = [], dizzy = [-1e9, -1e9], hop = [-1e9, -1e9], shake = 0, blow = 0, run = 0;

    function paint() { const x = front.getContext('2d'); x.clearRect(0, 0, W, H); stacks.forEach(s => stack(x, s)); }
    function bit(col, row, kind, way, far) {
      if (still || bits.length > 160) return;
      bits.push({ x: (col + 0.5) * CELL, y: FLOOR - (row + 0.5) * ROW, vx: way * (0.3 + Math.random() * far) - 0.3, vy: -0.6 - Math.random() * 1.8, a: 0, turn: (Math.random() - 0.5) * 0.3, kind, born: time, life: 900 + Math.random() * 700 });
    }
    function fresh() { stacks = g.stacks; at = g.at; stuck = g.stuck; feet = at.map((_, i) => duel.feet(i)); falls = at.map(() => 0); paint(); }
    // The drawing follows the events of the flight, one by one.
    function touch(e) {
      if (e.type === 'knock' || e.type === 'fall') {
        stacks = e.stacks;
        for (const [a, b, kind] of e.type === 'knock' ? e.gone : e.loose) bit(a, b, kind, e.way, 1.6);
        if (e.type === 'fall') {
          e.gone.filter((_, i) => i % 2).forEach(([a, b, kind]) => bit(a, b, kind, e.way, 2.4));
          if (!still) { racks.push({ s: e.rack, way: e.way, at: time }); shake = 10; }
        } else if (!still) shake = Math.max(shake, 3);
        paint();
      }
      if (e.type === 'take') { stacks = e.stacks; paint(); }
      if (e.type === 'claw' && e.kind) bit(e.x / CELL - 0.5, (FLOOR - e.y) / ROW - 0.5, e.kind, 0, 0.5);
      if (e.type === 'stuck') stuck = [...stuck, e.x];
      if (e.type === 'hit') dizzy[e.who] = time;
      o.touch(e);
    }
    const end = f => Math.max(f.path.length, ...f.events.map(e => e.t + (e.type === 'fall' ? 30 : 0)));
    function step() { // one tick of 1/60 second
      if (film) return;
      for (const b of bits) { b.x += b.vx; b.y += b.vy; b.vy += 0.09; b.a += b.turn; if (b.y > FLOOR - 4) { b.y = FLOOR - 4; b.vy *= -0.35; b.vx *= 0.6; b.turn *= 0.4; } }
      if (shake) shake--;
      for (const who of at.keys()) { // somebody whose parcels are gone comes down
        const s = stacks.find(s => at[who] >= s.x * CELL && at[who] < (s.x + s.w) * CELL);
        let n = s ? s.rows.length : 0;
        while (n && !s.rows[n - 1][(at[who] / CELL | 0) - s.x]) n--;
        const to = FLOOR - n * ROW;
        if (feet[who] < to) { falls[who] += 0.12; feet[who] = Math.min(to, feet[who] + falls[who]); } else falls[who] = 0;
      }
      if (!still) belt += 110 / 256;
      if (!flight || flight.done) { // nothing flies: the crane goes on, and may take a parcel
        if (duel && !still) duel.send('pass');
        if (stacks !== g.stacks) { stacks = g.stacks; paint(); }
        return;
      }
      ticks++;
      if (still) ticks = 1e4;
      while (flight.next < flight.order.length && flight.order[flight.next].t <= ticks) touch(flight.order[flight.next++]);
      if (!flight.done && ticks >= end(flight)) {
        flight.done = true;
        const f = flight;
        setTimeout(() => { if (flight !== f) return; flight = null; o.landed(); }, f.hit >= 0 ? AFTER_HIT : AFTER);
      }
    }
    // A visit on tape, from js/shifts.js: every picture comes only from its place on the tape, so it can run both ways.
    const poor = sheet(W / 2, H, () => {}), half = poor.getContext('2d');
    function play() {
      const { tape, at: now } = film, f = tape.frames[now], me = g.turn, since = e => now - e.at, some = (n, salt) => Math.abs(Math.sin(n * 91.7 + salt * 47.3) * 43758.5) % 1;
      if (stacks !== f.stacks) { stacks = f.stacks; paint(); }
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(back, 0, 0);
      light(c, f.look, bright);
      r(c, 171, 36, 18, 18, 'b'); r(c, 173, 38, 14, 14, 'd'); r(c, 179, 39, 2, 12, g.wind ? 'l' : 'b'); r(c, 174, 44, 12, 2, g.wind ? 'l' : 'b');
      c.drawImage(front, 0, 0);
      roof(c, f.look, f.stuck, now * 110 / 256);
      const seen = tape.events.filter(e => e.at <= now);
      for (const e of seen) if (e.type === 'fall' && since(e) < 31) topple(e.rack, e.way, since(e) / 31);
      at.forEach((x, who) => {
        const y = f.feet[who], hit = seen.find(e => e.type === 'hit' && e.who === who);
        if (who === me) return person(c, me, x, y - (f.path && now - f.start < 15 ? Math.sin((now - f.start) / 15 * Math.PI) * 5 : 0));
        board(who, y, f.down[who] ? Math.min(1, hit ? since(hit) / 25 : 1) : 0);
      });
      for (const e of seen) if (since(e) < 80) (e.type === 'fall' ? e.loose : e.type === 'knock' ? e.gone : []).forEach(([col, row, kind], i) => { // parcels that fly around
        const t = since(e), x = (col + 0.5) * CELL + (e.way * (0.3 + some(i, e.at) * 1.6) - 0.3) * t, y = FLOOR - (row + 0.5) * ROW - (0.6 + some(i, 7) * 1.8) * t + 0.045 * t * t;
        c.save(); c.globalAlpha = Math.min(1, (80 - t) / 20); c.translate(x, Math.min(FLOOR - 4, y)); c.rotate((some(i, 3) - 0.5) * 0.3 * t); parcel(c, -6, -5, kind); c.restore();
      });
      if (f.path) for (let i = 0; i < Math.min(now - f.start, f.path.length); i += 5) r(c, ...f.path[i], 1, 1, 'o');
      if (f.duck) duck(c, f.duck[0], f.duck[1], me === 0, f.duck[2]);
      else if (f.aim) duck(c, at[me], f.feet[me] - TALL - 3, me === 0);
      worn(film.on && !still);
    }
    // The picture of an old video tape: half as sharp from left to right, colours that slip, dark lines, and a band of noise.
    function worn(runs) {
      const t = runs ? time : 0;
      half.globalCompositeOperation = 'source-over'; half.imageSmoothingEnabled = true; half.drawImage(c.canvas, 0, 0, W / 2, H);
      c.imageSmoothingEnabled = true;
      c.drawImage(poor, 0, 0, W, H);
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.28; c.drawImage(poor, 3, 0, W, H); c.drawImage(poor, -2, 1, W, H);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.16; r(c, 0, 0, W, H, 'p');
      c.globalAlpha = 0.3; for (let y = 0; y < H; y += 3) r(c, 0, y, W, 1, 'd');
      const y = Math.floor(runs ? H - time / 28 % (H + 60) : H - 22); // the band goes up slowly
      for (let j = 0; j < 9; j++) if (y + j >= 0 && y + j < H) { c.globalAlpha = 1; c.drawImage(poor, 0, y + j, W / 2, 1, Math.sin(j * 2.3 + (t / 70 | 0)) * 7, y + j, W, 1); }
      for (let i = 0; i < 26; i++) { const q = Math.sin(i * 77.7 + (t / 60 | 0) * 31.1) * 999, x = Math.abs(q) % 1 * W; c.globalAlpha = 0.5; r(c, x, y + i % 9, 3 + i % 11, 1, 'l'); }
      c.globalAlpha = 1; c.imageSmoothingEnabled = false;
    }
    function topple(s, way, t) { // a rack falls over its foot
      const foot = (way > 0 ? s.x + s.w : s.x) * CELL;
      c.save(); c.translate(foot, FLOOR); c.rotate(way * t * t * 1.45); c.translate(-foot, -FLOOR); c.globalAlpha = t > 0.8 ? (1 - t) * 5 : 1; stack(c, s); c.restore();
    }
    // A cardboard copy. t: from 0, standing, to 1, down.
    function board(who, y, t) { c.save(); c.translate(at[who], Math.round(y)); c.rotate((g.turn ? -1 : 1) * t * t * 1.5); c.globalAlpha = t === 1 ? 0.6 : 1; c.drawImage(BOARD[g.crew[who]], -9, -TALL - 1); c.restore(); }
    function draw() {
      if (film) return play();
      const [a, b] = shake ? [Math.sin(time) * shake * 0.3, Math.cos(time * 1.7) * shake * 0.2] : [0, 0];
      c.setTransform(1, 0, 0, 1, 0, 0);
      const look = flight && !flight.done ? flight.scene[Math.min(ticks, flight.scene.length - 1)] : duel.look();
      c.drawImage(back, 0, 0);
      light(c, look, bright);
      // The fan in the wall turns with the wind and sends dust along.
      const spin = Math.abs(Math.floor(blow * 1.2)) % 2;
      r(c, 171, 36, 18, 18, 'b'); r(c, 173, 38, 14, 14, 'd');
      for (const [x, y, w, h] of [[[179, 39, 2, 12], [174, 44, 12, 2]], [[176, 40, 2, 4], [182, 46, 2, 4], [181, 41, 3, 2], [175, 47, 3, 2]]][spin]) r(c, x, y, w, h, g.wind ? 'l' : 'b');
      if (g.wind) for (let i = 0; i < 8 + Math.abs(g.wind) * 4; i++) {
        const long = 1 + Math.abs(g.wind), x = (((i * 53 + blow * (3 + i % 3)) % (W + 20)) + W + 20) % (W + 20) - 10;
        c.globalAlpha = 0.6; r(c, x, 30 + (i * 37) % 120 + (still ? 0 : Math.sin(time / 500 + i) * 3), long, 1, i % 4 ? 'b' : 'g'); c.globalAlpha = 1;
      }
      c.translate(Math.round(a), Math.round(b));
      c.drawImage(front, 0, 0);
      roof(c, look, stuck, belt);
      racks = racks.filter(k => time - k.at < 520);
      for (const k of racks) topple(k.s, k.way, (time - k.at) / 520);
      const ready = duel && g.phase === 'aim';
      for (const who of at.keys()) {
        const cut = g.shift && who !== g.turn;
        const y = feet[who], since = time - dizzy[who], jump = still ? 0 : Math.max(0, Math.sin(Math.min(1, (time - hop[who]) / 260) * Math.PI)) * 5;
        if (cut) { // a hit one tips over and stays down
          const t = flight?.hit === who && ticks < flight.path.length ? 0 : g.down[who] ? still ? 1 : Math.min(1, since / 420) : 0;
          board(who, y, t);
        } else if (since < DIZZY && !still) { // the glitch: slices that jump sideways
          for (let j = 0; j < TALL; j += 3) {
            const q = Math.sin((j + 1) * 91.7 + (time / 60 | 0) * 47.3), dx = Math.round(q * 9 * (1 - since / DIZZY));
            if (Math.abs(q) > 0.35) GHOSTS[who].forEach((s, i) => c.drawImage(s, 0, j, 14, 3, at[who] - 7 + dx + (i ? 3 : -3), y - TALL + j, 14, 3));
            c.drawImage(CREW[who], 0, j, 14, 3, at[who] - 7 + dx, y - TALL + j, 14, 3);
          }
        } else person(c, who, at[who], y - jump);
        if (!cut && flight?.hit === who && since < 1e8 && since > 0) for (let i = 0; i < 3; i++) { // three small ducks go around the head
          const u = (still ? 0 : time / 260) + i * 2.1; c.save(); c.translate(at[who] + Math.cos(u) * 13, y - TALL - 3 + Math.sin(u) * 3); c.scale(0.6, 0.6); c.drawImage(DUCK, -6, -6); c.restore();
        }
        if (ready && g.turn === who) { // whose turn it is
          const top = y - TALL - 19 + (still ? 0 : time / 400 & 1);
          for (let i = 0; i < 4; i++) r(c, at[who] - 4 + i, top + i, 8 - i * 2, 1, COLOURS[who]);
        }
      }
      if (mark) { c.strokeStyle = C.h; c.lineWidth = 1; c.setLineDash([3, 2]); c.lineDashOffset = still ? 0 : -time / 120; const [x, y, w, h] = mark; c.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3); c.setLineDash([]); }
      for (const b of bits) { c.save(); c.globalAlpha = Math.min(1, (b.life - time + b.born) / 300); c.translate(b.x, b.y); c.rotate(b.a); parcel(c, -6, -5, b.kind); c.restore(); }
      bits = bits.filter(b => time - b.born < b.life - 20);
      if (ready) {
        const way = g.turn === 0;
        trails[g.turn].forEach(([x, y], i) => { if (i % 6 === 0) { c.globalAlpha = 0.7; r(c, x, y, 1, 1, 'b'); c.globalAlpha = 1; } }); // the last one of this player
        if (guide) {
          const n = Math.min(LINE, guide.length);
          for (let i = 2; i < n; i += 2) { c.globalAlpha = 1 - i / (n + 4); r(c, guide[i][0] - 1, guide[i][1] - 1, 2, 2, 'l'); }
          c.globalAlpha = 1;
        }
        duck(c, at[g.turn], feet[g.turn] - TALL - 3, way);
      } else if (flight && !(flight.hit >= 0 && ticks >= flight.path.length) && !(flight.stuck && flight.done)) {
        const i = Math.min(Math.max(ticks, 0), flight.path.length - 1), [x, y] = flight.path[i];
        if (!(flight.stuck && ticks >= flight.path.length)) duck(c, x, y, flight.who === 0, flight.angles[i]);
      }
    }
    // It turns slowly in the air, and by the distance once it rolls.
    function angles({ path, clear }) { let a = 0; return path.map(([x], i) => { const dx = i ? x - path[i - 1][0] : 0; return a += i < clear ? dx * 0.02 : dx / 5; }); }
    function frame(now) {
      const dt = Math.min(60, now - (last || now));
      last = now; time += dt;
      if (!still) blow += g.wind * dt * 0.006;
      o.frame?.(dt);
      for (due += dt; due >= 1000 / 60; due -= 1000 / 60) step();
      draw();
      run = requestAnimationFrame(frame);
    }
    return {
      // A new round, or another one's turn.
      show(d) { const other = duel !== d || g.round !== this.round; duel = d; g = d.state; this.round = g.round; flight = null; if (other) { trails = [[], []]; bits = []; racks = []; dizzy = d.state.at.map(() => -1e9); } mark = film = null; fresh(); if (!run) run = requestAnimationFrame(frame); },
      aim(a, f) { guide = duel.fly(a, f); guide = guide.path.slice(0, Math.min(LINE, guide.clear)); },
      film(tape, at, on) { film = { tape, at, on }; }, // shows one picture of a tape. on: it is running
      mark(box) { mark = box; }, // a dashed line around something: [x, y, width, height]
      toss(e) {
        flight = { ...e, angles: angles(e), order: [...e.events].sort((a, b) => a.t - b.t), next: 0, done: false };
        trails[e.who] = e.path.slice(0, e.clear);
        hop[e.who] = time; ticks = 0;
      },
    };
  };
})(globalThis);
