/* The page of the pinball table: runs js/pinball.js in time, and wires pointer, keyboard, sound and Simple Touch.
   js/cabinet.js draws the table and js/dots.js the LED panel. It is a level of the playground, so it pays nothing and keeps only the choice of sounds. Only a high score goes to the leaderboard, js/ranks.js. */
{
  const PT = globalThis.PT, { HZ, BALLS, BREAKS, RUN, FEED, MULTI, POINTS, LONGEST } = PT.PINBALL;
  const $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const [k, v] of Object.entries(PT.art.colours)) document.documentElement.style.setProperty('--' + k, v);
  let parcels = {};
  try { parcels = JSON.parse(localStorage.getItem('parceltouch')) || {}; } catch {} // the scale and the sound come from the game
  const T = PT.TEMPO, LOOPS = [0, 1, 3, 2], [KICK, SNARE, RIM, CLAP, HAT, OPEN, BELL] = [0, 1, 2, 3, 4, 5, 6];
  const BURST = 240; // milliseconds of grit after a shake
  let pinball = PT.createPinball(1), g = pinball.state, seed = 1, best = 0;
  let multis = 0, top = null; // multiballs in this game, and the numbers of the best game of this visit
  let rival = null, beaten = false; // the score from a link, see js/beat.js

  // What the sound and the OLED need to know, in the shape of the parcel game, as in js/hunt.js.
  const ears = [], rack = () => ({ type: 'rack', only: -1, items: [], boxes: [] });
  const music = {
    state: { tempo: 96, mine: -1, band: false, won: false, level: 0, held: -1, friend: true, hunt: 'pinball', home: false, knobs: { ...PT.KNOBS, echo: 0.3, drift: 0, volume: 1, filter: 0.5, dirt: 0 },
      octave: 1, arp: { set: [], length: [], order: 0 }, state: { done: [], slots: [rack()], route: [], at: 0, money: 0, delay: 0 } },
    scale: () => Math.max(0, PT.SCALES.findIndex(s => s.id === parcels.game?.scale)), others: () => [],
    on: fn => ears.push(fn),
  };
  const QUIET = ['pick', 'move', 'scale', 'arrived']; // the notes, which minimal leaves out
  let level = 'music'; // or 'minimal': the table and its drums, without loops and notes. Or 'off'
  // One loop plays along, one more for every ramp, and all of them in multiball.
  function play(type, data) {
    const on = level === 'music' && !['ready', 'over'].includes(g.phase) && !g.tilt;
    if (level !== 'music' && QUIET.includes(type)) type = 'quiet'; // the loops and the OLED still follow
    music.state.state.done = on ? LOOPS.slice(0, g.phase === 'hop' || g.multi || g.lock === 2 ? 4 : g.lock ? 3 : 1 + g.row).map(kind => ({ kind })) : [];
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
  const HOPS = { crouch: () => sound.drum(SNARE, 0.4), hop: () => sound.drum(HAT, 0.8), over: () => sound.drum(RIM, 0.7), steer: () => sound.drum(HAT, 0.8), crash() { play('wrong'); sound.drum(KICK); say('Ouch. The table goes on.'); }, home() { play('packed'); say(`Delivered. ${number(POINTS.home)} points.`); } };
  let extra = false; // the next ball is an extra one
  const cheer = n => { sound.drum(OPEN, 0.8); sound.drum(CLAP, 0.6); play('pick', { parcel: 2 | n << 3 }); };
  const REACT = {
    start() { multis = 0; beaten = false; say(''); },
    lane(e) { if (e.lock) return; dots.clear(); play('pick', { parcel: 0 }); say(`${extra ? 'Extra ball' : `Ball ${g.ball} of ${BALLS}`}. Hold Launch, and let go.${rival && !beaten ? ` To beat: ${number(rival.score)}.` : ''}`); if (extra) dots.say(['SHOOT AGAIN', 'EXTRA BALL'], 2500); extra = false; },
    launch(e) { sound.drum(KICK, 0.5 + e.hard / 2); sound.drum(OPEN, 0.5); if (!e.auto) say(''); },
    break(e) { sound.drum(KICK); sound.drum(OPEN, 0.6); note(1, 0); if (!e.n) { dots.say(['ANOTHER ONE?', 'CHORES FIRST'], 1200); return; } if (e.n < BREAKS) { dots.say(['TOILET BREAK', e.n === 1 ? 'TAKE YOUR TIME' : 'THEY ARE COUNTING'], 1400); say(`Toilet break ${e.n}. ${e.n === 1 ? 'Nobody minds.' : 'One more, and management hears about it.'}`); } },
    lift(e) { note(0, 1); say(`Heavy parcel! Keep holding, and tap ${e.side ? 'left' : 'right'} as fast as you can.`); },
    tap: e => { sound.drum(RIM, 0.35); note(0, e.n % 4); },
    lifted(e) { sound.drum(CLAP); if (e.n < 3) { sound.drum(BELL); return say(`${number(e.points)} points. It gets heavier. Keep tapping.`); } play('packed'); dots.say(['LIFTED', number(e.points)], 1800); say('Heavy parcel lifted. Mind your back.'); },
    weak() { play('push'); dots.say(['TOO HEAVY', 'BEND YOUR KNEES'], 1300); say('The parcel was too heavy. Tap faster next time.'); },
    pipe() { sound.drum(OPEN, 0.7); sound.drum(RIM, 0.6); },
    chores() { play('wrong'); sound.drum(CLAP); dots.say(['BREAK 3', 'MANAGEMENT IS HERE'], 2400); say('Management is not pleased. Keep your job: both ramps and the stock, before you lose the ball.'); },
    chore(e) { cheer(e.n); dots.say([['VAN LOADED', 'WORKED LATE', 'STOCK COUNTED'][e.n], `${e.left} MORE CHORE${e.left > 1 ? 'S' : ''}`]); },
    job(e) { play('arrived'); sound.drum(CLAP); dots.say(['JOB SAVED', number(e.points)], 2400); say('All chores done. You keep your job, and the overtime pays double.'); },
    late(e) { cheer(2); dots.say(['OVERTIME', `POT ${number(e.pot)}`]); say(`Working late. ${number(e.pot)} points of overtime, paid at the end of this ball.`); },
    paid(e) { play('packed'); dots.say([number(e.pot), 'OVERTIME PAID'], 2400); say(`Overtime paid: ${number(e.pot)} points.`); },
    doctor(e) { play('wrong'); dots.say(['DOCTOR', 'NO OVERTIME PAY'], 2400); say(`The chores were not done. Management sends you to the doctor, and ${number(e.pot)} points of overtime are gone.`); },
    landed(e) { if (!e.hit) return sound.drum(RIM, 0.4); sound.drum(BELL); sound.drum(CLAP, 0.7); play('packed'); dots.say([number(POINTS.aim), 'PERFECT LAUNCH'], 1300); },
    pad(e) { sound.drum(BELL, 0.8); note(2, e.n); if (e.left) say(`Gold. ${e.left} more at the right wall for the magnet.`); },
    magnet() { play('scale'); sound.drum(CLAP); dots.say(['MAGNET', 'AND A PIPE TO THE WC']); say('The magnet is on, and the stock has a pipe to the WC. Roll a ball over the middle.'); },
    held() { play('packed'); sound.drum(KICK); dots.say(['HELD', 'LAUNCH THE SECOND'], 2000); say('The magnet has the ball. Launch the second one, then hit the four heads and the three labels.'); },
    head(e) { sound.drum(CLAP, 0.7); if (e.left) say(`${e.left} more to free the ball.`); },
    free() { play('scale'); sound.drum(OPEN); dots.say(['FREE', 'RAMP AND STOCK'], 2000); say('Both balls are loose. One on the ramp and one in the stock is the jackpot.'); },
    later() { sound.drum(BELL, 0.5); dots.say([`${g.free.filter(x => !x).length} MORE`, 'HEADS AND LABELS'], 1000); },
    caught(e) { sound.drum(BELL); sound.drum(KICK, 0.8); play('pick', { parcel: 1 }); dots.say(['ONE SAFE', e.where === 'ramp' ? 'NOW THE STOCK' : 'NOW THE RAMP']); say(e.where === 'ramp' ? 'The ramp holds this ball. Send the other one into the stock for the jackpot.' : 'The stock holds this ball. Send the other one up the ramp for the jackpot.'); },
    full() { sound.drum(RIM); sound.drum(KICK, 0.6); dots.say(['RAMP IS TAKEN', 'NOW THE STOCK'], 1300); },
    jackpot() { play('arrived'); sound.drum(CLAP); sound.drum(OPEN); dots.say(['JACKPOT', number(POINTS.jackpot)], 2400); say(`Jackpot! ${number(POINTS.jackpot)} points. Again, while both balls are on the table.`); },
    wall: e => sound.drum(KICK, 0.15 + e.hard * 0.7),
    flip: () => sound.drum(HAT, 0.45),
    flick: e => sound.drum(HAT, 0.1 + e.hard * 0.3),
    sling: () => sound.drum(RIM, 0.75),
    bumper: e => { sound.drum(SNARE, 0.6); note([1, 2, 0, 3][e.n]); },
    post: () => sound.drum(RIM, 0.6),
    target: e => { sound.drum(BELL, 0.7); play('pick', { parcel: 3 | e.n << 3 }); },
    bank(e) { sound.drum(CLAP); play('packed'); if (!e.safe) return dots.say([number(POINTS.bank), 'ALL LABELS']); dots.say(['BALL SAVE', 'ALL LABELS']); say('All three labels. The owl brings your ball back for a while.'); },
    saved() { play('undo'); if (!g.multi) { dots.say(['BALL SAVED', 'KEEP PLAYING'], 1800); say('Lost too soon. The owl shoots the ball back in.'); } },
    ramp(e) { cheer(e.row); if (e.row < RUN) { dots.say([`RAMP ${e.row}`, `${RUN - e.row} MORE FOR THE RUN`]); say(`Ramp ${e.row}. ${RUN - e.row} more for the parcel run.`); } },
    push(e) { cheer(e.n - 1); dots.push(e.n, g.earned < 3 ? 'EXTRA BALL' : number(POINTS.home)); say(e.n < MULTI ? `The owl pushes the package. ${MULTI - e.n} more ramps for an extra ball.` : 'The package bursts open.'); },
    extra(e) { setTimeout(() => { sound.drum(CLAP); play('packed'); }, 1300); say(e.points ? `No more extra balls in this game. ${number(e.points)} points instead.` : 'An extra ball! You play it after this one.'); },
    again() { play('packed'); extra = true; },
    pocket(e) { sound.drum(BELL); note(2, e.n - 1); if (e.n < FEED) { dots.say([`STOCK ${e.n}`, `${FEED - e.n} MORE FOR MULTI`]); say(`Stock ${e.n}. ${FEED - e.n} more for multiball.`); } },
    multi() { multis++; play('scale'); sound.drum(CLAP); dots.say(['MULTIBALL', 'THREE BALLS'], 2400); say('Multiball! Ramps push the package now, and the stock gives a bonus.'); },
    bonus(e) { sound.drum(BELL); sound.drum(CLAP, 0.6); note(2, e.n - 1); if (e.n < MULTI) dots.say([number(POINTS.bonus), `${MULTI - e.n} MORE FOR A BALL`]); },
    added() { play('packed'); dots.say(['ONE MORE', 'BALL'], 1500); say('One more ball on the table.'); },
    out() { sound.drum(KICK, 0.9); sound.drum(RIM, 0.6); },
    click: e => sound.drum(RIM, 0.15 + e.hard * 0.4),
    gone() { sound.drum(SNARE, 0.4); },
    single(e) { if (e.lock) { play('push'); dots.say([e.held ? 'LET GO' : 'ONE BALL', 'KEEP PLAYING']); return say(e.held ? 'The second ball is gone, so the magnet lets go of the first.' : 'One ball left. Three gold pads switch the magnet on again.'); }
      play('push'); dots.say(['ONE BALL', 'THE RUN IS OPEN'], 1500); say('Multiball is over. The ramp counts for the parcel run again.'); },
    hopping(e) { dots.clear(); play('scale'); sound.drum(CLAP); say(e.van ? 'The catch has the ball. Delivery round! Left steers the van up, right steers it down. It stays in its lane.' : 'The catch has the ball. Parcel run! Right jumps, and longer is higher. Hold left to crouch.'); },
    hop: e => HOPS[e.what]?.(),
    goon() { play('pick', { parcel: 0 }); sound.drum(OPEN, 0.6); say('The catch lets go. The ball comes back on the left.'); },
    shake(e) { if (e.warn) { dots.say(['CAREFUL', 'IT MAY TILT'], 900); say('Careful. One more shake and it tilts.'); } },
    tilt() { play('wrong'); knob('dirt', 1); knob('filter', 0.2); dots.clear(); say('Tilt. The flippers are off until this ball is gone.'); },
    drain() { play('push'); if (!g.tilt) dots.say(['BALL LOST'], 1500); knob('filter', 0.5); knob('dirt', 0); say(''); },
    nudge() { sound.drum(KICK, 0.5); },
    over() {
      play('arrived');
      if (g.score > best) { best = g.score; top = { score: g.score, ramps: g.ramps, hops: g.hops, multi: multis, extra: g.earned - g.extra }; if (g.ticks <= LONGEST) ranks.addRun('pinball', { seed, log: pinball.log }); } // only the best one counts, so a lower one is not sent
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
    const over = g.phase === 'over', el = $('card'), dare = rival && !over;
    el.hidden = false;
    el.innerHTML = `<div class="slip"><h2${over ? ' class="points"' : ''}>${over ? number(g.score) : dare ? `${rival.name || 'Somebody'} dares you` : 'Parcel pinball'}</h2>${over
      ? `<table><tr><th>Best on this visit</th><td>${number(best)}</td></tr><tr><th>Ramps</th><td>${g.ramps}</td></tr><tr><th>Parcels delivered</th><td>${g.hops}</td></tr></table>${rival ? '<p id="versus"></p>' : ''}<p id="listed"></p>`
      : dare ? '<canvas id="dare" role="img"></canvas>' : `<p><b>Orange ramp:</b> three for the parcel run.</p><p><b>Stock:</b> three for multiball.</p><p><b>Right wall:</b> three gold for the magnet.</p><p><b>WC:</b> take breaks, but not three.</p><p>Shake to save a ball. Too much, and it tilts.</p>`}
      <button id="play">${over ? 'Play again' : 'Play'}</button>${over ? '<button id="submit" class="second"></button>' : ''}${over && top ? '<button id="beat" class="second">Beat my score</button>' : ''}<a class="install" href="playground.html">Back to the playground</a></div>`;
    $('play').addEventListener('click', start);
    $('submit')?.addEventListener('click', () => ranks.open('pinball', !ranks.status('pinball').name));
    $('beat')?.addEventListener('click', share);
    if (dare) picture($('dare'), rival);
    if (over && rival) {
      const more = best - rival.score, who = rival.name || 'the score in your link';
      $('versus').textContent = more > 0 ? `You beat ${who} by ${number(more)}.` : more ? `Still ${number(-more)} short of ${who}.` : `Exactly as much as ${who}.`;
    }
    listed();
    $('play').focus({ preventScroll: true });
  }
  function picture(canvas, run) {
    canvas.setAttribute('aria-label', `Score to beat: ${number(run.score)}. ${PT.BEAT.names.map(([k, name]) => `${name}: ${run[k]}`).join(', ')}.`);
    return PT.BEAT.draw(canvas, run);
  }
  // The best game of this visit as a link and a picture. Nothing is sent: the link holds the numbers and the nickname.
  async function share() {
    const run = { ...top, name: ranks.status('pinball').name }, link = `${location.href.split('#')[0]}#beat=${PT.BEAT.pack(run)}`, el = $('card');
    el.innerHTML = `<div class="slip"><h2>Beat my score</h2><canvas id="dare" role="img"></canvas><input id="link" readonly aria-label="Link with your score">
      <button id="copy">Copy link</button><button id="save" class="second">Save picture</button><button id="back" class="second">Back</button></div>`;
    $('link').value = link;
    $('back').addEventListener('click', card);
    $('copy').addEventListener('click', async e => {
      try { await navigator.clipboard.writeText(link); e.target.textContent = 'Copied'; } catch { $('link').select(); say('Copy the marked link with your keyboard or a long press.'); }
    });
    $('copy').focus({ preventScroll: true });
    const canvas = $('dare');
    await picture(canvas, run);
    const blob = await new Promise(r => canvas.toBlob(r, 'image/png')), file = new File([blob], 'parceltouch-pinball.png', { type: 'image/png' });
    // Some apps drop the address next to a picture, so it is in the text.
    const post = { files: [file], text: `Beat my score at Parcel pinball: ${number(run.score)}. ${link}` }, phone = matchMedia('(pointer: coarse)').matches && navigator.canShare?.(post);
    if (!canvas.isConnected) return;
    if (phone) $('save').textContent = 'Share with picture';
    $('save').addEventListener('click', () => {
      if (phone) return navigator.share(post).catch(() => {});
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      say('Saved the picture as parceltouch-pinball.png.');
    });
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
    if (!down) { if (what !== 'shake') pinball.send(what === 'up' ? 'plunger' : what, false); if (what === 'up' && g.phase === 'hop') pinball.send(g.hop.state.van ? 'left' : 'right', false); return; }
    if (!playing()) return;
    if (what === 'left' || what === 'right') return pinball.send(what, true);
    if (g.phase === 'hop') { if (what === 'up') pinball.send(g.hop.state.van ? 'left' : 'right', true); return; }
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
    if ([...fingers.values()].includes(side)) control(side, false); // a second finger on the same half is a new tap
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
  const pressed = new Map();
  addEventListener('keydown', e => {
    const k = KEYS[e.code];
    if (!k || e.altKey || e.ctrlKey || e.metaKey || !playing() || e.code === 'Space' && e.target.closest?.('a, input, .tools button, .pick button')) return;
    e.preventDefault();
    if (e.repeat) return;
    const what = e.code === 'ArrowDown' && g.phase === 'hop' && g.hop.state.van ? ['right'] : k; // the van also goes down with the arrow down
    pressed.set(e.code, what);
    control(what[0], true, what[1]);
  });
  addEventListener('keyup', e => { const k = pressed.get(e.code); pressed.delete(e.code); if (k) control(k[0], false, k[1]); });
  const release = () => { fingers.clear(); for (const x of ['left', 'right', 'up']) control(x, false); };
  addEventListener('blur', release);

  $('again').addEventListener('click', () => { release(); start(); });
  const LEVELS = { music: 'Music', minimal: 'Minimal', off: 'Off' }, MINE = 'parceltouch-pinball';
  function setLevel(to) {
    level = to;
    sound.mute(to === 'off');
    play('quiet');
    for (const b of $('sounds').children) b.setAttribute('aria-pressed', b.value === to);
  }
  $('sounds').innerHTML = Object.entries(LEVELS).map(([value, name]) => `<button value="${value}">${name}</button>`).join('');
  $('sounds').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    setLevel(b.value);
    try { localStorage.setItem(MINE, JSON.stringify({ sound: b.value })); } catch {}
    if (e.detail) b.blur(); // a click with a mouse or finger: the space bar stays with the ball
  });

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
    if (rival && !beaten && playing() && g.phase !== 'hop' && g.score > rival.score) { // after the run, so that the panel is free
      beaten = true;
      play('packed'); sound.drum(CLAP);
      dots.say(['SCORE BEATEN', number(rival.score)], 2500);
      say(`You beat ${rival.name || 'the score in your link'}. Keep going.`);
    }
    table.draw(g, dt);
    dots.draw(g, dt, best);
    if (now - told > 30) { told = now; oled.picture(dots.bits(ram)); } // the OLED takes 32 ms for a whole picture
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  function read() { rival = PT.BEAT.unpack(location.hash.replace(/^#beat=/, '')); if (!$('card').hidden) card(); }
  addEventListener('hashchange', read);
  let chosen = '';
  try { chosen = JSON.parse(localStorage.getItem(MINE))?.sound; } catch {}
  setLevel(Object.hasOwn(LEVELS, chosen) ? chosen : parcels.muted === true ? 'off' : 'music');
  show();
  card();
  read();
}
