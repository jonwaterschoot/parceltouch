/* The standalone page: the firmware plays by itself on a drawn Simple Touch, as a real one does without a game.
   With a real one connected, the page is its display instead: it follows the controls and shows the screen.
   What the pads do is in firmware/standalone.cpp. This file only passes on what you touch, and labels it. */
{
  const PT = globalThis.PT, B = PT.board, S = PT.studio, $ = id => document.getElementById(id);
  const make = (tag, props) => Object.assign(document.createElement(tag), props);
  const KEYS = [3, 4, 5, 6, 7, 8, 9], NEXT = 0, HOLD = 0, ORDER = 2, INPUT = 10, EXCITER = 11; // as in firmware/standalone.cpp
  const ROOM = 0, PLAY = 1, ARP = 2;
  const MODES = [
    ['Room', 'Seven instruments, a phrase each. The last one you tap is the one that Play and Arp use.'],
    ['Play', 'Seven notes of the scale on one instrument. The Audrey III and the Spotykach go on for as long as you hold a pad. Next takes another instrument, without a sound.'],
    ['Arp', 'Hold pads and they play in turn. Hold goes on after you let go, Order changes the direction.'],
  ];
  const POTS = ['Echo', 'Tone', 'Length', 'Drift', 'Grit', 'Scale', 'Volume', 'Tempo'].map(name => ({ name }));
  const kinds = PT.collection.kinds;
  const pots = [0.35, 0.5, 0.5, 0.25, 0, 0, 0.8, 0.5], switches = [1, ROOM], hit = new Array(12).fill(false);
  let following = false, own = null; // own: the screen of the firmware in the browser
  let firmware = null, instrument = 0, led = false, loud = 0, tick = 0;

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const mode = () => switches[1];
  const uses = n => n === INPUT || n === EXCITER || (mode() === ROOM ? KEYS.indexOf(n) >= 0 && KEYS.indexOf(n) < kinds.length : KEYS.includes(n) || n === (mode() === ARP ? HOLD : NEXT) || (mode() === ARP && n === ORDER));

  const panel = PT.createPanel($('controls'), $('board'), {
    pots: POTS, value: i => pots[i], said: i => `${Math.round(pots[i] * 100)}`, pot, pad,
    switches: ['Left switch: octave', 'Right switch: room, play or arp'],
    flip: i => flip(i, (switches[i] + 1) % 3), buzz: uses,
  });
  // In the room each pad shows its instrument.
  const pictures = kinds.map((k, i) => {
    const c = make('canvas', { width: k.w, height: k.h, className: 'on-pad' });
    S.portrait(c, i, { T: 0 });
    return c;
  });
  const buttons = (id, names, i) => names.map((textContent, at) => { const el = make('button', { textContent }); el.addEventListener('click', () => flip(i, at)); $(id).append(el); return el; });
  const picks = [buttons('octave', ['Low', 'Middle', 'High'], 0), buttons('mode', MODES.map(m => m[0]), 1)];

  function pad(n, on, force) {
    if (hit[n] === on) return;
    hit[n] = on;
    if (!following) firmware?.pad(n, on, force);
    // The firmware keeps the same choice, but only shows it on its screen. A real one also tells which it is.
    if (on && firmware && !following && mode() === ROOM && kinds[KEYS.indexOf(n)]) instrument = KEYS.indexOf(n);
    if (on && firmware && !following && mode() === PLAY && n === NEXT) instrument = (instrument + 1) % kinds.length;
    draw();
  }
  function pot(i, v) {
    pots[i] = Math.max(0, Math.min(1, v));
    if (!following) firmware?.pot(i, pots[i]);
    draw();
  }
  function flip(i, at) {
    switches[i] = at;
    if (!following) firmware?.flip(i, at);
    draw();
  }

  let queued = false;
  function draw() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      B.draw($('board'), { pads: hit.map((on, n) => !uses(n) ? 'off' : on ? 'hit' : 'idle'), pots, switches, on: led });
      panel.labels.forEach((el, n) => {
        const key = KEYS.indexOf(n);
        if (mode() === ROOM && key >= 0) el.replaceChildren(...(uses(n) ? [pictures[key]] : []));
        else el.textContent = !uses(n) ? '' : key >= 0 ? key + 1 : { [INPUT]: 'Input', [EXCITER]: 'Exciter', [HOLD]: mode() === PLAY ? 'Next' : 'Hold', [ORDER]: 'Order' }[n];
      });
      panel.show();
      picks.forEach((list, i) => list.forEach((el, at) => el.setAttribute('aria-pressed', switches[i] === at)));
      picks[0].forEach(el => { el.disabled = following || mode() === ROOM; });
      picks[1].forEach(el => { el.disabled = following; });
      $('what').textContent = MODES[mode()][1];
      $('name').textContent = kinds[instrument].name[0].toUpperCase() + kinds[instrument].name.slice(1);
      portrait();
    });
  }
  // The instrument stands on its feet and hops while it sounds.
  function portrait() {
    const lit = (following ? hit.some((on, n) => on && uses(n)) : loud > 0.02) && !still.matches;
    S.portrait($('portrait'), instrument, { eyes: true, walk: lit, lit, hop: lit && tick % 4 < 2, T: still.matches ? 0 : tick });
  }
  setInterval(() => { if (document.hidden || still.matches) return; tick++; portrait(); }, 110);

  function screen(ram) {
    const c = $('oled').getContext('2d');
    c.clearRect(0, 0, 1024, 256);
    c.fillStyle = '#dff1ff';
    for (let y = 0; y < 32; y++) for (let x = 0; x < 128; x++) if (ram[(y >> 3) * 128 + x] >> (y & 7) & 1) c.fillRect(x * 8, y * 8, 7, 7);
  }

  // Keys by place, so that they also work on a French or Belgian keyboard.
  const keyPad = e => { const d = /^(?:Digit|Numpad)([1-7])$/.exec(e.code); return d ? KEYS[d[1] - 1] : { h: mode() === ARP ? HOLD : -1, n: mode() === PLAY ? NEXT : -1, o: ORDER, i: INPUT, e: EXCITER }[e.key.toLowerCase()] ?? -1; };
  const down = new Map();
  addEventListener('keydown', e => {
    if (following || e.ctrlKey || e.metaKey || e.altKey || (/^Arrow/.test(e.key) && e.target.closest?.('[role=slider],[type=radio],select'))) return;
    const m = 'rpa'.indexOf(e.key.toLowerCase()), n = keyPad(e), up = { ArrowUp: 1, ArrowDown: -1 }[e.key];
    if (n < 0 && m < 0 && !up) return;
    e.preventDefault();
    if (e.repeat) return;
    if (n >= 0) { down.set(e.code, n); pad(n, true, e.shiftKey ? 1 : 0.35); } else if (m >= 0) flip(1, m); else if (mode() !== ROOM) flip(0, Math.max(0, Math.min(2, switches[0] + up)));
  });
  addEventListener('keyup', e => { if (down.has(e.code)) { pad(down.get(e.code), false, 0); down.delete(e.code); } });
  // Nothing may stay held: some notes go on for as long as their pad is down.
  const release = () => { if (following) return; down.clear(); hit.forEach((_, n) => pad(n, false, 0)); };
  for (const x of ['blur', 'pagehide']) addEventListener(x, release);
  document.addEventListener('visibilitychange', release);

  // Sound for the audio input of the firmware.
  const sources = ['Off', 'Microphone', 'File'].map((textContent, i) => {
    const el = make('button', { textContent, disabled: true });
    el.setAttribute('aria-pressed', !i);
    el.addEventListener('click', () => i === 2 ? $('file').click() : listen(i, i ? () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }) : () => null));
    $('source').append(el);
    return el;
  });
  $('file').addEventListener('change', e => { const file = e.target.files[0]; e.target.value = ''; if (file) listen(2, () => file.arrayBuffer()); });
  const loops = PT.createLoops($('source'), loop => loop ? listen(3, () => loops.bytes(loop), loop) : listen(0, () => null));
  const show = (on, text, loop) => { sources.forEach((el, i) => el.setAttribute('aria-pressed', i === on)); loops.show(loop); $('heard').textContent = text; };
  let chosen = 0;
  async function listen(at, get, loop) {
    const turn = ++chosen;
    if (loop) show(at, 'Loading the loop', loop);
    try {
      const from = await get();
      if (turn !== chosen) return from?.getTracks?.().forEach(t => t.stop()); // another choice, or a real Simple Touch, came first
      await firmware.input(from);
      if (turn !== chosen) return;
      show(at, at ? 'Hold Input or Exciter and move the left fader up. With a mouse, tap the pad first.' + (at === 1 ? ' Use headphones, or it feeds back.' : '') : '', loop);
    } catch (e) {
      console.warn(e);
      if (turn !== chosen) return;
      await firmware.input(null);
      show(0, at === 1 ? 'No microphone. Allow it for this page in the browser, then try again.' : loop ? 'The loop did not load. It needs an internet connection.' : 'This file does not play here. Try a WAV or MP3.');
    }
  }

  // The board fills the height that is left, in whole screen pixels, so its pixels stay square.
  function fit() {
    const small = innerWidth <= 720, inside = small && following;
    // On a phone that shows a real one, the instrument stands where the small OLED was, so that all fits in one view.
    if (inside) $('controls').append($('portrait')); else $('player').prepend($('portrait'));
    const display = following ? $('display').offsetHeight + (small ? 12 : 24) : 0, dots = devicePixelRatio || 1;
    const high = (innerHeight - document.querySelector('header').offsetHeight - display - (inside ? 16 : small ? 96 : 32)) / 160, wide = (innerWidth - (small ? 24 : 420)) / 100;
    const u = Math.max(inside ? 2.4 : 2.8, Math.floor(Math.min(high, wide, 6) * dots) / dots), zoom = Math.round(u * dots * 0.35) / dots;
    document.body.style.setProperty('--u', u + 'px');
    pictures.forEach((c, i) => { c.style.width = kinds[i].w * zoom + 'px'; });
  }
  addEventListener('resize', fit);
  fit();
  for (const [k, v] of Object.entries(PT.art.colours)) document.documentElement.style.setProperty('--' + k, v);
  PT.art.scene($('scene'), 0, 0);
  draw();

  // A real Simple Touch over USB. It keeps playing by itself: this page only listens, and asks for the screen.
  let asked = false, seen = false, late = 0, lock = null;
  const tell = text => { $('linked').textContent = text; };
  const real = {
    pad, pot, turnSwitch: flip, canSound() {},
    instrument(i) { if (kinds[i]) { instrument = i; draw(); } },
    oled(ram) { seen = true; screen(ram); },
    connected(on) {
      clearTimeout(late);
      if (on === following) return;
      release();
      if (on) { chosen++; firmware?.input(null); show(0, ''); }
      following = on;
      hit.fill(false);
      led = seen = false;
      document.body.classList.toggle('follow', on);
      $('controls').inert = on;
      $('display').hidden = !on;
      if (on) $('display').prepend($('oled')); else $('controls').append($('oled'));
      if (!on && document.fullscreenElement === $('display')) document.exitFullscreen();
      firmware?.rest(on);
      $('status').hidden = on;
      if (on) {
        screen(new Uint8Array(512));
        late = setTimeout(() => { if (!seen) tell('Connected, but no screen arrives. This needs the newest firmware: press Install firmware.'); }, 3000);
      } else { // the browser goes on where the real one stopped
        if (own) screen(own);
        pots.forEach((v, i) => firmware?.pot(i, v));
        switches.forEach((at, i) => firmware?.flip(i, at));
      }
      awake();
      where();
      fit();
      draw();
    },
  };
  // A display must not go dark. The browser lets go of the lock whenever the page is hidden.
  async function awake() {
    if (!following) { lock?.release(); lock = null; return; }
    try { lock = await navigator.wakeLock?.request('screen'); if (!following) awake(); } catch { /* battery saver: the phone may go dark */ }
  }
  document.addEventListener('visibilitychange', () => { if (following && !document.hidden) awake(); });
  const midi = PT.createMidi(real, text => { if (asked || following) tell(following ? 'This page follows your Simple Touch. The sound comes out of the Simple Touch. Tap the big screen to see only that.' : text); }, true);
  const places = ['Browser', 'My Simple Touch'].map((textContent, i) => {
    const el = make('button', { textContent });
    el.addEventListener('click', () => {
      asked = !!i;
      if (i) return midi.connect();
      midi.close();
      tell('');
    });
    $('place').append(el);
    return el;
  });
  const where = () => places.forEach((el, i) => el.setAttribute('aria-pressed', following === !!i));
  where();
  $('display').addEventListener('click', () => { if (document.fullscreenElement === $('display')) document.exitFullscreen(); else $('display').requestFullscreen?.().catch(() => {}); });

  const say = text => { $('status').textContent = text; };
  let shown = false;
  PT.startFirmware(pots, switches, {
    oled(ram) { own = ram; if (!following) screen(ram); if (!shown) { shown = true; say(''); } },
    led(on) { if (!following) { led = on; draw(); } },
    level(peak) { loud = peak; },
    error: text => say(`The firmware stopped: ${text}`),
  }).then(f => {
    firmware = f;
    sources.forEach(el => { el.disabled = false; });
    loops.load();
    pots.forEach((v, i) => f.pot(i, v)); // moved while it loaded
    switches.forEach((at, i) => f.flip(i, at));
    f.rest(following);
    if (!shown && !following) say('Tap a pad to switch it on');
  }, e => { console.warn(e); say('The firmware could not load. It needs an internet connection and a recent browser. Reload to try again.'); });
}
