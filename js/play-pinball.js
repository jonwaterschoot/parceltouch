/* The page of the pinball table: runs js/pinball.js in time, and wires pointer, keyboard, sound and Simple Touch.
   js/cabinet.js draws the table and js/dots.js the LED panel. It is a level of the playground, so it keeps nothing and pays nothing. Only a high score goes to the leaderboard, js/ranks.js. */
{
  const PT = globalThis.PT, { HZ, BALLS, RUN, FEED, MULTI, POINTS, LONGEST } = PT.PINBALL;
  const $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const [k, v] of Object.entries(PT.art.colours)) document.documentElement.style.setProperty('--' + k, v);
  let parcels = {};
  try { parcels = JSON.parse(localStorage.getItem('parceltouch')) || {}; } catch {} // the scale and the sound come from the game
  const T = PT.TEMPO, LOOPS = [0, 1, 3, 2], [KICK, SNARE, RIM, CLAP, HAT, OPEN, BELL] = [0, 1, 2, 3, 4, 5, 6];
  const BURST = 240; // milliseconds of grit after a shake
  let pinball = PT.createPinball(1), g = pinball.state, seed = 1, best = 0;

  // What the sound and the OLED need to know, in the shape of the parcel game, as in js/hunt.js.
  const ears = [], rack = () => ({ type: 'rack', only: -1, items: [], boxes: [] });
  const music = {
    state: { tempo: 96, mine: -1, band: false, won: false, level: 0, held: -1, friend: true, hunt: 'pinball', home: false, knobs: { ...PT.KNOBS, echo: 0.3, drift: 0, volume: 1, filter: 0.5, dirt: 0 },
      octave: 1, arp: { set: [], length: [], order: 0 }, state: { done: [], slots: [rack()], route: [], at: 0, money: 0, delay: 0 } },
    scale: () => Math.max(0, PT.SCALES.findIndex(s => s.id === parcels.game?.scale)), others: () => [],
    on: fn => ears.push(fn),
  };
  // One loop plays along, one more for every ramp, and all of them in multiball.
  function play(type, data) {
    const on = !['ready', 'over'].includes(g.phase) && !g.tilt;
    music.state.state.done = on ? LOOPS.slice(0, g.phase === 'hop' || g.multi ? 4 : 1 + g.row).map(kind => ({ kind })) : [];
    ears.forEach(fn => fn({ type, ...data }, music.state));
  }
  const sound = PT.createSound(music), oled = PT.createOled(music);
  const KNOBS = ['echo', 'tone', 'length', 'drift', 'grit'];
  function knob(name, v) { if (music.state.knobs[name] !== v) { music.state.knobs[name] = v; play('knob', { name }); } }
  // A shake crushes everything for a moment. After a tilt it stays that way until the ball is gone.
  let burst = 0;
  function grit() {
    knob('dirt', 0.8);
    clearTimeout(burst);
    burst = setTimeout(() => { if (!g.tilt) knob('dirt', 0); }, BURST);
  }

  const dots = PT.createDots($('dots')), table = PT.createTable($('table'), { still });
  const say = text => { $('status').textContent = text; };
  const number = n => n.toLocaleString('en');
  const note = (kind, label = 0) => play('move', { parcel: kind | label << 3 });
  const HOPS = { crouch: () => sound.drum(SNARE, 0.4), hop: () => sound.drum(HAT, 0.8), over: () => sound.drum(RIM, 0.7), crash() { play('wrong'); sound.drum(KICK); say('Ouch. The table goes on.'); }, home() { play('packed'); say(`Delivered. ${number(POINTS.home)} points.`); } };
  let extra = false; // the next ball is an extra one
  const cheer = n => { sound.drum(OPEN, 0.8); sound.drum(CLAP, 0.6); play('pick', { parcel: 2 | n << 3 }); };
  const REACT = {
    start() { say(''); },
    lane() { dots.clear(); play('pick', { parcel: 0 }); say(`${extra ? 'Extra ball' : `Ball ${g.ball} of ${BALLS}`}. Hold Launch, and let go.`); if (extra) dots.say(['SHOOT AGAIN', 'EXTRA BALL'], 2500); extra = false; },
    launch(e) { sound.drum(KICK, 0.5 + e.hard / 2); sound.drum(OPEN, 0.5); if (!e.auto) say(''); },
    wall: e => sound.drum(KICK, 0.15 + e.hard * 0.7),
    flip: () => sound.drum(HAT, 0.45),
    flick: e => sound.drum(HAT, 0.1 + e.hard * 0.3),
    sling: () => sound.drum(RIM, 0.75),
    bumper: e => { sound.drum(SNARE, 0.6); note([1, 2, 0][e.n]); },
    target: e => { sound.drum(BELL, 0.7); play('pick', { parcel: 3 | e.n << 3 }); },
    bank() { sound.drum(CLAP); play('packed'); if (g.multi) return dots.say([number(POINTS.bank), 'ALL LABELS']); dots.say(['BALL SAVE', 'ALL LABELS']); say('All three labels. The owl brings your ball back for a while.'); },
    saved() { play('undo'); if (!g.multi) { dots.say(['BALL SAVED', 'KEEP PLAYING'], 1800); say('Lost too soon. The owl shoots the ball back in.'); } },
    ramp(e) { cheer(e.row); if (e.row < RUN) { dots.say([`RAMP ${e.row}`, `${RUN - e.row} MORE FOR THE RUN`]); say(`Ramp ${e.row}. ${RUN - e.row} more for the parcel run.`); } },
    push(e) { cheer(e.n - 1); dots.push(e.n, g.earned < 3 ? 'EXTRA BALL' : number(POINTS.home)); say(e.n < MULTI ? `The owl pushes the package. ${MULTI - e.n} more ramps for an extra ball.` : 'The package bursts open.'); },
    extra(e) { setTimeout(() => { sound.drum(CLAP); play('packed'); }, 1300); say(e.points ? `No more extra balls in this game. ${number(e.points)} points instead.` : 'An extra ball! You play it after this one.'); },
    again() { play('packed'); extra = true; },
    pocket(e) { sound.drum(BELL); note(2, e.n - 1); if (e.n < FEED) { dots.say([`POCKET ${e.n}`, `${FEED - e.n} MORE FOR MULTI`]); say(`Pocket ${e.n}. ${FEED - e.n} more for multiball.`); } },
    multi() { play('scale'); sound.drum(CLAP); dots.say(['MULTIBALL', 'THREE BALLS'], 2400); say('Multiball! Ramps push the package now, and the pocket gives a bonus.'); },
    bonus(e) { sound.drum(BELL); sound.drum(CLAP, 0.6); note(2, e.n - 1); if (e.n < MULTI) dots.say([number(POINTS.bonus), `${MULTI - e.n} MORE FOR A BALL`]); },
    added() { play('packed'); dots.say(['ONE MORE', 'BALL'], 1500); say('One more ball on the table.'); },
    out() { sound.drum(KICK, 0.9); sound.drum(RIM, 0.6); },
    click: e => sound.drum(RIM, 0.15 + e.hard * 0.4),
    gone() { sound.drum(SNARE, 0.4); },
    single() { play('push'); dots.say(['ONE BALL', 'THE RUN IS OPEN'], 1500); say('Multiball is over. The ramp counts for the parcel run again.'); },
    hopping() { dots.clear(); play('scale'); sound.drum(CLAP); say('The catch has the ball. Parcel run! Right jumps, and longer is higher. Hold left to crouch.'); },
    hop: e => HOPS[e.what]?.(),
    goon() { play('pick', { parcel: 0 }); sound.drum(OPEN, 0.6); say('The catch lets go. The ball comes back on the left.'); },
    shake(e) { if (e.warn) { dots.say(['CAREFUL', 'IT MAY TILT'], 900); say('Careful. One more shake and it tilts.'); } },
    tilt() { play('wrong'); knob('dirt', 1); knob('filter', 0.2); dots.clear(); say('Tilt. The flippers are off until this ball is gone.'); },
    drain() { play('push'); if (!g.tilt) dots.say(['BALL LOST'], 1500); knob('filter', 0.5); knob('dirt', 0); say(''); },
    nudge() { sound.drum(KICK, 0.5); },
    over() {
      play('arrived');
      if (g.score > best) { best = g.score; if (g.ticks <= LONGEST) ranks.addRun('pinball', { seed, log: pinball.log }); } // only the best one counts, so a lower one is not sent
      card();
    },
  };
  function react(e) {
    table.event(e);
    REACT[e.type]?.(e);
    if (e.type === 'lane' || e.type === 'launch') show();
  }
  function show() { const lane = g.phase === 'lane'; $('up').innerHTML = lane ? 'Launch <small>hold, let go</small>' : 'Shake ↑'; $('up').classList.toggle('launch', lane); }

  const ranks = PT.createRanks('pinball');
  $('openRanks').addEventListener('click', () => ranks.open());
  function listed() { // whether the best game of this visit is on the leaderboard
    const el = $('listed');
    if (!el) return;
    const { name, waits, trouble, busy } = ranks.status('pinball');
    el.textContent = !PT.BOARD ? '' : trouble || (name ? busy || waits ? 'Sending your best game to the leaderboard.' : `Your best game is on the leaderboard as ${name}.` : 'Put your best game on the leaderboard with a nickname.');
    $('submit').hidden = !PT.BOARD;
    $('submit').textContent = name ? 'Leaderboard' : 'Submit score';
  }
  ranks.watch(listed);
  function card() {
    const over = g.phase === 'over', el = $('card');
    el.hidden = false;
    el.innerHTML = `<div class="slip"><h2${over ? ' class="points"' : ''}>${over ? number(g.score) : 'Parcel pinball'}</h2>${over
      ? `<table><tr><th>Best on this visit</th><td>${number(best)}</td></tr><tr><th>Ramps</th><td>${g.ramps}</td></tr><tr><th>Parcels delivered</th><td>${g.hops}</td></tr></table><p id="listed"></p>`
      : `<p><b>Orange ramp:</b> three times starts the parcel run on the LED panel.</p><p><b>Pink pocket:</b> three balls start multiball.</p><p>Shake the table to save a ball. Too much, and it tilts.</p>`}
      <button id="play">${over ? 'Play again' : 'Play'}</button>${over ? '<button id="submit" class="second"></button>' : ''}<a class="install" href="playground.html">Back to the playground</a></div>`;
    $('play').addEventListener('click', start);
    $('submit')?.addEventListener('click', () => ranks.open('pinball', !ranks.status('pinball').name));
    listed();
    $('play').focus({ preventScroll: true });
  }
  function start() {
    seed = crypto.getRandomValues(new Uint32Array(1))[0] || 1;
    pinball = PT.createPinball(seed);
    g = pinball.state;
    pinball.on(react);
    PT.pinball = pinball; // for trying commands from the browser console
    $('card').hidden = true;
    scrollTo(0, 0);
    document.activeElement?.blur(); // the space bar is for the ball now
    clearTimeout(burst);
    knob('dirt', 0); knob('filter', 0.5);
    pinball.send('start');
  }

  // Everything that plays comes through here. What: left, right, up (which also launches), or shake with -1 or 1.
  const playing = () => $('card').hidden && !document.querySelector('dialog[open]');
  function control(what, down, way = 0) {
    if (!down) { if (what !== 'shake') pinball.send(what === 'up' ? 'plunger' : what, false); if (what === 'up' && g.phase === 'hop') pinball.send('right', false); return; }
    if (!playing()) return;
    if (what === 'left' || what === 'right') return pinball.send(what, true);
    if (g.phase === 'hop') { if (what === 'up') pinball.send('right', true); return; }
    if (what === 'up' && g.phase === 'lane') return pinball.send('plunger', true);
    grit();
    table.shake(way);
    pinball.send('shake', way);
  }

  // Each half of the table is a flipper, for as many fingers as there are.
  const fingers = new Map(), field = $('arena');
  field.addEventListener('pointerdown', e => {
    if (e.button || !playing() || e.target.closest('#card')) return;
    const b = $('table').getBoundingClientRect(), side = e.clientX < b.left + b.width / 2 ? 'left' : 'right';
    fingers.set(e.pointerId, side);
    control(side, true);
  });
  for (const x of ['pointerup', 'pointercancel']) addEventListener(x, e => {
    const side = fingers.get(e.pointerId);
    fingers.delete(e.pointerId);
    if (side && ![...fingers.values()].includes(side)) control(side, false);
  });
  field.addEventListener('contextmenu', e => e.preventDefault());
  for (const [id, what, way] of [['toLeft', 'shake', -1], ['up', 'up', 0], ['toRight', 'shake', 1]]) {
    const el = $(id);
    el.addEventListener('pointerdown', e => { if (e.button) return; el.setPointerCapture(e.pointerId); control(what, true, way); });
    for (const x of ['pointerup', 'pointercancel']) el.addEventListener(x, () => control(what, false, way));
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.repeat) control(what, true, way); }); // the space bar works everywhere
    el.addEventListener('keyup', e => { if (e.key === 'Enter') control(what, false, way); });
  }
  // By place, so that they also work on a French or Belgian keyboard.
  const KEYS = { ArrowLeft: ['left'], ArrowRight: ['right'], ArrowDown: ['up'], Space: ['up'], ArrowUp: ['up'], KeyW: ['up'], KeyA: ['shake', -1], KeyD: ['shake', 1] };
  addEventListener('keydown', e => {
    const k = KEYS[e.code];
    if (!k || e.altKey || e.ctrlKey || e.metaKey || !playing() || e.code === 'Space' && e.target.closest?.('a, input, .tools button')) return;
    e.preventDefault();
    if (!e.repeat) control(k[0], true, k[1]);
  });
  addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) control(k[0], false, k[1]); });
  const release = () => { fingers.clear(); for (const x of ['left', 'right', 'up']) control(x, false); };
  addEventListener('blur', release);

  $('again').addEventListener('click', () => { release(); start(); });
  const mute = off => { sound.mute(off); $('sound').textContent = off ? 'Sound off' : 'Sound on'; };
  $('sound').addEventListener('click', () => mute(!sound.muted));

  // A Simple Touch: P08 and P09 are the flippers, P11 launches, and all others shake the table towards their own side.
  const hit = new Array(12).fill(false), meet = PT.createMeet();
  const side = n => { const x = PT.board.middle[n][0]; return x < 40 ? -1 : x > 60 ? 1 : 0; };
  const midi = PT.createMidi({
    pad(n, down) {
      if (n === 1 || hit[n] === down) return; // P01 is hard to touch, so it stays out
      hit[n] = down;
      if (n === 11 && down && !$('card').hidden) return start();
      if (n === 8 || n === 9) control(n === 8 ? 'left' : 'right', down);
      else if (n === 11) control('up', down);
      else control('shake', down, side(n));
    },
    pot(i, v) {
      if (i < 5) knob(KNOBS[i], v);
      if (i === 6 && meet.takes(6, v, (music.state.tempo - T.min) / (T.max - T.min))) { music.state.tempo = Math.round(T.min + v * (T.max - T.min)); play('tempo'); }
      if (i === 7) sound.loops(v);
    },
    turnSwitch(i, at) { if (i) sound.place(at); },
    canSound(send, version) { sound.device(version > 4 ? send : null, true, true); oled.connect(send, version); }, // older firmware has no drums, so the computer plays
    connected() { meet.clear(); hit.fill(false); release(); sound.device(null); oled.connect(null); },
  }, text => { document.querySelector('.midi').textContent = text; });
  $('connect').addEventListener('click', () => midi.connect());

  // The table stands still behind a menu and in a hidden tab.
  let last = 0, due = 0, told = 0;
  const ram = new Uint8Array(512);
  function frame(now) {
    const dt = Math.min(50, now - (last || now));
    last = now;
    if (playing()) for (due += dt; due >= 1000 / HZ; due -= 1000 / HZ) pinball.tick();
    table.draw(g, dt);
    dots.draw(g, dt, best);
    if (now - told > 30) { told = now; oled.picture(dots.bits(ram)); } // the OLED takes 32 ms for a whole picture
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  mute(parcels.muted === true);
  show();
  card();
}
