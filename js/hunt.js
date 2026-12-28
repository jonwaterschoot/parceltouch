/* The page of the bug hunt: draws js/bugs.js, keeps its beat with the sound, and wires pointer, keyboard and Simple Touch.
   All input goes through hunt.send(). */
{
  const KEY = 'parceltouch-bugs', PT = globalThis.PT, T = PT.TEMPO;
  const $ = id => document.getElementById(id);
  const read = key => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
  const saved = read(KEY), parcels = read('parceltouch'); // the scale and the sound come from the game
  const count = n => Number.isInteger(n) && n > 0 ? n : 0;
  const hunt = PT.createHunt(count(saved.seed) || crypto.getRandomValues(new Uint32Array(1))[0] || 1, count(saved.merged), saved.pairs === true), g = hunt.state;

  for (const [k, v] of Object.entries(PT.art.colours)) document.documentElement.style.setProperty('--' + k, v);

  const CODE = [
    ['const box = await door.bell();', 'if (box.isLate) smile();', 'const knife = kitchen.find();', 'box.tape.forEach(cut);', 'let foam = box.open();', 'while (foam) foam = foam.pop();', 'const synth = box.lift();', 'return synth.hug();'],
    ['const label = printer.print();', 'label.name = "you";', 'label.icon = "heart";', 'if (label.isCrooked) retry();', 'label.peel({ slowly: true });', 'box.stick(label);', 'box.stick(label); // to be sure', 'return box;'],
    ['shelf.add(parcel);', 'shelf.add(another);', 'shelf.sort(byHead);', 'shelf.wobble = false;', 'if (shelf.isFull) breathe();', 'shelf.dust();', 'shelf.add(oneMore);', 'return shelf;'],
    ['const van = garage.first();', 'van.load(shelf);', 'van.radio.play("moss");', 'for (const stop of route)', '  van.driveTo(stop);', '  stop.ring({ softly: true });', 'van.day = "not a Sunday";', 'return van.home();'],
    ['const days = 1; // or more', 'await everything;', 'const kettle = boil(water);', 'if (doorbell) run();', 'else sit(kettle);', 'const parcel = neighbour.ask();', 'parcel.arrived = true;', 'return parcel;'],
  ];
  const OWL = [
    ['Looks good to me. I read all of it, at night.', 'Clean work. The moss approves.', 'No remarks. I even turned my head around.'],
    ['Good. One feature got a bump, but you fixed that too.', 'Fine by me. That feature will walk it off.'],
    ['It works now. The features would like a word.', 'Merged. Please pet the features on your way out.'],
  ];
  const pick = list => list[Math.random() * list.length | 0];

  // A creature, 20 by 22: antennae, a head of the game, six legs or five.
  const px = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--${c})"/>`;
  const svg = (w, h, s) => `<svg viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${s}</svg>`;
  const heads = [...PT.KINDS].map(k => { let s = ''; for (let y = 0; y < 15; y++) for (let x = 0; x < 20; x++) { const c = PT.art.head(k, x, y); if (c) s += px(x, y, 1.03, 1.03, c); } return s; });
  const EYES = [...PT.KINDS].map(k => k === 't' || k === 'p' ? 9 : 7), TOP = [...PT.KINDS].map(k => k === 'p' ? 2 : 0);
  function creature(c) {
    const y = EYES[c.kind] + 4, t = TOP[c.kind];
    const eyes = c.one ? px(7, y - 1, 6, 5, 'l') + px(9, y + 1, 2, 2, 'd') : px(5, y, 4, 4, 'l') + px(11, y, 4, 4, 'l') + px(7, y + 1, 2, 2, 'd') + px(13, y + 1, 2, 2, 'd');
    const antennae = c.antennae ? [[8, 11, 3 + t], [6, 13, 2], [5, 14, 1]].map(([a, b, h]) => px(a, h > 2 ? 2 : h, 1, h > 2 ? h : 2, 'l') + px(b, h > 2 ? 2 : h, 1, h > 2 ? h : 2, 'l')).join('') + px(6.5, 2, 2, 1, 'l') + px(11.5, 2, 2, 1, 'l') + px(3, 0, 3, 2, 'o') + px(14, 0, 3, 2, 'o') : '';
    const gap = c.five ? 1 + c.kind : -1;
    const feet = [0, 1, 2, 3, 4, 5].map(i => i === gap ? '' : px(1 + i * 3 + (i > 2 ? 1 : 0), 19, 2, 3, 'l')).join('');
    return svg(20, 22, antennae + `<g transform="translate(0 4)">${heads[c.kind]}</g>` + eyes + `<g class="feet">${feet}</g>`);
  }
  const typeOf = k => svg(20, 15, heads[k]);

  // What the sound and the OLED need to know, in the shape of the game. Every second bug adds a loop.
  const ears = [], racks = Array.from({ length: 9 }, () => // eight places and a stock that stays empty
    ({ type: 'rack', only: -1, items: [], sealed: false }));
  const music = {
    state: { tempo: Math.max(T.min, Math.min(T.max, +saved.tempo || T.start)), mine: -1, band: false, won: false, level: 0, held: -1, friend: false, home: false, knobs: {}, octave: 1, arp: { set: [], length: [], order: 0 },
      state: { done: [], slots: racks, route: [], at: 0, money: 0, delay: 0 } },
    scale: () => Math.max(0, PT.SCALES.findIndex(s => s.id === scale)), others: () => [],
    on: fn => ears.push(fn),
  };
  let scale = parcels.game?.scale;
  const owned = PT.SCALES.filter((s, i) => !i || parcels.game?.owned?.includes?.(s.id));
  const LOOPS = [0, 2, 1, 3]; // the order in which they join
  function play(type, data) {
    const m = music.state;
    m.won = g.phase === 'merged';
    m.level = g.file;
    m.state.done = g.phase === 'issue' ? [] : LOOPS.slice(0, 1 + (g.caught >> 1)).map(kind => ({ kind }));
    m.state.slots = racks.slice(8 - g.lines.length); // two in pairs
    m.state.slots.slice(0, -1).forEach((r, i) => {
      const typed = PT.FILES[g.file].typed, c = g.lines[i];
      Object.assign(r, { type: typed ? 'van' : 'rack', only: typed ? g.types[g.pairs ? hunt.row() : i] : -1, items: c ? [c.kind | 3 << 3] : [] });
    });
    ears.forEach(fn => fn({ type, ...data }, m));
  }
  const sound = PT.createSound(music), oled = PT.createOled(music);

  // Drawing.
  const lines = Array.from({ length: 8 }, (_, i) => {
    const el = Object.assign(document.createElement('button'), { className: 'line', innerHTML: `<b>${i + 1}</b><span class="type"></span><code></code>` });
    el.dataset.line = i;
    $('lines').append(el);
    return el;
  });
  const leave = (el, how, ms) => { el.classList.add(how); el.dataset.old = 1; setTimeout(() => el.remove(), ms); };
  const now = i => $('lines').querySelector(`.critter[data-place="${i}"]:not([data-old])`);
  // In pairs, the line with the two is larger, and the lines above it are done.
  function focus() {
    const at = g.pairs ? hunt.row() : -1;
    $('lines').style.gridTemplateRows = g.pairs ? lines.map((_, i) => `minmax(0,${i === at ? 2.8 : 1}fr)`).join(' ') : '';
    lines.forEach((el, i) => { el.classList.toggle('now', i === at); el.classList.toggle('done', g.pairs && i < g.caught); });
  }
  function flash(i, name) { lines[i].classList.add(name); setTimeout(() => lines[i].classList.remove(name), 600); }
  function file() {
    const f = PT.FILES[g.file];
    focus();
    lines.forEach((el, i) => {
      el.querySelectorAll('.critter').forEach(x => x.remove());
      el.querySelector('code').textContent = CODE[g.file][i];
      el.querySelector('.type').innerHTML = f.typed ? typeOf(g.types[i]) : '';
      el.querySelector('.type').hidden = !f.typed;
    });
  }
  function card() {
    const f = PT.FILES[g.file], el = $('card');
    el.hidden = !['issue', 'merged'].includes(g.phase);
    if (g.phase === 'issue') {
      const say = (c, type) => `<em>${f.typed ? typeOf(type) : ''}${creature(c)}</em>`;
      const examples = [
        [[{ kind: 0, antennae: true }], [{ kind: 0 }]],
        [[{ kind: 1, one: true }], [{ kind: 1, antennae: true }]],
        [[{ kind: 2 }, 1], [{ kind: 2 }, 2]],
        [[{ kind: 3, five: true }], [{ kind: 3 }]],
        [[{ kind: 2, one: true, antennae: true }], [{ kind: 2, one: true }]],
      ][g.file];
      el.innerHTML = `<div class="note"><h3></h3><div class="kinds"><div><span>Bug</span><span>${say(...examples[0])}</span></div><div><span>Feature</span><span>${say(...examples[1])}</span></div></div><p></p></div>`;
      el.querySelector('h3').textContent = f.issue;
      el.querySelector('p').textContent = f.more;
    }
    if (g.phase === 'merged') {
      el.innerHTML = `<div class="note"><h3>Pull request ${g.merged}</h3><div class="review">${PT.art.courier}<p></p></div><b class="stamp">Merged</b></div>`;
      el.querySelector('p').textContent = pick(OWL[Math.min(2, g.broken)]);
    }
  }
  function show(text) {
    const f = PT.FILES[g.file];
    document.body.classList.toggle('paused', g.paused);
    $('issue').textContent = g.phase === 'issue' ? `Issue in ${f.name}` : f.issue;
    $('merged').textContent = `${g.merged} merged`;
    $('diff').innerHTML = Array.from({ length: g.need }, (_, i) => `<i class="${i < g.caught ? 'in' : i > 7 ? 'more' : ''}"></i>`).join('');
    $('diff').setAttribute('aria-label', `${g.caught} of ${g.need} bugs`);
    $('next').textContent = g.paused ? 'Go on' : { issue: 'Start', ready: 'Submit PR', merged: 'Next issue' }[g.phase] || '';
    $('next').hidden = g.phase === 'hunt' && !g.paused;
    for (const el of $('way').children) el.setAttribute('aria-pressed', (el.dataset.pairs === '1') === g.pairs);
    $('pause').disabled = g.phase !== 'hunt';
    $('pause').setAttribute('aria-pressed', g.paused);
    if (text) $('status').textContent = text;
    draw();
  }

  // The drawn Simple Touch and a real one call the same functions.
  const places = () => g.pairs ? [8, 9] : [3, 4, 5, 6, 7, 8, 9, 0], PAUSE = 2, NEXT = 11;
  const state = { pads: new Array(12).fill('off'), pots: [0.5, 0.5, 0.5, 0.5, 0.5, 0, 0, 0.5], switches: [0, 2], on: false }, hit = new Array(12).fill(false);
  const tone = (name, k) => ({ name, what: ' tone', turn: v => sound.tone(k, v) });
  const pots = [
    { name: 'Echo', turn: v => sound.echo(v) },
    tone('Tree', 't'), tone('Drop', 'd'), tone('Brain', 'b'), tone('Pad', 'p'),
    { name: 'Scale', turn(v) { const s = owned[Math.min(owned.length - 1, Math.floor(v * owned.length))]; if (s.id !== scale) { scale = s.id; play('scale'); } }, text: () => PT.SCALES[music.scale()].name },
    { name: 'Tempo', turn: v => tempo(T.min + v * (T.max - T.min)), text: () => `${music.state.tempo} beats per minute` },
    { name: 'Loops', what: ' level', turn: v => sound.loops(v) },
  ];
  const said = i => pots[i].text ? pots[i].text() : Math.round(state.pots[i] * 100);
  function draw() {
    if (!$('board').offsetWidth) return;
    const on = g.phase === 'hunt' && !g.paused;
    panel.labels.forEach((el, n) => { const i = places().indexOf(n); el.textContent = { [PAUSE]: 'Pause', [NEXT]: 'Next' }[n] || (i < 0 ? '' : g.pairs ? ['Left', 'Right'][i] : i + 1); });
    state.pads = hit.map((down, n) => {
      if (down) return 'hit';
      if (n === NEXT) return on ? 'off' : 'hint';
      if (n === PAUSE) return g.phase === 'hunt' ? 'idle' : 'off';
      const i = places().indexOf(n);
      return i < 0 || !on ? 'off' : g.lines[i] ? 'held' : 'idle';
    });
    PT.board.draw($('board'), state);
    panel.show();
  }
  const device = {
    pad(n, down) {
      if (hit[n] === down) return;
      hit[n] = down;
      draw();
      if (!down) return;
      if (n === NEXT) next(); else if (n === PAUSE) hunt.send('pause'); else if (places().includes(n)) hunt.send('hit', places().indexOf(n));
    },
    pot(i, v) {
      state.pots[i] = Math.max(0, Math.min(1, v));
      pots[i].turn(state.pots[i]);
      $('dial').textContent = `${pots[i].name}${pots[i].what || ''}: ${said(i)}`;
      draw();
    },
    turnSwitch(i, at) {
      state.switches[i] = at;
      if (i) { sound.place(at); $('dial').textContent = ['Sound from the Simple Touch', 'Taps from the Simple Touch, loops from the computer', 'Sound from the computer'][at]; }
      draw();
    },
    canSound(send, version) { sound.device(send, version > 1); oled.connect(send, version > 2); },
    // Eight pads are hard to tell apart without looking, so a Simple Touch gets the pairs.
    connected(on) { state.on = on; if (on) hunt.send('pairs', true); hit.fill(false); sound.device(null); oled.connect(null); draw(); },
  };
  const panel = PT.createPanel($('controls'), $('board'), { pots, value: i => state.pots[i], said, pot: device.pot, pad: device.pad, switches: ['Left switch: not used here', 'Right switch: where the sound comes from'], flip: i => device.turnSwitch(i, (state.switches[i] + 1) % 3) });
  new ResizeObserver(draw).observe($('board'));
  const midi = PT.createMidi(device, text => { document.querySelector('.midi').textContent = text; });

  // The clock of the hunt: one step on every beat of the loops.
  let timer = 0;
  function wait() {
    clearTimeout(timer);
    if (g.phase === 'hunt' && !g.paused) timer = setTimeout(() => { if (!document.hidden) hunt.send('beat'); wait(); }, sound.untilBeat());
  }
  function keep() { try { localStorage.setItem(KEY, JSON.stringify({ pairs: g.pairs, seed: g.phase === 'merged' ? 0 : g.seed, merged: g.merged, tempo: music.state.tempo })); } catch {} }
  function tempo(n) {
    music.state.tempo = Math.max(T.min, Math.min(T.max, Math.round(n)));
    state.pots[6] = (music.state.tempo - T.min) / (T.max - T.min);
    $('tempo').value = $('bpm').textContent = music.state.tempo;
    play('tempo');
    wait();
    keep();
    draw();
  }

  const goal = () => g.pairs ? 'Left or right: which one is the bug?' : 'Squash the bugs, spare the features.';
  hunt.on(e => {
    const i = e.line;
    if (e.type === 'pop') {
      const el = Object.assign(document.createElement('span'), { className: 'critter', innerHTML: creature(g.lines[i]) });
      el.dataset.place = i;
      el.style.right = g.pairs ? `${[54, 14][i]}%` : `${4 + Math.random() * 34}%`;
      if (g.pairs) focus();
      lines[g.pairs ? hunt.row() : i].append(el);
      play('pick', { parcel: g.lines[i].kind }); // every creature has the voice of its head
    } else if (e.type === 'gone') { leave(now(i), 'gone', 260); play('gone'); }
    else if (e.type === 'squash') {
      leave(now(i), 'flat', 420);
      if (g.pairs) leave(now(1 - i), 'gone', 260);
      flash(g.pairs ? e.row : i, 'fixed');
      play('move', { parcel: e.was.kind });
      show(g.caught < g.need ? pick(['Squashed.', 'Fixed that one.', 'Out of the code.']) : '');
    } else if (e.type === 'break') {
      leave(now(i), 'hurt', 450);
      if (g.pairs) leave(now(1 - i), 'gone', 260);
      flash(g.pairs ? e.row : i, 'broken');
      play('wrong');
      show('That was a feature. One more bug to catch.');
    } else if (e.type === 'miss') play('nothing');
    else if (e.type === 'start') { play('start'); card(); show(goal()); }
    else if (e.type === 'ready') { for (const x of g.lines.keys()) { const el = now(x); if (el) leave(el, 'gone', 260); } play('packed'); show('All bugs caught. Your pull request is ready.'); }
    else if (e.type === 'merged') { play('merged'); card(); show('The owl merged your pull request.'); }
    else if (e.type === 'issue') { play('level', { travel: true }); file(); card(); show('Read the issue, then start.'); }
    else if (e.type === 'pause') show(g.paused ? 'Paused. Read the code, take a breath.' : goal());
    if (e.type !== 'beat' && e.type !== 'miss') draw();
    if (['start', 'pause'].includes(e.type)) wait();
    if (['merged', 'issue'].includes(e.type)) keep();
  });
  const next = () => { if (g.phase !== 'hunt' || g.paused) hunt.send('next'); };

  // Lines act on pointer down. A click without one comes from Enter, Space or a screen reader.
  let handled = false;
  $('lines').addEventListener('pointerdown', e => {
    const el = e.target.closest('.line');
    if (!el || e.button) return;
    handled = true;
    const box = $('lines').getBoundingClientRect();
    hunt.send('hit', g.pairs ? +(e.clientX > box.left + box.width * 0.56) : +el.dataset.line); // the pair stands a bit to the right
  });
  document.addEventListener('click', e => {
    const el = e.target.closest('button'), wasPointer = handled;
    handled = false;
    if (el?.dataset.pairs) hunt.send('pairs', el.dataset.pairs === '1');
    if (el?.dataset.line && !wasPointer && !g.pairs) hunt.send('hit', +el.dataset.line);
  });
  const mute = on => { sound.mute(on); $('sound').textContent = on ? 'Sound off' : 'Sound on'; };
  $('next').addEventListener('click', next);
  $('pause').addEventListener('click', () => hunt.send('pause'));
  $('sound').addEventListener('click', () => mute(!sound.muted));
  $('connect').addEventListener('click', midi.connect);
  $('tempo').min = T.min;
  $('tempo').max = T.max;
  $('tempo').addEventListener('input', e => tempo(+e.target.value));
  addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    const digit = /^(?:Digit|Numpad)([1-8])$/.exec(e.code), k = e.key.toLowerCase();
    if (g.pairs && (k === 'arrowleft' || k === 'arrowright') && !e.target.closest?.('[type=range], [role=slider]')) { e.preventDefault(); hunt.send('hit', +(k === 'arrowright')); }
    else if (digit) hunt.send('hit', digit[1] - 1);
    else if (k === 'n' || (k === 'enter' && !e.target.closest?.('button'))) next();
    else if (k === 'p') hunt.send('pause');
  });

  let frame = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const paint = () => { if (!document.hidden) PT.art.scene($('scene'), frame++, 0); };
  paint();
  if (!still) setInterval(paint, 90);
  mute(parcels.muted === true);
  tempo(music.state.tempo);
  file();
  card();
  show('Read the issue, then start.');
  PT.hunt = hunt; // for trying commands from the browser console
}
