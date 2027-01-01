/* The page of the warehouse duel: keeps the turns of js/duel.js, moves the hand of the bot, and wires pointer, keyboard and Simple Touch.
   js/warehouse.js draws, js/play-shifts.js adds the day and night shift. It is a level of the playground, so it keeps and pays nothing. Only shifts online go to a server: js/online.js. */
{
  const PT = globalThis.PT, { W, WAY, WINS, LIMIT, LOW, HIGH } = PT.DUEL;
  const $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const [k, v] of Object.entries(PT.art.colours)) document.documentElement.style.setProperty('--' + k, v);
  let parcels = {};
  try { parcels = JSON.parse(localStorage.getItem('parceltouch')) || {}; } catch {} // the scale and the sound come from the game
  const fresh = () => crypto.getRandomValues(new Uint32Array(1))[0] || 1;
  const NAMES = ['Green', 'Pink'], LOOPS = [0, 2, 1, 3];
  const name = who => g.shift ? shifts.name(who) : who && g.bot ? 'The bot' : NAMES[who];
  const lower = who => name(who).replace('The', 'the'); // in the middle of a sentence
  let duel = null, g = null, aim = 72, force = 70, on = false; // on: a duel is being played
  let bot = 0; // counts up with every duel, so that a late timer does nothing
  let shifts = null; // the day and night shift, below
  let goal = null; // where the hand of the bot goes

  // What the sound and the OLED need to know, in the shape of the parcel game, as in js/hunt.js.
  const ears = [], rack = () => ({ type: 'rack', only: -1, items: [], boxes: [] });
  const music = {
    state: { tempo: 84, mine: -1, band: false, won: false, level: 0, held: -1, friend: true, hunt: 'throw', home: false, knobs: { ...PT.KNOBS, echo: 0.5, drift: 0, volume: 1, filter: 0.5, dirt: 0 },
      octave: 1, arp: { set: [], length: [], order: 0 }, state: { done: [], slots: [rack()], route: [], at: 0, money: 0, delay: 0 } },
    scale: () => Math.max(0, PT.SCALES.findIndex(s => s.id === parcels.game?.scale)), others: () => [],
    on: fn => ears.push(fn),
  };
  // Every hit adds a loop.
  function play(type, data) {
    const m = music.state;
    m.won = !!g && g.phase === 'done';
    m.state.done = g && on ? LOOPS.slice(0, 1 + Math.min(3, g.points[0] + g.points[1])).map(kind => ({ kind })) : [];
    ears.forEach(fn => fn({ type, ...data }, m));
  }
  const sound = PT.createSound(music), oled = PT.createOled(music);
  const pots = [0.5, 0.5, 0.5, 0, 0, 0], KNOBS = ['echo', 'tone', 'length', 'drift', 'grit'];
  function effects() {
    const mine = on && g.phase === 'aim', way = g ? WAY[g.turn] : 1, up = (LOW + aim * (HIGH - LOW) / 127) * Math.PI / 180;
    for (const [k, v] of Object.entries(mine ? PT.throwSound(way * Math.cos(up), force / 127, pots[0]) : { filter: g?.phase === 'tape' ? 0.3 : 0.5, echo: pots[0], dirt: 0 })) if (music.state.knobs[k] !== v) { music.state.knobs[k] = v; play('knob', { name: k }); }
  }

  // The delay timers. They run to the new time, an hour at a time.
  const shown = [0, 0], ducks = PT.art.duck;
  const late = h => `${Math.floor(h / 24)} d ${String(h % 24).padStart(2, '0')} h`;
  for (const who of [0, 1]) $('tally' + who).innerHTML = `<b></b><span class="hits" role="img">${ducks.repeat(WINS)}<b class="count"></b></span><span class="late">Delay <output></output></span><i class="full"><i></i></i>`;
  function tally() {
    for (const who of [0, 1]) {
      const el = $('tally' + who), points = g ? g.points[who] : 0;
      el.querySelector('b').textContent = g ? name(who) : NAMES[who];
      el.classList.toggle('turn', on && g.phase === 'aim' && g.turn === who);
      el.querySelector('.hits').setAttribute('aria-label', g?.shift ? `${points} hits` : `${points} of ${WINS} hits`);
      [...el.querySelectorAll('.hits svg')].forEach((d, i) => d.classList.toggle('in', i < points));
    }
    document.body.classList.toggle('shift', !!g?.shift);
    if (g?.shift) for (const who of [0, 1]) $('tally' + who).querySelector('.count').textContent = g.points[who];
    const n = g ? Math.abs(g.wind) : 0;
    $('wind').textContent = n ? g.wind > 0 ? `Fan ${'›'.repeat(n)}` : `${'‹'.repeat(n)} Fan` : 'Fan off';
    $('wind').setAttribute('aria-label', n ? `The fan blows to the ${g.wind > 0 ? 'right' : 'left'}, ${n} of 5` : 'The fan is off');
    const other = shifts?.button(); // during a night shift, Throw does more
    $('throw').firstChild.data = `${other || 'Throw'} `;
    $('throw').setAttribute('aria-disabled', !mine() && !other);
    $('at').textContent = on && (g.phase === 'aim' || g.phase === 'fly') ? `${Math.round(LOW + aim * (HIGH - LOW) / 127)}°, force ${Math.round(force / 1.27)}` : '';
  }
  const target = [0, 0];
  let wait = 0;
  function timers(dt) {
    if ((wait += dt) < 24) return;
    wait = 0;
    for (const who of [0, 1]) {
      const el = $('tally' + who).querySelector('.late'), out = el.querySelector('output'), runs = shown[who] < target[who];
      if (shown[who] > target[who]) shown[who] = target[who];
      if (runs) shown[who] = still ? target[who] : shown[who] + 1;
      const text = late(shown[who]);
      if (out.textContent !== text) { out.textContent = text; $('tally' + who).querySelector('.full i').style.width = `${Math.min(100, shown[who] / LIMIT * 100)}%`; }
      el.classList.toggle('runs', runs);
    }
  }

  const say = text => { $('status').textContent = text; };
  const mine = () => on && !shifts?.waits() && g.phase === 'aim' && !(g.bot && g.turn === 1);
  function set(a, f) {
    const clamp = v => Math.max(0, Math.min(127, v));
    aim = clamp(a); force = clamp(f);
    hall.aim(Math.round(aim), Math.round(force));
    effects();
    tally();
  }
  const fire = () => { if (shifts?.press()) return; if (mine() && !shifts.toss(Math.round(aim), Math.round(force))) duel.send('throw', Math.round(aim), Math.round(force)); };
  // The hand of the bot goes to where it throws, and waits a moment.
  function hand(dt) {
    timers(dt);
    shifts.frame(dt);
    if (!goal || !on) return;
    if (goal.wait > 0) { goal.wait -= dt; return; }
    const step = dt / 14, near = (a, b) => Math.abs(b - a) <= step ? b : a + Math.sign(b - a) * step;
    if (aim !== goal.a || force !== goal.f) { set(near(aim, goal.a), near(force, goal.f)); if (aim === goal.a && force === goal.f) goal.wait = 350; return; }
    const { a, f } = goal;
    goal = null;
    duel.send('throw', a, f);
  }
  const hall = PT.createWarehouse($('hall'), {
    still, frame: hand,
    touch(e) { if (e.hours) target[g.turn] += e.hours; heard(e); },
    landed: () => duel.send('settle'),
  });
  // What a flight sounds like, and what there is to say about it.
  function heard(e) {
    if (e.type === 'knock') play('move', { parcel: e.gone[0][2] - 1 });
    if (e.type === 'lamp') play('pick', { parcel: 1 });
    if (e.type === 'claw') { play('move', { parcel: e.kind ? e.kind - 1 : 2 }); if (e.kind) say('That one was on its way out. Back to the pile.'); }
    if (e.type === 'stuck') { play('nothing'); say('The duck is stuck in the roof. Somebody will find it in spring.'); }
    if (e.type === 'fall') { play('push'); say('A whole rack goes over. That will take days to sort out.'); }
    if (e.type === 'hit' && g.shift) { play(e.who === g.turn ? 'wrong' : 'packed'); say(e.who === g.turn ? 'The duck came back. That is a hit for nobody.' : 'Quack. Down goes the cardboard.'); tally(); }
    else if (e.type === 'hit') {
      play(e.who === g.turn ? 'wrong' : 'packed');
      say(e.who === g.turn ? `The duck came back to ${lower(e.who)}. That is a hit for ${lower(1 - e.who)}.` : `Quack. ${name(g.turn)} hit ${lower(e.who)}.`);
      tally();
    }
  }
  const meet = PT.createMeet(), { felt } = meet; // the faders are shared, so they take over only when they reach the aim of who is up

  function turn(text) {
    [aim, force] = g.aims[g.turn];
    if (felt.length) meet.loosen();
    hall.show(duel);
    set(aim, force);
    play('pick', { parcel: g.turn ? 3 : 0 });
    say(`${text} ${g.bot && g.turn ? 'The bot takes aim.' : g.bot ? 'Your turn.' : `${name(g.turn)} throws.`}`.trim());
    if (g.bot && g.turn) { const now = bot; setTimeout(() => { if (now !== bot) return; const [a, f] = duel.think(); goal = { a, f, wait: 0 }; }, 700); }
  }
  function react(e) {
    if (g.shift && e.type !== 'throw') return shifts.react(e);
    if (e.type === 'throw') { hall.toss(e); play('undo'); effects(); tally(); if (!g.bot || !g.turn) say(''); }
    if (e.type === 'turn') turn('');
    if (e.type === 'round') turn(`Round ${g.round}. ${g.wind ? `The fan blows to the ${g.wind > 0 ? 'right' : 'left'}, ${Math.abs(g.wind)} of 5.` : 'The fan is off.'}`);
    if (e.type === 'done') { play('arrived'); effects(); tally(); card(); }
  }
  function start(against) {
    bot++;
    goal = null;
    duel = PT.createDuel(fresh(), against);
    g = duel.state;
    on = true;
    target.fill(0);
    duel.on(react);
    PT.duel = duel; // for trying commands from the browser console
    $('card').hidden = true;
    play('level', { travel: true });
    turn('First to three hits.');
    $('throw').focus({ preventScroll: true });
  }
  const row = (what, a, b) => `<tr><th>${what}</th><td>${a}</td><td>${b}</td></tr>`;
  function card() {
    shifts?.stop();
    const over = g && g.phase === 'done', el = $('card');
    el.hidden = false;
    const you = over && g.bot && !g.winner;
    el.innerHTML = `<div class="slip"><h2>${over ? you ? 'You win' : `${name(g.winner)} wins` : 'Warehouse duel'}</h2>${over
      ? `<p>${g.why === 'delay' ? `${name(1 - g.winner)} caused three weeks of delay, and the owl sent them home.` : 'Three hits. Now somebody has to sort all this out.'}</p>
        <table><tr><td></td><th>${name(0)}</th><th>${name(1)}</th></tr>${row('Hits', ...g.points)}${row('Ducks thrown', ...g.ducks)}${row('Delay', ...g.delay.map(late))}</table>`
      : `<p>Two employees, a quiet night and a box of rubber ducks. Take turns, and hit the other three times.</p><p class="more">Racks and parcels in the way can go, but every one you knock over adds to your delay. At three weeks the owl sends you home.</p>`}
      <button data-bot="1">Against the bot</button><button data-bot="0">Two players <small>on this screen</small></button>${PT.BOARD && PT.DISCORD ? `<button data-online>Challenge a player <small>${PT.signedIn() ? 'online, each when you have time' : 'online, sign in with Discord'}</small></button>` : ''}<a class="install" href="playground.html">Back to the playground</a></div>`;
    el.querySelector(`[data-bot="${+!(over && !g.bot)}"]`).focus({ preventScroll: true });
  }
  $('card').addEventListener('click', e => { const b = e.target.closest('[data-bot]'); if (b) start(b.dataset.bot === '1'); if (e.target.closest('[data-online]')) shifts.online(); });
  function leave() { bot++; goal = null; on = false; g = duel = null; shifts.stop(); target.fill(0); play('level', {}); effects(); tally(); demo(); card(); say(''); }
  $('again').addEventListener('click', leave);
  PT.go.duels = () => { leave(); shifts.online(); };
  // On a phone the card is a part of the page, which can be scrolled down when it goes.
  new MutationObserver(() => scrollTo(0, 0)).observe($('card'), { attributeFilter: ['hidden'] });

  // Dragging moves the point that the duck flies towards, from where it was: further away is harder.
  const FAR = 120, field = document.querySelector('.arena'); // also beside the picture, so a finger never has to cover it
  let from = null;
  const spot = () => { const a = (LOW + aim * (HIGH - LOW) / 127) * Math.PI / 180, d = 12 + force / 127 * FAR; return [Math.cos(a) * d, Math.sin(a) * d]; };
  field.addEventListener('pointerdown', e => { if (from || e.button || !mine() || e.target.closest('#card')) return; from = { id: e.pointerId, x: e.clientX, y: e.clientY, at: spot(), turn: g.turn }; field.setPointerCapture(e.pointerId); });
  field.addEventListener('pointermove', e => {
    if (from?.id !== e.pointerId || !mine() || from.turn !== g.turn) return;
    const k = W / $('hall').clientWidth, x = from.at[0] + (e.clientX - from.x) * k * WAY[g.turn], y = from.at[1] + (from.y - e.clientY) * k;
    const up = Math.atan2(y, x) * 180 / Math.PI;
    set((Math.max(LOW, Math.min(HIGH, up < -90 ? HIGH : up)) - LOW) / (HIGH - LOW) * 127, (Math.hypot(x, y) - 12) / FAR * 127);
  });
  for (const x of ['pointerup', 'pointercancel']) field.addEventListener(x, e => { if (from?.id === e.pointerId) from = null; });

  $('throw').addEventListener('click', fire);
  const mute = off => { sound.mute(off); $('sound').textContent = off ? 'Sound off' : 'Sound on'; };
  $('sound').addEventListener('click', () => mute(!sound.muted));
  addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return;
    const way = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowRight: [0, 1], ArrowLeft: [0, -1] }[e.key], step = e.shiftKey ? 5 : 1;
    if (way && mine()) { e.preventDefault(); return set(Math.round(aim) + way[0] * step, Math.round(force) + way[1] * step * WAY[g.turn]); }
    if (e.key === ' ' && on && !e.target.closest?.('button:not(#throw), a, input:not(#scrub)')) { e.preventDefault(); if (!e.repeat && !shifts.space()) fire(); }
  });
  $('throw').addEventListener('keyup', e => { if (e.key === ' ') e.preventDefault(); }); // or the button would throw once more

  // A Simple Touch: the faders aim, P08 or P09 throws, P11 starts.
  const hit = new Array(12).fill(false);
  const midi = PT.createMidi({
    pad(n, down) {
      if (hit[n] === down) return;
      hit[n] = down;
      if (!down) return;
      if (n === 8 || n === 9) fire();
      if (shifts.pad(n)) return;
      if (n === 11 && !$('card').hidden) start(g ? g.bot : false);
      if (n === 10 && !$('card').hidden) start(true);
    },
    pot(i, v) {
      if (i < 5) { pots[i] = v; if (i) { music.state.knobs[KNOBS[i]] = v; play('knob', { name: KNOBS[i] }); } else effects(); }
      if (i < 6 || shifts.pot(i, v)) return;
      const takes = meet.takes(i, v, (i === 6 ? aim : force) / 127);
      if (takes && mine()) set(i === 6 ? v * 127 : aim, i === 7 ? v * 127 : force);
    },
    turnSwitch(i, at) { if (i) sound.place(at); },
    canSound(send, version) { sound.device(send, version > 1); oled.connect(send, version); },
    connected() { meet.clear(); felt.length = 0; hit.fill(false); sound.device(null); oled.connect(null); },
  }, text => { document.querySelector('.midi').textContent = text; });
  $('connect').addEventListener('click', midi.connect);

  // Behind the first card stands a warehouse to look at.
  function demo() { hall.show(PT.createDuel(fresh())); }
  // The day and night shift uses this page. look: shows another warehouse, with or without somebody throwing.
  shifts = PT.createShifts({
    hall, say, play, tally, fresh, heard, late, leave, canvas: $('hall'), field, card: $('card'), still,
    look(d, text) {
      bot++; goal = null; duel = d; g = d.state; on = true;
      d.on(react);
      g.delay.forEach((h, i) => { target[i] = h; });
      $('card').hidden = true;
      if (felt.length) meet.loosen();
      hall.show(d);
      if (g.phase === 'aim') set(...g.aims[g.turn]); else { effects(); tally(); }
      say(text);
    },
    timers: (hours, now) => hours.forEach((h, i) => { target[i] = h; if (now) shown[i] = h; }),
    now: () => bot,
  });
  PT.createLogin(() => {}, true); // only to sign in: this page changes nothing in the game
  mute(parcels.muted === true);
  demo();
  tally();
  if (!shifts.open()) card();
}
