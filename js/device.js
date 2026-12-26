/* The Simple Touch: what each pad, knob, fader and switch does. The one on screen and a real one call the same functions. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const $ = id => document.getElementById(id);
  const MODES = ['press', 'push', 'listen'], MODE_NAMES = ['Pads play', 'Pads push over', 'Pads listen'];
  // Pads by what they do. P01 is hard to touch, so it does nothing. P03 to P09 follow the racks from left to right.
  const SLOT_PADS = [3, 4, 5, 6, 7, 8, 9, 0], UNDO = 2, HINT = 10, NEXT = 11;

  PT.createDevice = function (game, sound, view, input, oled) {
    const g = game.state, R = PT.rules, B = PT.board, T = PT.TEMPO;
    const canvas = $('board'), hit = new Array(12).fill(false);
    const tempoAt = v => T.min + v * (T.max - T.min), tempoPot = () => (g.tempo - T.min) / (T.max - T.min);
    // One line per pot, S30 to S37. turn() gets a value from 0 to 1.
    const pots = [
      { name: 'Echo', turn: v => sound.echo(v) },
      ...['tree', 'drop', 'brain', 'pad'].map((name, i) => ({ name: name[0].toUpperCase() + name.slice(1), what: ' tone', turn: v => sound.tone('tdbp'[i], v) })),
      { name: 'Scale', // only the scales you own, so a turn never spends money
        turn(v) { const mine = PT.SCALES.map((_, i) => i).filter(i => g.owned[i]); game.send('scale', mine[Math.min(mine.length - 1, Math.floor(v * mine.length))]); },
        text: () => PT.SCALES[g.scale].name },
      { name: 'Tempo', turn: v => game.send('tempo', tempoAt(v)), text: () => `${g.tempo} beats per minute` },
      { name: 'Loops', what: ' level', turn: v => sound.loops(v) },
    ];
    const state = { pads: new Array(12).fill('off'), pots: [0.5, 0.5, 0.5, 0.5, 0.5, 0, tempoPot(), 0.5], switches: [0, 2], on: false, sounds: false };
    const said = i => pots[i].text ? pots[i].text() : Math.round(state.pots[i] * 100);

    let queued = false;
    function draw() {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (!canvas.offsetWidth) return; // hidden, or a small screen
        const s = g.state, last = R.stockOf(s), over = g.won || g.bankrupt || g.home, hints = view.hints();
        const look = n => g.unwrapped || g.home ? (n >= 0 && n < game.kept() ? 'done' : 'off') : n < 0 || n >= last || over ? 'off' : g.held === n ? 'held' : s.slots[n].sealed ? 'done' : hints.includes(n) ? 'hint' : 'idle';
        const use = { [UNDO]: !over && (g.acts.length > 0 || g.held >= 0), [HINT]: !over, [NEXT]: over || game.sendable() >= 0 };
        state.pads = hit.map((on, pad) => on ? 'hit' : pad in use ? use[pad] ? 'idle' : 'off' : look(SLOT_PADS.indexOf(pad)));
        B.draw(canvas, state);
        $('confirm').textContent = !over && game.sendable() >= 0 ? 'Send' : 'Next';
        $('modes').textContent = `${MODE_NAMES[state.switches[0]]}. ${soundFrom()}.`;
        knobs.forEach((el, i) => { el.setAttribute('aria-valuenow', Math.round(state.pots[i] * 100)); el.setAttribute('aria-valuetext', said(i)); });
      });
    }
    function tell(text) { $('dial').textContent = text; }
    // Until a Simple Touch says that it has the sound engine, all sound stays on the computer.
    function soundFrom() {
      const at = state.switches[1];
      if (at === 2 || !state.on) return at === 2 ? 'Sound from the computer' : 'Sound from the computer until a Simple Touch is connected';
      if (!state.sounds) return 'Sound from the computer: update the firmware for sound from the Simple Touch';
      return at === 1 ? 'Taps from the Simple Touch, loops from the computer' : 'Sound from the Simple Touch';
    }

    const device = {
      pad(n, on) {
        if (hit[n] === on) return;
        hit[n] = on;
        draw();
        if (on && $('intro').open) return $('intro').close(); // any pad starts the game
        if (!on || $('menu').open) return;
        if (view.skip()) return;
        const over = g.won || g.bankrupt || g.home;
        if (n === UNDO) return game.send('undo');
        if (n === HINT) return game.send('hint');
        if (n === NEXT) return game.send(over ? 'next' : 'send'); // send does nothing without a mixed load
        const i = SLOT_PADS.indexOf(n);
        if (i >= 0 && (g.unwrapped || g.home || (i < R.stockOf(g.state) && !over))) input.slot(i);
      },
      pot(i, v) {
        state.pots[i] = Math.max(0, Math.min(1, v));
        pots[i].turn(state.pots[i]);
        tell(`${pots[i].name}${pots[i].what || ''}: ${said(i)}`);
        draw();
      },
      turnSwitch(i, at) {
        state.switches[i] = at;
        if (i === 0) input.base(MODES[at]); else sound.place(at);
        tell(i === 0 ? MODE_NAMES[at] : soundFrom());
        draw();
      },
      // The connected one has the sound engine. send gives it MIDI bytes.
      canSound(send) {
        if (state.sounds) return;
        state.sounds = true;
        sound.device(send);
        oled.connect(send); // a board without an OLED ignores it
        draw();
      },
      connected(on) {
        state.sounds = false;
        sound.device(null);
        oled.connect(null);
        const lost = state.on && !on;
        state.on = on;
        if (!on) hit.fill(false);
        // Small screens hide the drawn switch, so an unplugged device must not leave push or listen on.
        if (lost && state.switches[0]) device.turnSwitch(0, 0);
        draw();
      },
    };

    // On screen: knobs and faders are sliders for keyboard and screen readers too.
    const at = (el, x, y, w, h) => { el.style.cssText = `left:${x / B.W * 100}%;top:${y / B.H * 100}%;width:${w / B.W * 100}%;height:${h / B.H * 100}%`; $('controls').append(el); return el; };
    const make = (tag, props) => Object.assign(document.createElement(tag), props);
    const knobs = pots.map((p, i) => {
      const [x, y] = i < 6 ? B.knobs[i] : B.faders[i - 6], end = i < 6 ? 0 : B.faders[i - 6][2];
      const el = i < 6 ? at(make('div', { className: 'knob', innerHTML: `<span>${p.name}</span>` }), x - 9, y - 7, 18, 14)
        : at(make('div', { className: 'knob', innerHTML: `<span>${p.name}</span>` }), x - 6, y - 4, 12, end - y + 8);
      for (const [k, v] of Object.entries({ role: 'slider', tabindex: 0, 'aria-label': p.name + (p.what || ''), 'aria-valuemin': 0, 'aria-valuemax': 100 })) el.setAttribute(k, v);
      if (i > 5) el.setAttribute('aria-orientation', 'vertical');
      let from = null;
      el.addEventListener('pointerdown', e => { from = { y: e.clientY, v: state.pots[i] }; el.setPointerCapture(e.pointerId); });
      el.addEventListener('pointermove', e => { if (from) device.pot(i, from.v + (from.y - e.clientY) / 120); });
      for (const x of ['pointerup', 'pointercancel']) el.addEventListener(x, () => { from = null; });
      el.addEventListener('keydown', e => {
        const step = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05, PageUp: 0.2, PageDown: -0.2, Home: -1, End: 1 }[e.key];
        if (step) { e.preventDefault(); device.pot(i, state.pots[i] + step); }
      });
      return el;
    });
    B.switches.forEach(({ at: [x, y] }, i) => {
      const el = at(make('button', { className: 'flip' }), x - 7, y - 7, 14, 14);
      el.setAttribute('aria-label', i ? 'Right switch: where the sound comes from' : 'Left switch: what the pads do');
      el.addEventListener('click', () => device.turnSwitch(i, (state.switches[i] + 1) % 3));
    });
    B.middle.forEach(([x, y], n) => {
      const el = at(make('b', { textContent: { [UNDO]: 'Undo', [HINT]: 'Hint', [NEXT]: 'Next' }[n] || SLOT_PADS.indexOf(n) + 1 || '', id: n === NEXT ? 'confirm' : '' }), x - 10, y - 4, 20, 8);
      el.setAttribute('aria-hidden', true);
    });
    const pressed = new Map();
    canvas.addEventListener('pointerdown', e => {
      const b = canvas.getBoundingClientRect(), n = B.padAt((e.clientX - b.left) / b.width * B.W, (e.clientY - b.top) / b.height * B.H);
      if (n < 0) return;
      pressed.set(e.pointerId, n);
      device.pad(n, true);
    });
    for (const x of ['pointerup', 'pointercancel']) addEventListener(x, e => {
      if (!pressed.has(e.pointerId)) return;
      device.pad(pressed.get(e.pointerId), false);
      pressed.delete(e.pointerId);
    });
    game.on(e => { if (e.type === 'tempo') state.pots[6] = tempoPot(); draw(); });
    new ResizeObserver(draw).observe(canvas);
    draw();
    return device;
  };
})(globalThis);
