/* The page of the bug hunt: draws js/bugs.js, keeps its beat with the sound, and wires pointer, keyboard and Simple Touch.
   Level 2 and 3 are js/throw.js, drawn by js/yard.js. All levels share the points, the pull requests and this page.
   All input goes through hunt.send().
   ?play= in the address plays one level from the playground: 1 to 3 is one part of a round of level 1, 4 is level 2 and 5 is level 3.
   Nothing of that is kept. */
{
  const KEY = 'parceltouch-bugs', PT = globalThis.PT, T = PT.TEMPO;
  const $ = id => document.getElementById(id);
  const read = key => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
  const saved = read(KEY), parcels = read('parceltouch'); // the scale and the sound come from the game
  const count = n => Number.isInteger(n) && n > 0 ? n : 0;
  const fresh = () => crypto.getRandomValues(new Uint32Array(1))[0] || 1, trial = Math.min(PT.trial, PT.BUGS.length + 2); // trial: what is played from the playground, or 0
  let hunt, g, level; // the rules of the level that is on, and their state
  function use(to, seed, merged, points) {
    level = Math.min(open(merged), to);
    hunt = level > 1 ? PT.createThrow(seed, merged, level === 3) : PT.createHunt(seed, merged);
    begin(points);
  }
  // One part or level by itself, with any of the five files.
  function tryOut() {
    const seed = fresh(), file = seed % PT.FILES.length, part = trial - 1;
    level = Math.max(1, trial - PT.BUGS.length + 1);
    hunt = level > 1 ? PT.createThrow(seed, PT.FILES.length * (level - 1) + file, level === 3, true) : PT.createHunt(seed, file, part);
    begin(count(saved.points));
  }
  function begin(points) {
    g = hunt.state;
    g.points = points;
    PT.hunt = hunt; // for trying commands from the browser console
  }
  // How many levels there are to pick from.
  function open(merged) { return trial ? 1 : PT.levelsOpen(merged); }
  if (trial) tryOut(); else use(count(saved.level) || 1, count(saved.seed) || fresh(), count(saved.merged), count(saved.points));
  let faults = count(saved.faults); // features hit by mistake in all merged rounds
  const ranks = PT.createRanks('nerd');
  // Developers: cones for the one at work, which stay paid after a reload, and cones and pull requests donated so far.
  let paid = count(saved.paid), donated = count(saved.donated), gifts = count(saved.gifts);
  // The cones are those of the parcel game. Its own rules read and change its save.
  function depot() {
    const save = read('parceltouch'), game = PT.createGame(PT.levels);
    game.load(save.game);
    return { save, game };
  }
  // hired tells a parcel game in another tab to read its save again.
  function pay() {
    const { save, game } = depot();
    if (game.earned() < PT.HIRE) return false;
    game.send('hire');
    try { localStorage.setItem('parceltouch', JSON.stringify({ ...save, game: game.save(), hired: true })); } catch { return false; }
    paid = PT.HIRE;
    return true;
  }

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
  const THANKS = ['Open source thanks you. So do I, quietly.', 'A paid developer. We should frame this one.', 'Good code, and somebody could buy lunch.'];
  const total = list => list.reduce((a, b) => a + b, 0);
  const pick = list => list[Math.random() * list.length | 0];

  const { creature, typeOf, parts } = PT.critters;

  // What the sound and the OLED need to know, in the shape of the game. Every commit adds a loop.
  const ears = [], rack = () => ({ type: 'rack', only: -1, items: [], boxes: [] }), stock = rack(); // the stock stays empty
  const music = {
    state: { tempo: Math.max(T.min, Math.min(T.max, +saved.tempo || T.start)), mine: -1, band: false, won: false, level: 0, held: -1, friend: true, hunt: 'hunt', home: false, knobs: { ...PT.KNOBS, echo: 0.5, drift: 0, volume: 1, filter: 0.5, dirt: 0 }, // friend: its effects are on the knobs. hunt: its names are on the OLED
      octave: 1, arp: { set: [], length: [], order: 0 },
      state: { done: [], slots: [stock], route: [], at: 0, money: 0, delay: 0 } },
    scale: () => Math.max(0, PT.SCALES.findIndex(s => s.id === scale)), others: () => [],
    on: fn => ears.push(fn),
  };
  let scale = parcels.game?.scale;
  const owned = PT.SCALES.filter((s, i) => !i || parcels.game?.owned?.includes?.(s.id));
  const LOOPS = [0, 2, 1, 3]; // the order in which they join
  function play(type, data) {
    const m = music.state;
    m.won = g.phase === 'merged' || g.phase === 'ready'; // then the tune plays
    m.level = g.file;
    m.hunt = level > 1 ? 'throw' : 'hunt';
    m.state.done = g.phase === 'issue' ? [] : LOOPS.slice(0, g.phase === 'hunt' ? 1 + g.commit : 4).map(kind => ({ kind }));
    const typed = PT.FILES[g.file].typed;
    // Only places that have a head already: MIDI refuses any other number, and that would stop the page.
    m.state.slots = [...PADS().map((_, i) => ({ ...rack(), ...(typed && i in g.types ? { type: 'van', only: g.types[i] } : {}), items: g.out.filter(c => c.place === i).map(c => c.kind | 3 << 3) })), stock];
    ears.forEach(fn => fn({ type, ...data }, m));
  }
  const sound = PT.createSound(music), oled = PT.createOled(music);

  // Drawing. The places are two sides, or the pads as they lie on the Simple Touch, from js/board.js.
  const PADS = () => hunt.onPads() ? [3, 4, 5, 6, 7, 8, 9] : [8, 9], CROP = { y: 101, h: 59 };
  const B = PT.board, field = $('field'), ground = $('ground');
  let places = [], built = '';
  function build() {
    field.hidden = level > 1;
    $('yard').hidden = level === 1;
    const now = hunt.onPads() ? 'pads' : 'sides';
    if (built === now) return;
    built = now;
    field.className = now;
    places.forEach(el => el.remove());
    places = PADS().map((pad, i) => {
      const el = Object.assign(document.createElement('div'), { className: 'place', innerHTML: `<b>${pad}</b><span class="type"></span><span class="crowd"></span>` });
      el.dataset.place = i;
      if (now === 'pads') { const [x, y] = B.middle[pad]; el.style.left = x + '%'; el.style.top = (y - CROP.y) / CROP.h * 100 + '%'; }
      field.append(el);
      return el;
    });
    paintPads();
  }
  const LOOK = { '': 'nmo', fixed: 'mgg', broken: 'nhh', t: 'gml', d: 'hol', b: 'phl', p: 'onl' }; // fill, grain, edge
  let lit = {}; // pad: look
  function paintPads() {
    if (built !== 'pads') return;
    const c = ground.getContext('2d'), C = PT.art.colours;
    c.clearRect(0, 0, 100, CROP.h);
    for (let y = CROP.y; y < B.H; y++) for (let x = 0; x < B.W; x++) {
      const n = B.padAt(x, y);
      if (n < 3 || n > 9) continue;
      const look = LOOK[lit[n] || ''], edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => x + a < 0 || x + a >= B.W || y + b >= B.H || B.padAt(x + a, y + b) !== n);
      const [mx, my] = B.middle[n], ring = Math.hypot((x - mx) * 0.8 + 5, y - my + 9) + 1.4 * Math.sin((x + y * 0.6 + n * 9) / 4);
      c.fillStyle = C[edge ? look[2] : ring % 5 < 1 ? look[1] : look[0]];
      c.fillRect(x, y - CROP.y, 1, 1);
    }
  }
  let flashed = 0;
  function flash(i, name) {
    clearTimeout(flashed);
    places.forEach(el => el.classList.remove('fixed', 'broken'));
    places[i].classList.add(name);
    lit = { [PADS()[i]]: name };
    paintPads();
    flashed = setTimeout(() => { places.forEach(el => el.classList.remove(name)); lit = {}; paintPads(); }, 500);
  }
  // The creatures go: the hit ones flat or torn, the others back down. Hit ones move to their own layer,
  // so that the next ones can come up in their place.
  function clear(place = -1, how = '') {
    const box = field.getBoundingClientRect();
    for (const el of field.querySelectorAll('.critter:not([data-old])')) {
      el.dataset.old = 1;
      if (+el.dataset.place !== place || (how === 'flat' && !el.dataset.bug)) { el.classList.add('gone'); setTimeout(() => el.remove(), 240); continue; }
      const at = el.getBoundingClientRect(), css = { left: at.left - box.left, top: at.top - box.top, width: at.width, height: at.height };
      const fx = Object.assign(document.createElement('span'), { className: 'fx', innerHTML: el.innerHTML });
      for (const k in css) fx.style[k] = css[k] + 'px';
      el.style.visibility = 'hidden';
      setTimeout(() => el.remove(), 240);
      field.append(fx);
      setTimeout(() => fx.remove(), 600);
      if (how === 'flat') { fx.classList.add('flat'); burst(css, +el.dataset.kind); } else tear(fx);
    }
  }
  // Pixels of the bug and some signs of its code fly off.
  function burst({ left, top, width, height }, kind) {
    if (still) return;
    for (let i = 0; i < 20; i++) {
      const sign = i % 5 === 0, size = Math.round(width / 20) * (1 + i % 3);
      const el = Object.assign(document.createElement('i'), { className: 'bit', textContent: sign ? '{;}#'[i / 5] : '' });
      el.style.cssText = `left:${left + width * (0.2 + 0.6 * Math.random())}px;top:${top + height * (0.4 + 0.4 * Math.random())}px;` + (sign ? 'color:var(--l)' : `width:${size}px;height:${size}px;background:var(--${i % 4 ? 'ghpo'[kind] : 'l'})`);
      field.append(el);
      const a = Math.PI * (1.1 + 0.8 * Math.random()), far = width * (0.5 + 0.7 * Math.random()), x = Math.cos(a) * far, y = Math.sin(a) * far;
      el.animate([{ transform: 'none' }, { transform: `translate(${x * 0.7}px,${y}px)`, offset: 0.45 }, { transform: `translate(${x}px,${y * 0.3 + height * 0.5}px)`, opacity: 0.6 }], { duration: 500 + 200 * Math.random(), easing: 'steps(10)' }).onfinish = () => el.remove();
    }
  }
  // The glitch of the parcel game: slices that jump sideways, and the scene behind them too.
  let tearing = 0;
  function tear(el) {
    if (still) return;
    const art = el.innerHTML;
    el.classList.add('torn');
    el.insertAdjacentHTML('beforeend', [[0, 66], [34, 33], [67, 0]].map(([a, b], i) => `<span class="slice c${i}" style="clip-path:inset(${a}% -20px ${b}% -20px)">${art}</span>`).join(''));
    tearing = 5;
  }
  function types(on) {
    places.forEach((el, i) => { el.querySelector('.type').innerHTML = on && PT.FILES[g.file].typed && g.types.length ? typeOf(g.types[i]) : ''; });
  }
  // The line of the file that the round has reached.
  function code() {
    const at = Math.min(7, Math.floor(8 * (total(g.need.slice(0, g.commit)) + g.caught) / total(g.need)));
    $('line').textContent = CODE[g.file][at];
    $('number').textContent = at + 1;
  }
  // The end of a round: the tune of the file plays, the pads light up in time and its code flies around.
  // The card comes a moment later, so that a quick tap for the last bug does not submit.
  let party = 0, late = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function celebrate() {
    let n = 0;
    const order = [3, 8, 4, 5, 9, 6, 7, 6, 9, 5, 4, 8];
    clearTimeout(flashed);
    types(false);
    party = setInterval(() => {
      lit = {};
      for (const k of [0, 4, 8]) lit[order[(n + k) % 12]] = 'tdbp'[(n >> 2) % 4];
      n++;
      paintPads();
      draw();
    }, still ? 1e9 : 30000 / music.state.tempo);
    $('fly').innerHTML = '';
    if (!still) for (let i = 0; i < 14; i++) {
      const el = Object.assign(document.createElement('code'), { textContent: CODE[g.file][i % 8].trim() });
      el.style.cssText = `top:${(i * 37) % 94}%;color:var(--${'lgpo'[i % 4]});animation-delay:${-(i * 1.7 % 5)}s;animation-duration:${4 + i % 3}s;animation-direction:${i % 2 ? 'reverse' : 'normal'}`;
      $('fly').append(el);
    }
    late = setTimeout(() => { late = 0; card(); }, 1800);
  }
  // Other places: the goal comes back for a moment, and the beats wait for it. It goes away by itself, or with P11.
  let brief = 0;
  function remind() {
    clearTimeout(brief);
    brief = setTimeout(resume, 5000);
    clearTimeout(timer); // the beat that was on its way
    card();
    draw();
  }
  function resume() {
    clearTimeout(brief);
    brief = 0;
    card();
    draw();
    wait();
  }
  function calm() {
    clearInterval(party);
    clearTimeout(late);
    late = 0;
    lit = {};
    $('fly').innerHTML = '';
    paintPads();
  }
  const go = text => `<button class="go">${text} <kbd>P11</kbd></button>`;
  const row = (name, value, kind = '') => `<li class="${kind}"><span>${name}</span><b>${value}</b></li>`;
  function hire() {
    if (g.phase !== 'issue' || trial) return;
    if (paid || pay()) { keep(); hunt.send('hire'); } else { play('nothing'); card(); }
  }
  function sums() {
    const { points, real } = hunt.result(), hit = g.broken, times = level > 1 ? PT.throwTimes(g.firsts) : PT.huntTimes(g.slowest);
    const why = level > 1 ? `${g.firsts} with the first duck` : `Tempo ${g.slowest}`;
    if (g.hired) return `<ul class="sums">${row('Bugs caught by your developer', total(g.need))}${row('Paid', `¤${paid}`)}${row('Points', 'none, it is a donation')}</ul>`;
    return `<ul class="sums">${row('Bugs caught', total(g.need))}${row('Features hit by mistake', hit, hit ? 'bad' : '')}`
      + `${level > 1 ? row('Ducks thrown', g.throws.length) : ''}${row('Pull request', '+4')}${times > 1 ? row(why, `× ${times}`) : ''}${real ? row('Tested on hardware', '+1') : ''}${hit ? row('Features hit', `−${hit}`, 'bad') : ''}${row('Points', points, 'total')}</ul>`;
  }
  const ODD = 'One is not like the others', LEVELS = ['Spot it', 'Duck throw', 'In the wind'];
  // The levels that are open, to pick from before a round.
  function choice() {
    const all = open(g.merged);
    if (all < 2) return '';
    return `<div class="levels" role="group" aria-label="Level"><kbd>P08</kbd>${LEVELS.slice(0, all).map((name, i) => `<button data-level="${i + 1}" aria-pressed="${i + 1 === level}">${name}</button>`).join('')}<kbd>P09</kbd></div>`;
  }
  function pickLevel(to) {
    if (g.phase !== 'issue' || to === level || to < 1 || to > open(g.merged)) return;
    use(to, g.seed, g.merged, g.points);
    hunt.on(react);
    hunt.send('tempo', music.state.tempo);
    place();
    play('level');
    keep();
    show(level === 1 ? 'Read the issue, then start.' : `${LEVELS[level - 1]}: help the owl throw a rubber duck at the bug.`);
    card();
    $('card').querySelector('[aria-pressed=true]').focus({ preventScroll: true });
  }
  function card() {
    const f = PT.FILES[g.file], el = $('card'), crowd = (g.phase === 'hunt' || trial) && g.commit === 1;
    el.hidden = g.phase === 'hunt' && !brief;
    el.classList.toggle('brief', !!brief);
    if (el.hidden) return;
    if (g.phase === 'issue' || brief) {
      const say = (c, type) => `<em>${f.typed && !crowd ? typeOf(type) : ''}${creature(c)}</em>`;
      const examples = crowd ? [[{ kind: 0, left: true }], [{ kind: 0, left: false }]] : [
        [[{ kind: 0, antennae: true }], [{ kind: 0 }]],
        [[{ kind: 1, one: true }], [{ kind: 1, antennae: true }]],
        [[{ kind: 2 }, 1], [{ kind: 2 }, 2]],
        [[{ kind: 3, five: true }], [{ kind: 3 }]],
        [[{ kind: 2, one: true, antennae: true }], [{ kind: 2, one: true }]],
      ][g.file];
      const purse = brief || paid || trial ? 0 : depot().game.earned();
      const dev = brief || trial ? '' : `<button class="hire" ${paid || purse >= PT.HIRE ? '' : 'disabled'}>${paid ? 'Let your developer go on' : `Hire a developer <span class="cones">¤${PT.HIRE}</span>`} <kbd>P10</kbd></button>
        <small class="cones">${paid ? 'Already paid.' : `You earned ¤${purse} in the parcel game. A developer does this round for you, as a donation without points.`}</small>`;
      el.innerHTML = `<div class="note">${brief ? `<small>${crowd ? 'For this part' : `Same goal, ${level > 1 ? 'higher stacks' : 'now on the pads'}`}</small>` : ''}<h3></h3><div class="kinds"><div><span>Bug</span><span>${say(...examples[0])}</span></div><div><span>Feature</span><span>${say(...examples[1])}</span></div></div><p></p>${brief ? '' : choice()}${go(brief ? 'Go on' : 'Start')}${dev}</div>`;
      el.querySelector('h3').textContent = crowd ? ODD : f.issue;
      el.querySelector('p').textContent = crowd ? 'They all look the same, but one small thing is off on the bug: where it looks, a leg, an eye or an antenna.' : f.more;
    }
    if (g.phase === 'ready') el.innerHTML = `<div class="note"><h3>All bugs caught</h3>${trial ? `<ul class="sums">${row('Bugs caught', total(g.need))}${row('Features hit by mistake', g.broken)}</ul>${go('Play it again')}<a class="install" href="playground.html">Back to the playground</a>` : sums() + go('Submit PR')}</div>`;
    if (g.phase === 'merged') {
      const last = g.merged % PT.FILES.length === 0;
      const won = g.hired ? `<b class="cones">¤${PT.HIRE} donated</b>` : `<b>+${hunt.result().points} points</b>`;
      const rows = g.hired ? row('Donated to open source', `¤${donated}`) + row('Pull requests donated', gifts) : row('Features hit this round', g.broken, g.broken ? 'bad' : '') + row('In all rounds', faults);
      const opened = last && PT.levelsOpen(g.merged) > PT.levelsOpen(g.merged - 1), nextLevel = PT.levelsOpen(g.merged), wait = PT.FILES.length - g.merged % PT.FILES.length;
      el.innerHTML = `<div class="note"><h3>${last ? `Release ${g.merged / PT.FILES.length} is out` : `Pull request ${g.merged}`}</h3><div class="review">${PT.art.courier}<p></p></div><div class="won"><b class="stamp">Merged</b>${won}</div><ul class="sums faults">${rows}${!last && nextLevel < LEVELS.length ? row(`Until ${nextLevel < 2 ? 'the duck throw' : 'the wind'}`, `${wait} more`) : ''}</ul>${go('Next issue')}${PT.BOARD && !ranks.named() ? '<button class="rank">Put it on the leaderboard</button>' : ''}</div>`;
      el.querySelector('p').textContent = opened ? (nextLevel === 2 ? 'Five files, all merged. I found a box of rubber ducks. Pick Duck throw on the next issue, and we aim them together.' : 'Another five merged. The wind is up. Pick In the wind on the next issue, if you dare.') : last ? 'Five files, all merged. The next release has bigger crowds. I will be on my branch.' : pick(g.hired ? THANKS : OWL[Math.min(2, g.broken)]);
    }
    for (const x of el.querySelectorAll('.cones, .sums b')) if (x.textContent.includes('¤')) PT.art.write(x, x.textContent);
    effects();
  }
  function show(text) {
    const f = PT.FILES[g.file];
    document.body.classList.toggle('paused', g.paused);
    $('issue').textContent = g.phase === 'issue' ? `Issue in ${f.name}` : (g.phase === 'hunt' || trial) && g.commit === 1 ? ODD : f.issue;
    $('merged').textContent = `${g.points} points`;
    $('merged').title = `${g.merged} pull requests merged`;
    code();
    $('diff').innerHTML = g.need.map((n, c) => `<span>${Array.from({ length: n }, (_, i) => `<i class="${c < g.commit || g.phase === 'ready' || g.phase === 'merged' || (c === g.commit && i < g.caught) ? 'in' : i >= PT.BUGS[c] ? 'extra' : ''}"></i>`).join('')}</span>`).join('');
    $('diff').setAttribute('aria-label', `${trial && level === 1 ? '' : `Commit ${g.commit + 1} of 3, `}${g.caught} of ${g.need[g.commit]} bugs`);
    $('next').hidden = !g.paused; // everything else goes on from the card
    $('pause').disabled = g.phase !== 'hunt';
    $('pause').setAttribute('aria-pressed', g.paused);
    if (text) $('status').textContent = text;
    draw();
  }

  // The drawn Simple Touch and a real one call the same functions.
  const PAUSE = 2, HIRE = 10, NEXT = 11;
  const state = { pads: new Array(12).fill('off'), pots: [0.5, 0.5, 0.5, 0, 0, 0, 0, 0.5], switches: [0, 2], on: false }, hit = new Array(12).fill(false);
  // The effects of the standalone mode, on every sound.
  const effect = name => ({ name: name[0].toUpperCase() + name.slice(1), turn(v) { if (name === 'echo') return effects(); music.state.knobs[name] = v; play('knob', { name }); } }); // the echo also follows the force of a throw
  const pots = [
    ...['echo', 'tone', 'length', 'drift', 'grit'].map(effect),
    { name: 'Scale', turn(v) { const s = owned[Math.min(owned.length - 1, Math.floor(v * owned.length))]; if (s.id !== scale) { scale = s.id; play('scale'); } }, text: () => PT.SCALES[music.scale()].name },
  ];
  // The faders: tempo and loops, or the aim in level 2 and 3. Tempo and loops are then on the screen only.
  const angle = () => { const a = Math.round((yard.aim - 63.5) / 63.5 * 75); return `${Math.abs(a)}° ${a < 0 ? 'left' : 'right'}`; };
  let loud = 0.5; // the loops
  const loops = v => { loud = Math.max(0, Math.min(1, v)); sound.loops(loud); $('loops').value = Math.round(loud * 100); };
  const FADERS = [
    [{ name: 'Tempo', turn: v => tempo(T.min + v * (T.max - T.min)), text: () => `${music.state.tempo} beats per minute` }, { name: 'Loops', what: ' level', turn: loops }],
    [{ name: 'Aim', turn: v => yard.set(v * 127, yard.force), text: angle }, { name: 'Force', turn: v => yard.set(yard.aim, v * 127), text: () => `${Math.round(yard.force / 1.27)}` }],
  ];
  pots.push(...FADERS[0]);
  // The aim changes all sounds. Direction is a filter: it closes to the left and takes the bass away to the right.
  // Force is grit and echo. Without a duck in hand everything sounds as usual.
  function effects() {
    const side = yard.aim / 63.5 - 1, f = yard.force / 127, on = level > 1 && g.phase === 'hunt' && !brief, base = state.pots[0];
    const to = on ? { filter: Math.abs(side) < 0.02 ? 0.5 : 0.5 + Math.sign(side) * Math.sqrt(Math.abs(side)) * (side < 0 ? 0.46 : 0.4), echo: Math.min(1, base * 0.2 + f * 0.9), dirt: 0.2 + f * 0.7 } : { filter: 0.5, echo: base, dirt: 0 };
    for (const [name, v] of Object.entries(to)) if (music.state.knobs[name] !== v) { music.state.knobs[name] = v; play('knob', { name }); }
  }
  const felt = []; // where the faders of a connected Simple Touch are
  // Puts the level on the page.
  function place() {
    document.body.classList.toggle('throwing', level > 1);
    pots.splice(6, 2, ...FADERS[level > 1 ? 1 : 0]);
    state.pots[6] = level > 1 ? yard.aim / 127 : (music.state.tempo - T.min) / (T.max - T.min);
    state.pots[7] = level > 1 ? yard.force / 127 : loud;
    panel.rename(pots);
    build();
    if (level > 1) { yard.open(hunt); if (state.on && felt.length) yard.set((felt[6] ?? yard.aim / 127) * 127, (felt[7] ?? yard.force / 127) * 127); hand(); } else yard.close();
    effects();
  }
  // The Throw button.
  function hand() {
    if (level === 1) return;
    $('throw').setAttribute('aria-disabled', !yard.ready() || g.paused || g.hired || !!brief); // a disabled button would lose the focus and the space bar
    $('at').textContent = `${angle()}, force ${FADERS[1][1].text()}`;
  }
  const fire = real => { if (level > 1 && yard.ready() && !brief) hunt.send('throw', yard.aim, yard.force, real); };
  const said = i => pots[i].text ? pots[i].text() : Math.round(state.pots[i] * 100);
  function draw() {
    hand();
    if (!$('board').offsetWidth) return;
    const on = g.phase === 'hunt' && !g.paused && !brief;
    panel.labels.forEach((el, n) => { const i = PADS().indexOf(n); el.textContent = { [PAUSE]: 'Pause', [HIRE]: g.phase === 'issue' && !trial ? 'Hire' : '', [NEXT]: 'Next' }[n] || (i < 0 ? '' : n); });
    const levels = g.phase === 'issue' && open(g.merged) > 1;
    if (levels || level > 1) for (const n of [8, 9]) panel.labels[n].textContent = levels ? (n === 8 ? '◂' : '▸') : g.phase === 'hunt' ? 'Throw' : '';
    state.pads = hit.map((down, n) => {
      if (down) return 'hit';
      if (g.phase === 'ready' && lit[n]) return 'hit';
      if (n === NEXT) return on || late ? 'off' : 'hint';
      if (n === PAUSE) return g.phase === 'hunt' ? 'idle' : 'off';
      if (n === HIRE && g.phase === 'issue' && !trial) return 'idle';
      if (levels && (n === 8 || n === 9)) return 'idle';
      const i = PADS().indexOf(n);
      if (level > 1) return i < 0 || !on ? 'off' : yard.ready() ? 'hint' : 'idle';
      return i < 0 || !on ? 'off' : g.out.some(c => c.place === i) ? 'held' : 'idle';
    });
    PT.board.draw($('board'), state);
    panel.show();
  }
  const device = {
    // real: from a connected one, not from the picture of it.
    pad(n, down, real) {
      if (hit[n] === down) return;
      hit[n] = down;
      draw();
      if (!down) return;
      if (n === NEXT) next(); else if (n === HIRE) hire(); else if (n === PAUSE) hunt.send('pause'); else if (g.phase === 'issue') { if (n === 8 || n === 9) pickLevel(level + (n === 8 ? -1 : 1)); } else if (level > 1) { if (n === 8 || n === 9) fire(real); } else if (PADS().includes(n)) hunt.send('hit', PADS().indexOf(n), real);
    },
    pot(i, v) {
      if (i > 5) felt[i] = v;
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
    canSound(send, version) {
      sound.device(send, version > 1);
      oled.connect(send, version);
      if (version < 4 && (level > 1 || open(g.merged) > 1)) setTimeout(() => { document.querySelector('.midi').textContent = 'Connected. For the filter and grit of the duck throw, install the new firmware or turn the right switch to the computer.'; });
    },
    connected(on) { state.on = on; document.body.classList.toggle('board', on); hit.fill(false); sound.device(null); oled.connect(null); draw(); },
  };
  const panel = PT.createPanel($('controls'), $('board'), { pots, value: i => state.pots[i], said, pot: device.pot, pad: (n, down) => device.pad(n, down), switches: ['Left switch: not used here', 'Right switch: where the sound comes from'], flip: i => device.turnSwitch(i, (state.switches[i] + 1) % 3) });
  new ResizeObserver(draw).observe($('board'));
  const midi = PT.createMidi({ ...device, pad: (n, down) => device.pad(n, down, true) }, text => { document.querySelector('.midi').textContent = /blocked/.test(text) && self !== top ? 'This preview has no access to MIDI. Open the game in Chrome itself to use a Simple Touch.' : text; });

  // The clock of the hunt: one step on every beat of the loops.
  let timer = 0;
  function wait() {
    clearTimeout(timer);
    if (g.phase === 'hunt' && !g.paused && !brief) timer = setTimeout(() => { if (!document.hidden && !yard.flying) hunt.send('beat'); wait(); }, sound.untilBeat());
  }
  let closed = false; // true once the online copy of the game came in its place
  function keep() { if (!trial && !closed) try { localStorage.setItem(KEY, JSON.stringify({ points: g.points, faults, paid, donated, gifts, seed: g.phase === 'merged' ? 0 : g.seed, merged: g.merged, level, tempo: music.state.tempo })); } catch {} }
  // Points for the tempo. The slowest one of a hunt counts.
  function times() { if (level === 1) $('times').textContent = `× ${PT.huntTimes(g.phase === 'hunt' ? g.slowest : g.tempo)}`; } // only seen in level 1
  function tempo(n) {
    music.state.tempo = Math.max(T.min, Math.min(T.max, Math.round(n)));
    if (level === 1) state.pots[6] = (music.state.tempo - T.min) / (T.max - T.min);
    $('tempo').value = $('bpm').textContent = music.state.tempo;
    hunt.send('tempo', music.state.tempo);
    times();
    play('tempo');
    wait();
    keep();
    draw();
  }

  const GOALS = ['Which side has the bug?', 'They look the same, but one small thing is off. Which side?', 'Now on the pads, with the issue above. Where is the bug?'];
  const TOLD = { left: 'It looked the other way.', five: 'It had a leg less.', sleepy: 'It had a sleepy eye.', bare: 'One antenna had no tip.' };
  const THROWS = ['Aim, and throw the duck at the bug.', 'They look the same, but one small thing is off on the bug.', 'The issue above again, now behind higher stacks.'];
  const goal = () => g.hired ? 'Your developer is on it. Sit back and listen.' : level === 1 ? GOALS[g.commit] : THROWS[g.commit] + (g.wind ? ` Wind to the ${g.wind < 0 ? 'left' : 'right'}, ${PT.windStrength(g.wind)} of 5.` : '');
  // Everything the page does for what the rules report.
  function react(e) {
    if (level > 1 && e.type === 'show') { yard.show(); play('pick', { parcel: g.out[0].kind }); if (g.phase === 'hunt') show(goal()); }
    else if (e.type === 'throw') { yard.toss(e); play('undo'); }
    else if (e.type === 'show') {
      build(); // if the beats came faster than the pause after a commit
      types(true);
      for (const c of g.out) {
        const el = Object.assign(document.createElement('span'), { className: 'critter', innerHTML: creature(c) });
        el.dataset.place = c.place;
        el.dataset.kind = c.kind;
        if (c.bug) el.dataset.bug = 1;
        places[c.place].lastElementChild.append(el);
      }
      play('pick', { parcel: g.out[0].kind }); // a creature has the voice of its head
    } else if (e.type === 'gone') { clear(); types(false); play('gone'); }
    else if (e.type === 'squash') {
      clear(e.place, 'flat');
      flash(e.place, 'fixed');
      play('move', { parcel: e.kind });
      show(`${pick(['Squashed.', 'Fixed that one.', 'Out of the code.'])} ${TOLD[g.tell] || ''}`);
    } else if (e.type === 'break') {
      clear(e.place, 'hurt');
      flash(e.place, 'broken');
      play('wrong');
      show(g.tell ? `Wrong side. ${TOLD[g.tell].replace('It', 'The bug')} One more to catch.` : 'That was a feature. One more bug to catch.');
    } else if (e.type === 'miss') play('nothing');
    else if (e.type === 'start') { play('start'); card(); times(); show(goal()); }
    else if (e.type === 'commit') { play('packed'); if (level > 1) { if (!g.hired) remind(); } else setTimeout(() => { if (g.phase === 'hunt') { build(); types(false); if (g.hired) draw(); else remind(); } }, 420); show(`Commit ${g.commit} of 3 is in. ${goal()}`); }
    else if (e.type === 'ready') { play('packed'); celebrate(); show(trial ? 'All caught.' : 'Your pull request is ready.'); }
    else if (e.type === 'merged') { ranks.add({ pr: e.pr }); faults += g.broken; calm(); play('merged'); card(); show('The owl merged your pull request.'); }
    else if (e.type === 'donated') { ranks.add({ gift: g.seed }); donated += paid; gifts++; paid = 0; calm(); play('merged'); card(); show('The owl merged your donation.'); }
    else if (e.type === 'issue') { play('level', { travel: true }); clear(); if (level > 1) yard.show(); build(); types(false); card(); show('Read the issue, then start.'); }
    else if (e.type === 'pause') show(g.paused ? 'Paused. Read the code, take a breath.' : goal());
    if (e.type !== 'beat' && e.type !== 'miss') draw();
    if (['start', 'pause'].includes(e.type)) wait();
    if (['merged', 'donated', 'issue'].includes(e.type)) { keep(); times(); }
  }
  hunt.on(react);
  const yard = PT.createYard($('yard'), {
    still, parts: c => Object.values(parts(c)).flat(),
    aim(a, f) { if (level > 1) { state.pots[6] = a / 127; state.pots[7] = f / 127; effects(); draw(); } },
    touch(e, kind) {
      if (e.type === 'bug') { play('move', { parcel: kind }); show(`${pick(['Quack. Bug fixed.', 'You explained it to the duck. Bug gone.', 'The duck found it.'])} ${TOLD[g.tell] || ''}`); }
      else if (e.type === 'feature') { play('wrong'); if (!still) tearing = 5; show('That was a feature. One more bug to catch.'); }
      else play('nothing');
    },
    landed(e, out) { if (e.bug && e.hurt) show('Off a feature and onto the bug. One fixed, one more to catch.'); else if (!e.bug && !e.hurt) show(out ? 'Gone. We have more ducks.' : 'Missed. The dots show how it flew.'); },
    ready: draw,
  });
  const next = () => { if (brief && !g.paused) resume(); else if (!late && (g.phase !== 'hunt' || g.paused)) hunt.send('next'); };

  // The whole side or pad counts, not only the creature.
  field.addEventListener('pointerdown', e => {
    if (e.button) return;
    const box = ground.getBoundingClientRect();
    const place = hunt.onPads() ? PADS().indexOf(B.padAt((e.clientX - box.left) / box.width * B.W, CROP.y + (e.clientY - box.top) / box.height * CROP.h)) : +(e.target.closest('.place')?.dataset.place ?? -1);
    if (place >= 0) hunt.send('hit', place);
  });
  const mute = on => { sound.mute(on); $('sound').textContent = on ? 'Sound off' : 'Sound on'; };
  $('next').addEventListener('click', next);
  $('card').addEventListener('click', e => { if (e.target.closest('.go')) next(); else if (e.target.closest('.hire')) hire(); else if (e.target.closest('.rank')) ranks.open(g.hired ? 'patron' : 'nerd'); else pickLevel(+e.target.closest('[data-level]')?.dataset.level); });
  $('openRanks').addEventListener('click', () => ranks.open());
  $('pause').addEventListener('click', () => hunt.send('pause'));
  $('sound').addEventListener('click', () => mute(!sound.muted));
  $('connect').addEventListener('click', midi.connect);
  $('throw').addEventListener('click', () => fire());
  $('loops').addEventListener('input', e => loops(e.target.value / 100));
  $('tempo').min = T.min;
  $('tempo').max = T.max;
  $('tempo').addEventListener('input', e => tempo(+e.target.value));
  addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return;
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], step = e.shiftKey ? 5 : 1;
    if (way && level > 1 && g.phase === 'hunt' && !brief && !e.target.closest?.('[type=range], [role=slider]')) { e.preventDefault(); return yard.set(yard.aim + way[0] * step, yard.force + way[1] * step); }
    if (e.key === ' ' && level > 1 && !e.target.closest?.('button, a')) { e.preventDefault(); if (!e.repeat) fire(); return; }
    if (e.repeat) return;
    if (way?.[0] && g.phase === 'issue' && !e.target.closest?.('[type=range], [role=slider]')) return pickLevel(level + way[0]);
    const digit = /^(?:Digit|Numpad)([3-9])$/.exec(e.code), k = e.key.toLowerCase();
    if (!hunt.onPads() && (k === 'arrowleft' || k === 'arrowright') && !e.target.closest?.('[type=range], [role=slider]')) { e.preventDefault(); hunt.send('hit', +(k === 'arrowright')); }
    else if (digit) { if (PADS().includes(+digit[1])) hunt.send('hit', PADS().indexOf(+digit[1])); }
    else if (k === 'n' || (k === 'enter' && !e.target.closest?.('button, a'))) next();
    else if (k === 'h') hire();
    else if (k === 'p') hunt.send('pause');
  });

  // Another tab played on or opened a saved game: start again from that, or this page would write its old state over it.
  const same = () => { if (trial) return true; const x = read(KEY); return [['points', g.points], ['merged', g.merged], ['faults', faults], ['paid', paid], ['donated', donated], ['gifts', gifts]].every(([k, v]) => count(x[k]) === v); };
  addEventListener('storage', e => { if ((e.key === KEY || e.key === null) && !same()) location.reload(); });
  addEventListener('pageshow', e => { if (e.persisted && !same()) location.reload(); });

  if (!trial) PT.createLogin(() => { closed = true; });

  let frame = 0;
  const paint = () => { if (!document.hidden) { PT.art.scene($('scene'), frame++, tearing); if (tearing) tearing--; } };
  paint();
  if (!still) setInterval(paint, 90);
  mute(parcels.muted === true);
  tempo(music.state.tempo);
  place();
  types(false);
  card();
  show('Read the issue, then start.');
}
