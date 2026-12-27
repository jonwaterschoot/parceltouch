/* The Simple Touch: what each pad, knob, fader and switch does. The one on screen and a real one call the same functions. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const $ = id => document.getElementById(id);
  const MODES = ['press', 'push', 'listen'], MODE_NAMES = ['Pads play', 'Pads push over', 'Pads listen'];
  // Pads by what they do. P01 is hard to touch, so it does nothing. P03 to P09 follow the racks from left to right.
  const SLOT_PADS = [3, 4, 5, 6, 7, 8, 9, 0], UNDO = 2, HINT = 10, NEXT = 11;
  const SWAP = 0, BAND = 2, LENGTH = 90; // in the studio. A Simple Touch sends no velocity to a game, so all its notes are fairly long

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
    const state = { pads: new Array(12).fill('off'), pots: [0.5, 0.5, 0.5, 0.5, 0.5, 0, tempoPot(), 0.5], switches: [0, 2], on: false, sounds: false, keys: false };
    const said = i => pots[i].text ? pots[i].text() : Math.round(state.pots[i] * 100);

    let queued = false;
    function draw() {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (!canvas.offsetWidth) return; // hidden, or a small screen
        const s = g.state, last = R.stockOf(s), over = g.won || g.bankrupt || g.home, hints = view.hints();
        const room = g.mine >= 0;
        const look = n => n < 0 || n >= last || over ? 'off' : g.held === n ? 'held' : s.slots[n].sealed ? 'done' : hints.includes(n) ? 'hint' : 'idle';
        const use = room ? { [SWAP]: true, [BAND]: true, [HINT]: false, [NEXT]: true } : { [UNDO]: !over && (g.acts.length > 0 || g.held >= 0), [HINT]: !over, [NEXT]: over || game.sendable() >= 0 };
        state.pads = hit.map((on, pad) => on ? 'hit' : pad in use ? use[pad] ? 'idle' : 'off' : room ? SLOT_PADS.includes(pad) ? 'idle' : 'off' : look(SLOT_PADS.indexOf(pad)));
        B.draw(canvas, state);
        panel.labels[NEXT].textContent = !over && game.sendable() >= 0 ? 'Send' : 'Next';
        panel.labels[SWAP].textContent = room ? 'Swap' : 8;
        panel.labels[BAND].textContent = room ? 'Band' : 'Undo';
        $('modes').textContent = `${room ? 'Pads are notes' : MODE_NAMES[state.switches[0]]}. ${soundFrom()}.`;
        panel.show();
      });
    }
    function tell(text) { $('dial').textContent = text; }
    // Until a Simple Touch says that it has the sound engine, all sound stays on the computer.
    function soundFrom() {
      const at = state.switches[1];
      if (at === 2 || !state.on) return at === 2 ? 'Sound from the computer' : 'Sound from the computer until a Simple Touch is connected';
      if (!state.sounds) return 'Sound from the computer: update the firmware for sound from the Simple Touch';
      if (g.mine >= 0 && !state.keys) return 'Sound from the computer: the studio needs newer firmware on the Simple Touch';
      return at === 1 ? 'Taps from the Simple Touch, loops from the computer' : 'Sound from the Simple Touch';
    }

    const device = {
      pad(n, on) {
        if (hit[n] === on) return;
        hit[n] = on;
        draw();
        const note = SLOT_PADS.indexOf(n);
        if (!on && note >= 0 && note < 7) game.send('keyUp', note);
        if (on && $('intro').open) return $('intro').close(); // any pad starts the game
        if (!on || $('menu').open) return;
        if (view.skip()) return;
        const over = g.won || g.bankrupt || g.home;
        if (g.mine >= 0 && n !== NEXT) {
          if (n === SWAP) game.send('swap', 1); else if (n === BAND) game.send('band'); else if (note >= 0) game.send('keyDown', note, LENGTH);
          return;
        }
        if (n === UNDO) return game.send('undo');
        if (n === HINT) return game.send('hint');
        if (n === NEXT) return game.send(over ? 'next' : 'send'); // send does nothing without a mixed load
        const i = SLOT_PADS.indexOf(n);
        if (i >= 0 && i < R.stockOf(g.state) && !over) input.slot(i);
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
        const octave = i === 0 && g.mine >= 0;
        if (octave) game.send('octave', at);
        tell(octave ? `Octave: ${['low', 'middle', 'high'][at]}` : i === 0 ? MODE_NAMES[at] : soundFrom());
        draw();
      },
      // The connected one has the sound engine. send gives it MIDI bytes.
      // keys: its firmware also plays the instruments of the studio note by note.
      canSound(send, keys) {
        if (state.sounds) return;
        state.sounds = true;
        state.keys = keys;
        sound.device(send, keys);
        oled.connect(send); // a board without an OLED ignores it
        draw();
      },
      connected(on) {
        state.sounds = state.keys = false;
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

    const panel = PT.createPanel($('controls'), canvas, {
      pots, value: i => state.pots[i], said, pot: device.pot, pad: device.pad,
      switches: ['Left switch: what the pads do, or the octave in the studio', 'Right switch: where the sound comes from'],
      flip: i => device.turnSwitch(i, (state.switches[i] + 1) % 3),
    });
    panel.labels.forEach((el, n) => { el.textContent = { [UNDO]: 'Undo', [HINT]: 'Hint', [NEXT]: 'Next' }[n] || SLOT_PADS.indexOf(n) + 1 || ''; });
    game.on(e => { if (e.type === 'keyDown' || e.type === 'keyUp') return; if (e.type === 'tempo') state.pots[6] = tempoPot(); draw(); });
    new ResizeObserver(draw).observe(canvas);
    draw();
    return device;
  };
})(globalThis);
