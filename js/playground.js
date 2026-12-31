/* The playground: a cabinet for every small level. Its screen shows the level being played, and a tap opens it.
   LEVELS is the only list. A level opens a page with ?play= and its number, see PT.trial in js/places.js.
   The warehouse duel and the pinball table are only here, and have pages of their own: duel.html and pinball.html.
   The screens play by the real rules: the parcels follow the solver, the bug hunt and the duck throw are real rounds. */
{
  const PT = globalThis.PT, R = PT.rules, A = PT.art, C = A.colours, B = PT.board;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const [k, v] of Object.entries(C)) document.documentElement.style.setProperty('--' + k, v);
  document.getElementById('owl').innerHTML = A.courier;

  const parcels = n => ({ url: `index.html?play=${n + 1}`, name: PT.levels[n].name, screen: c => sorting(c, n) });
  // part: which commit of a round, see js/bugs.js. The addresses are in PARTS in js/hunt.js.
  const bugs = (n, name, part) => ({ url: `bugs.html?play=${n}`, name, size: `${PT.ALONE[part]} bugs`, screen: c => hunting(c, part) });
  const ducks = (n, name, windy) => ({ url: `bugs.html?play=${n}`, name, size: `${PT.ALONE[1]} bugs`, screen: c => throwing(c, windy) });
  const LEVELS = [
    { title: 'Parcel sorting', all: [
      { ...parcels(0), tint: 'o', text: 'One kind and one label to a rack.' },
      { ...parcels(1), tint: 'h', text: 'The same, with more racks and more knots.' },
      { ...parcels(2), tint: 'g', text: 'Two docks. Load the vehicle in front, then the next.' },
      { ...parcels(3), tint: 'p', text: 'Here the labels must match, not the kinds.' },
      { ...parcels(4), tint: 'l', text: 'Deliver house by house, in the right order.' },
    ] },
    { title: 'Bug hunt', all: [
      { ...bugs(1, 'Left or right', 0), tint: 'g', text: 'Read what a bug looks like, then hit its side.' },
      { ...bugs(2, 'Look-alikes', 2), tint: 'p', text: 'One of the crowd has a small thing wrong.' },
      { ...bugs(3, 'All pads', 3), tint: 'o', text: 'The bug hides on one of seven pads.' },
    ] },
    { title: 'Duck throw', all: [
      { ...ducks(4, 'Duck throw', false), tint: 'o', text: 'Aim, and throw a rubber duck at the bug.' },
      { ...ducks(5, 'In the wind', true), tint: 'l', text: 'The same, but the wind takes the duck along.' },
      { url: 'duel.html', name: 'Warehouse duel', size: 'two players, or a bot', screen: dueling, tint: 'g', text: 'Take turns, or play the day and night shift over your own racks.' },
    ] },
    { title: 'Arcade', all: [
      { url: 'pinball.html', name: 'Parcel pinball', size: 'three balls', screen: rolling, tint: 'h', text: 'Ramps, a pocket, multiball, and an owl that runs.' },
    ] },
  ];

  // SVG text of js/art.js as a picture for a canvas. ready() runs when the last one has loaded.
  const pictures = {}, screens = [];
  let loading = 0;
  function picture(key, make) {
    if (pictures[key]) return pictures[key];
    const text = make(), [w, h] = /viewBox="0 0 (\d+) (\d+)"/.exec(text).slice(1), img = new Image(+w, +h);
    loading++;
    img.onload = img.onerror = () => { if (!--loading) screens.forEach(s => s.draw()); };
    img.src = 'data:image/svg+xml,' + encodeURIComponent(text.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" `).replace(/<g class="(legs|eyes)">.*?<\/g>/g, '').replace(/var\(--(\w)\)/g, (_, k) => C[k]));
    return pictures[key] = img;
  }
  const put = (x, img, a, b, w = img.width, h = img.height) => { if (img.complete && img.naturalWidth) x.drawImage(img, Math.round(a), Math.round(b), Math.round(w), Math.round(h)); };
  const box = (x, a, b, w, h, edge) => { x.fillStyle = C[edge]; x.fillRect(a, b, w, h); x.fillStyle = C.n; x.fillRect(a + 2, b + 2, w - 4, h - 4); };

  // One parcel stage. Each step is a move of the solver.
  function sorting(canvas, n) {
    const l = PT.levels[n], small = n > 1, path = PT.solve(R.create(l)), letter = p => PT.KINDS[R.kindOf(p)];
    const art = p => picture(small + '-' + p, () => (small ? A.crate : A.parcel)(letter(p), R.labelOf(p)));
    const pack = b => picture(`${small}-box-${b.kind}-${b.label}`, () => A.pack(PT.KINDS[b.kind], b.label, true, small)), BOX = 72, lift = small ? 52 : 66; // lift: what a packed box adds to a stack
    const [w, h] = small ? [40, 36] : [40, 54], high = small ? 30 : 48; // high: what a parcel adds to a stack
    const first = R.create(l), racks = first.slots.filter(x => x.type === 'rack').length, goals = first.slots.length - 1 - racks;
    const tall = l.height * high + (h - high) + 6, head = goals ? 56 : 0;
    const H = Math.ceil(Math.max(tall + head + 40, (racks * 50 + 20) / 1.6)), W = Math.round(H * 1.6);
    Object.assign(canvas, { width: W, height: H });
    const left = i => Math.round((W - racks * 50) / 2 + i * 50 + 5), floor = goals ? H - 14 : Math.round((H + tall) / 2);
    const wide = l.caps ? 104 : 66, goal = i => (W - goals * wide) / 2 + (i - racks) * wide + 7;
    first.slots.flatMap(x => x.items).forEach(p => { art(p); if (first.packs) pack({ kind: R.kindOf(p), label: R.labelOf(p) }); }); // load all of them now
    if (l.vans) for (const k of PT.KINDS) picture('v' + k, () => A.vehicle(k));
    const house = (p, next) => picture(`h${next}-${p}`, () => A.house(letter(p), R.labelOf(p), next));
    if (l.route) first.route.forEach(p => { house(p, true); house(p, false); });
    let s = first, at = 0, hop = null;
    // Where the top parcel or box of a slot is, or where the next one will land with more = 1.
    const spot = (s, i, more = 0) => s.slots[i].type === 'rack' ? [left(i), floor - 4 - h - (s.slots[i].items.length - 1 + more) * high] : s.slots[i].type === 'van' ? [goal(i) + 6, 12] : [14, 12];
    const boxAt = (i, k) => [left(i), floor - 4 - BOX - k * lift];
    function draw() {
      const x = canvas.getContext('2d');
      x.imageSmoothingEnabled = false;
      x.fillStyle = C.d; x.fillRect(0, 0, W, H);
      s.slots.forEach((slot, i) => {
        if (slot.type === 'rack') {
          box(x, left(i) - 4, floor - tall, 48, tall, slot.boxes.length && !(hop?.to === i && !hop.box) ? 'g' : 'o');
          const { items, boxes } = hop?.to === i ? hop.before : slot; // as it was, until the hop lands
          items.forEach((p, k) => put(x, art(p), left(i), floor - 4 - h - k * high, w, h));
          boxes.forEach((b, k) => put(x, pack(b), ...boxAt(i, k), w, BOX));
        } else if (slot.type === 'van' && slot.only >= 0) {
          if (slot.line) put(x, art(slot.line[0].parcel), goal(i) + 58, 14, 32, 29); // what it wants
          put(x, picture('v' + PT.KINDS[slot.only], () => A.vehicle(PT.KINDS[slot.only])), goal(i), 12, 52, 26);
          for (let k = 0; k < slot.cap; k++) { x.fillStyle = C[slot.items[k] === undefined ? 'm' : 'l']; x.fillRect(goal(i) + 8 + k * 13, 42, 10, 6); }
        } else if (slot.type === 'route') s.route.slice(s.at, s.at + Math.floor((W - 16) / 54)).forEach((p, k) => put(x, house(p, !k), 10 + k * 54, 4));
      });
      if (hop) put(x, hop.box ? pack(hop.box) : art(hop.parcel), hop.a[0] + (hop.b[0] - hop.a[0]) * hop.t, hop.a[1] + (hop.b[1] - hop.a[1]) * hop.t - Math.sin(hop.t * Math.PI) * 26, w, hop.box ? BOX : h);
    }
    return { draw, size: `about ${path.length} moves`, step() {
      if (at === path.length) { s = R.create(l); at = 0; return draw(); }
      const [, from, to] = path[at++], box = R.hasBox(s, from) && s.slots[from].boxes[0];
      const [a, b] = box ? [boxAt(from, 0), boxAt(to, 1)] : [spot(s, from), spot(s, to, 1)];
      hop = { to, a, b, t: 0, box, parcel: s.slots[from].items.at(-1), before: R.clone(s).slots[to] };
      R.move(s, from, to);
      const timer = setInterval(() => { hop.t += 0.17; if (hop.t >= 1) { hop = null; clearInterval(timer); } draw(); }, 50);
    } };
  }

  // One part of a bug hunt. The bug is found, squashed, and the next ones come up.
  function hunting(canvas, part) {
    const pads = part === 3, W = pads ? 200 : 208, H = pads ? 125 : 130, TOP = 101; // TOP: the first row of the pads on the board
    Object.assign(canvas, { width: W, height: H });
    let hunt, g, hit = null;
    function begin() { hunt = PT.createHunt(7 + part, part ? 0 : 3, part); g = hunt.state; hunt.send('next'); come(); }
    function come() { for (let i = 0; i < 9 && !g.out.length; i++) hunt.send('beat'); g.out.forEach(art); }
    const art = c => picture(JSON.stringify([c.kind, c.antennae, c.one, c.five, c.left, c.sleepy, c.bare]), () => PT.critters.creature(c));
    function where(c, out) {
      if (pads) { const [a, b] = B.middle[c.place + 3]; return [Math.min(a * 2 - 14, W - 32), Math.min((b - TOP) * 2 - 14, H - 35), 30, 33]; }
      const crowd = out.filter(o => o.place === c.place), k = crowd.indexOf(c), one = crowd.length === 1;
      return one ? [c.place * 102 + 23, 26, 60, 66] : [c.place * 102 + 11 + (k % 2) * 44 + (k === 2 && crowd.length === 3 ? 22 : 0), 14 + (k >> 1) * 54, 40, 44];
    }
    function draw() {
      const x = canvas.getContext('2d'), out = hit ? hit.out : g.out, on = hit && hit.place;
      x.imageSmoothingEnabled = false;
      x.fillStyle = C.d; x.fillRect(0, 0, W, H);
      if (pads) {
        for (let b = TOP; b < B.H; b++) for (let a = 0; a < B.W; a++) {
          const n = B.padAt(a, b);
          if (n < 3 || n > 9) continue;
          const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => a + i < 0 || a + i >= B.W || b + j >= B.H || B.padAt(a + i, b + j) !== n);
          x.fillStyle = C[edge ? n - 3 === on ? 'g' : 'o' : n - 3 === on ? 'm' : 'n'];
          x.fillRect(a * 2, (b - TOP) * 2, 2, 2);
        }
      } else for (const i of [0, 1]) box(x, i * 102 + 4, 4, 98, 122, i === on ? 'g' : 'o');
      for (const c of out) {
        const [a, b, w, h] = where(c, out);
        if (hit && c.bug) put(x, art(c), a - 3, b + h - 8, w + 6, 8); else put(x, art(c), a, b, w, h);
      }
    }
    begin();
    return { draw, step() {
      if (hit) { hit = null; if (g.phase === 'ready') begin(); else come(); return draw(); }
      const bug = g.out.find(c => c.bug);
      hit = { out: g.out, place: bug.place };
      hunt.send('hit', bug.place);
      draw();
    } };
  }

  // The duck throw, by the real rules: a duck flies to the bug, and then the next ones come up.
  function throwing(canvas, windy) {
    const { W, FLOOR, X, Y, COLS, HALF, BOX } = PT.THROW, H = 112, UP = FLOOR + 5 - H; // UP: the first row that shows
    Object.assign(canvas, { width: W, height: H });
    let hunt, g, duck = null, down = false; // down: the duck has taken the place of the bug
    const art = c => picture(JSON.stringify([c.kind, c.antennae, c.one, c.five, c.left, c.sleepy, c.bare]), () => PT.critters.creature(c));
    function begin() { hunt = PT.createHunt(windy ? 12 : 11, 5, 1, windy); g = hunt.state; hunt.on(e => { if (e.type === 'show') g.out.forEach(art); else if (e.type === 'throw') duck = e; }); hunt.send('next'); }
    let at = 0;
    function draw() {
      const x = canvas.getContext('2d'), r = (a, b, w, h, k) => { x.fillStyle = C[k]; x.fillRect(Math.round(a), Math.round(b) - UP, w, h); };
      x.imageSmoothingEnabled = false;
      r(0, UP, W, H, 'd');
      for (let i = 0; i < Math.abs(g.wind) * 3; i++) r((i * 53) % W, UP + (i * 37) % 80, 4 + Math.abs(g.wind), 1, i % 4 ? 'b' : 'g');
      r(0, FLOOR, W, 9, 'n'); r(0, FLOOR, W, 1, 'g');
      put(x, picture('owl', () => A.courier), X - 13, Y - UP, 26, 28);
      for (const c of g.out) {
        const top = FLOOR - c.stack * BOX, a = COLS[c.place];
        for (let i = 0; i < c.stack; i++) { r(a - HALF, top + i * BOX, HALF * 2, BOX, 'b'); r(a - HALF + 1, top + i * BOX + 1, HALF * 2 - 2, BOX - 1, 'n'); r(a - 2, top + i * BOX + 1, 4, BOX - 1, 'm'); }
        if (!(down && c.bug)) put(x, art(c), a - 10, top - 22 - UP);
      }
      const bug = g.out.find(c => c.bug), [a, b] = down ? [COLS[bug.place], FLOOR - bug.stack * BOX - 3] : duck ? duck.path[at] : [X, Y - 2];
      r(a - 4, b, 8, 3, 'o'); r(a, b - 4, 4, 4, 'o'); r(a + 4, b - 2, 2, 1, 'h');
    }
    begin();
    return { draw, step() {
      if (duck && !down) return; // still in the air
      if (down) { down = false; duck = null; hunt.send('settle'); if (g.phase !== 'hunt') begin(); return draw(); }
      hunt.send('throw', ...hunt.best());
      at = 0;
      const timer = setInterval(() => { at += 3; if (at >= duck.path.length) { down = true; clearInterval(timer); } draw(); }, 50);
    } };
  }

  // The warehouse duel: two bots.
  function dueling(canvas) {
    const { W, H, TALL } = PT.DUEL, UP = W / 1.6 - H, P = PT.hall, back = P.hall(false), bright = P.hall(true); // UP: the rows above the roof
    Object.assign(canvas, { width: W, height: H + UP });
    let duel, g, stacks, feet, spots, stuck, flight = null, at = 0;
    const calm = () => { stacks = g.stacks; spots = g.at; stuck = g.stuck; feet = [duel.feet(0), duel.feet(1)]; };
    function begin() { duel = PT.createDuel(Math.random() * 1e9 | 0); g = duel.state; duel.on(e => { if (e.type === 'throw') { flight = e; at = 0; } }); calm(); }
    function draw() {
      const x = canvas.getContext('2d');
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.fillStyle = C.d; x.fillRect(0, 0, W, UP);
      x.translate(0, UP);
      const look = flight ? flight.scene[Math.min(at, flight.scene.length - 1)] : duel.look();
      x.drawImage(back, 0, 0);
      P.light(x, look, bright);
      stacks.forEach(s => P.stack(x, s));
      P.roof(x, look, stuck);
      for (const who of [0, 1]) P.person(x, who, spots[who], feet[who]);
      if (flight) P.duck(x, ...flight.path[Math.min(at, flight.path.length - 1)], flight.who === 0, at * 0.05); else P.duck(x, spots[g.turn], feet[g.turn] - TALL - 3, g.turn === 0);
    }
    begin();
    return { draw, step() {
      if (flight) return; // still in the air
      if (g.phase === 'done') { begin(); return draw(); }
      duel.send('throw', ...duel.think());
      const timer = setInterval(() => {
        at += 3;
        for (const e of flight.events) if (e.stacks && e.t <= at) stacks = e.stacks;
        if (at >= flight.path.length) { clearInterval(timer); flight = null; duel.send('settle'); calm(); }
        draw();
      }, 50);
    } };
  }

  // The pinball table: the bot plays, and the picture follows the ball. The LED panel is above it.
  function rolling(canvas) {
    const { W, H, HZ } = PT.PINBALL, WIDE = W + 40, HIGH = WIDE / 1.6, PANEL = 40, SHOWS = Math.round(HIGH - PANEL - 6);
    Object.assign(canvas, { width: WIDE, height: HIGH });
    const make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
    const field = make(W, SHOWS), lamps = make(1, 1), table = PT.createTable(field, { still }), dots = PT.createDots(lamps);
    let ball, g, top = H - SHOWS;
    function begin() { ball = PT.createPinball(Math.random() * 2 ** 32 >>> 0); g = ball.state; ball.on(e => table.event(e)); ball.send('start'); }
    function draw(ms = 0) {
      const x = canvas.getContext('2d'), to = Math.max(0, Math.min(H - SHOWS, Math.max(0, ...g.balls.map(b => b.y)) - SHOWS / 2));
      top = ms ? top + (to - top) * 0.12 : to;
      table.draw(g, ms, top); dots.draw(g, ms);
      x.fillStyle = C.d; x.fillRect(0, 0, WIDE, HIGH);
      x.drawImage(lamps, (WIDE - PANEL * 4) / 2, 3, PANEL * 4, PANEL);
      x.drawImage(field, 20, PANEL + 6);
    }
    begin();
    let busy = false;
    return { draw, step() { // plays on in slow motion until the next step
      if (busy) return;
      busy = true;
      let n = 0;
      const timer = setInterval(() => {
        for (let i = 0; i < HZ / 40; i++) { ball.think(); ball.tick(); }
        if (g.phase === 'over') begin();
        draw(50);
        if (++n >= 31) { clearInterval(timer); busy = false; }
      }, 50);
    } };
  }

  const main = document.querySelector('main');
  let count = 0;
  for (const { title, all } of LEVELS) {
    main.insertAdjacentHTML('beforeend', `<h2>${title}</h2><div class="row"></div>`);
    for (const l of all) {
      const el = Object.assign(document.createElement('a'), { className: 'cabinet', href: l.url, innerHTML: `<h3>${l.name}</h3><canvas aria-hidden="true"></canvas><div class="desk-top"><p>${l.text}<small></small></p><b>Play</b></div>` });
      el.style.setProperty('--tint', `var(--${l.tint})`);
      const screen = l.screen(el.querySelector('canvas'));
      el.querySelector('small').textContent = l.size || screen.size;
      if (count === 1 || count === 6) el.insertAdjacentHTML('beforeend', `<span class="walker" aria-hidden="true">${A.crew[count % 2]}</span>`);
      main.lastElementChild.append(el);
      screens.push({ ...screen, el, seen: false, wait: count++ % 4 });
      screen.draw();
    }
  }
  // Calm: every screen makes a step only once in a while, never all at the same time, and only while it is in view.
  if (!still) {
    const watch = new IntersectionObserver(list => list.forEach(e => { screens.find(s => s.el === e.target).seen = e.isIntersecting; }));
    screens.forEach(s => watch.observe(s.el));
    let tick = 0;
    setInterval(() => { tick++; if (!document.hidden && !loading) screens.forEach(s => { if (s.seen && tick % 4 === s.wait) s.step(); }); }, 400);
  }
}
