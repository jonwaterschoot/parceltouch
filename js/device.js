/* The Simple Touch: what each pad, knob, fader and switch does. The one on screen and a real one call the same functions. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const $ = id => document.getElementById(id);
  const MODES = ['press', 'push', 'listen'], MODE_NAMES = ['Pads play', 'Pads push over', 'Pads listen'];
  // Pads by what they do. P01 is hard to touch, so it does nothing. P03 to P09 follow the racks from left to right.
  const SLOT_PADS = [3, 4, 5, 6, 7, 8, 9, 0], UNDO = 2, HINT = 10, NEXT = 11;
  const SWAP = 0, BAND = 2, LENGTH = 90; // in the studio. A Simple Touch sends no velocity to a game, so all its notes are fairly long
  const THROW = [8, 9]; // while ducks fly
  const INPUT = 10, EXCITER = 11; // in the friend's studio, held for the left fader
  const TAP = 300, STAY = 4000; // ms: the longest tap, and how long one keeps the fader on the input or the exciter

  PT.createDevice = function (game, sound, view, input, oled, ducks) {
    const g = game.state, R = PT.rules, B = PT.board, T = PT.TEMPO;
    const canvas = $('board'), hit = new Array(12).fill(false);
    const tempoAt = v => T.min + v * (T.max - T.min), tempoPot = () => (g.tempo - T.min) / (T.max - T.min);
    // One line per pot, S30 to S37. turn() gets a value from 0 to 1.
    const pots = [
      { name: 'Echo', turn: v => ducks.echo(v) },
      ...['tree', 'drop', 'brain', 'pad'].map((name, i) => ({ name: name[0].toUpperCase() + name.slice(1), what: ' tone', turn: v => sound.tone('tdbp'[i], v) })),
      { name: 'Scale', // only the scales you own, so a turn never spends money
        turn(v) { const mine = PT.SCALES.map((_, i) => i).filter(i => g.owned[i]); game.send('scale', mine[Math.min(mine.length - 1, Math.floor(v * mine.length))]); },
        text: () => PT.SCALES[g.scale].name, note: () => g.owned.filter(Boolean).length === 1 ? PT.ONE_SCALE : '' },
      { name: 'Tempo', turn: v => game.send('tempo', tempoAt(v)), text: () => `${g.tempo} beats per minute` },
      { name: 'Loops', what: ' level', turn: v => sound.loops(v) },
    ];
    // In the friend's studio they are those of the standalone mode, see firmware/standalone.cpp.
    let layer = 'volume', tapped = false, moved = false, since = 0, timer = 0;
    const title = s => s[0].toUpperCase() + s.slice(1), dial = name => ({ name: title(name), at: () => g.knobs[name], turn: v => game.send('knob', name, v) });
    const friendPots = [
      ...['echo', 'tone', 'length', 'drift', 'grit'].map(dial),
      { name: 'Scale', at: () => game.scale() / (PT.SCALES.length - 1), turn: v => game.send('scale', Math.min(PT.SCALES.length - 1, Math.floor(v * PT.SCALES.length))), text: () => PT.SCALES[game.scale()].name },
      { get name() { return title(layer); }, at: () => g.knobs[layer], turn(v) { moved = true; if (tapped) stay(); game.send('knob', layer, v); } },
      { name: 'Tempo', at: tempoPot, turn: v => game.send('tempo', tempoAt(v)), text: () => `${g.tempo} beats per minute` },
    ];
    // In endless autoplay S31 to S34 are those of the owl's desk, js/desk.js. While the creatures work, the pads play its notes.
    const DIALS = ['filter', 'length', 'drift', 'dirt'], desk = () => PT.loop?.play;
    const deskPots = [pots[0], ...DIALS.map(id => ({ name: id === 'dirt' ? 'Grit' : title(id), at: () => desk()?.value(id) ?? 0.5, turn: v => desk()?.set(id, v) })), ...pots.slice(5)];
    const stay = () => { clearTimeout(timer); timer = setTimeout(() => { tapped = false; layer = 'volume'; draw(); }, STAY); };
    // Held, the pad works for as long as it is down. A tap keeps it on for a while.
    function mod(to, on) {
      if (on) {
        const again = tapped && layer === to;
        clearTimeout(timer);
        tapped = moved = false;
        layer = again ? 'volume' : to;
        since = performance.now();
      } else if (layer === to) {
        tapped = !moved && performance.now() - since < TAP;
        if (tapped) stay(); else layer = 'volume';
      }
      draw();
    }
    const duckPots = [...pots.slice(0, 6), ...ducks.pots], meet = PT.createMeet(), { felt } = meet; // the faders aim while ducks fly
    let throwing = false;
    let fader = null, visiting = false; // where the left fader of a real one was
    const now = () => g.friend ? friendPots : ducks.on ? duckPots : PT.music ? deskPots : pots;
    const value = i => now()[i].at ? now()[i].at() : state.pots[i];
    function turn(i, v) {
      v = Math.max(0, Math.min(1, v));
      if (!now()[i].at) state.pots[i] = v;
      now()[i].turn(v);
      tell(`${now()[i].name}${now()[i].what || ''}: ${said(i)}`);
      if (now()[i].note) $('dial').insertAdjacentHTML('beforeend', now()[i].note());
      draw();
    }
    const state = { pads: new Array(12).fill('off'), pots: [0.5, 0.5, 0.5, 0.5, 0.5, 0, tempoPot(), 0.5], switches: [0, 2], on: false, sounds: false, keys: false };
    const said = i => now()[i].text ? now()[i].text() : Math.round(value(i) * 100);

    let queued = false;
    function draw() {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (!canvas.offsetWidth) return; // hidden, or a small screen
        const s = g.state, last = R.stockOf(s), over = g.won || g.bankrupt || g.home, hints = view.hints();
        const room = g.mine >= 0;
        const look = n => n < 0 || n >= last || over ? 'off' : g.held === n ? 'held' : hints.includes(n) ? 'hint' : s.slots[n].boxes.length ? 'done' : 'idle';
        const arp = g.mode === 2;
        if (g.friend) {
          const look = n => g.mode === 0 ? n < PT.collection.kinds.length ? n === PT.collection.kindAt(g.mine) ? 'held' : 'idle' : 'off' : g.arp.set[n] ? 'held' : 'idle';
          state.pads = hit.map((on, pad) => on ? 'hit' : pad === 1 ? 'off' : SLOT_PADS.indexOf(pad) >= 0 && pad !== SWAP ? look(SLOT_PADS.indexOf(pad)) : (pad === INPUT && layer === 'input') || (pad === EXCITER && layer === 'exciter') || (pad === SWAP && arp && g.arp.hold) ? 'held' : 'idle');
          B.draw(canvas, { ...state, pots: friendPots.map(p => p.at()), switches: [g.octave, g.mode] });
          for (const [pad, text] of [[SWAP, arp ? 'Hold' : 'Swap'], [BAND, arp ? 'Order' : 'Band'], [INPUT, 'Input'], [EXCITER, 'Exciter']]) panel.labels[pad].textContent = text;
          $('modes').textContent = `${['Room: a phrase each', 'Play: seven notes', 'Arp: hold some pads'][g.mode]}. ${soundFrom()}.`;
          panel.rename(friendPots);
          return panel.show();
        }
        panel.rename(now());
        if (PT.music) {
          const notes = desk()?.plays();
          state.pads = hit.map((on, pad) => on ? 'hit' : pad === 1 ? 'off' : pad === HINT ? over ? 'off' : 'idle' : pad === NEXT ? over ? 'hint' : 'off' : notes ? pad === UNDO ? 'off' : 'idle' : pad === UNDO ? 'idle' : look(SLOT_PADS.indexOf(pad)));
          B.draw(canvas, { ...state, pots: state.pots.map((_, i) => value(i)) });
          SLOT_PADS.forEach((pad, i) => { panel.labels[pad].textContent = i + 1; });
          for (const [pad, text] of [[SWAP, notes ? 'Synth' : 8], [UNDO, notes ? '' : 'Undo'], [HINT, over ? '' : g.auto ? 'Take over' : 'Autoplay'], [NEXT, over ? 'Next' : '']]) panel.labels[pad].textContent = text;
          $('modes').textContent = `${notes ? 'Pads are notes, P00 is the other instrument' : MODE_NAMES[state.switches[0]]}. ${soundFrom()}.`;
          return panel.show();
        }
        const toss = ducks.on, aiming = ducks.playing();
        const use = toss ? { [UNDO]: false, [HINT]: false, [NEXT]: true } : room ? { [SWAP]: true, [BAND]: true, [HINT]: false, [NEXT]: true } : { [UNDO]: !over && (g.acts.length > 0 || g.held >= 0), [HINT]: !over, [NEXT]: over || game.sendable() >= 0 };
        state.pads = hit.map((on, pad) => on ? 'hit' : pad in use ? use[pad] ? 'idle' : 'off' : room ? SLOT_PADS.includes(pad) ? 'idle' : 'off' : toss ? THROW.includes(pad) && aiming ? ducks.ready() ? 'hint' : 'idle' : 'off' : look(SLOT_PADS.indexOf(pad)));
        B.draw(canvas, { ...state, pots: state.pots.map((_, i) => value(i)) });
        for (const pad of THROW) panel.labels[pad].textContent = aiming ? 'Throw' : toss ? '' : SLOT_PADS.indexOf(pad) + 1;
        panel.labels[NEXT].textContent = !over && game.sendable() >= 0 ? 'Send' : 'Next';
        panel.labels[HINT].textContent = 'Hint';
        panel.labels[SWAP].textContent = room ? 'Swap' : 8;
        panel.labels[BAND].textContent = room ? 'Band' : 'Undo';
        $('modes').textContent = `${aiming ? 'Faders aim, P08 or P09 throws' : toss ? 'P11 goes to the next stage' : room ? 'Pads are notes' : MODE_NAMES[state.switches[0]]}. ${soundFrom()}.`;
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

    // The switches in the friend's studio.
    function flip(i, at) {
      game.send(i ? 'mode' : 'octave', at);
      tell(i ? ['Room', 'Play', 'Arp'][at] : `Octave: ${['low', 'middle', 'high'][at]}`);
    }

    const device = {
      draw,
      pad(n, on) {
        if (hit[n] === on) return;
        hit[n] = on;
        draw();
        const note = SLOT_PADS.indexOf(n);
        if (!on && note >= 0 && note < 7) { if (PT.music) desk()?.pad(note, false); else game.send('keyUp', note); } // keyUp would take over from the creatures
        if (g.friend && (n === INPUT || n === EXCITER)) return mod(n === INPUT ? 'input' : 'exciter', on);
        if (on && $('intro').open) return $('intro').close(); // any pad starts the game
        if (!on || $('menu').open) return;
        if (view.skip()) return;
        const over = g.won || g.bankrupt || g.home;
        if (g.mine >= 0 && n !== NEXT) {
          if (g.mode === 2 && (n === SWAP || n === BAND)) return game.send(n === SWAP ? 'hold' : 'order');
          if (n === SWAP) game.send('swap', 1); else if (n === BAND) game.send('band'); else if (note >= 0) game.send('keyDown', note, LENGTH);
          return;
        }
        if (ducks.playing() && THROW.includes(n)) return ducks.fire();
        if (PT.music && n === HINT) return game.send('auto');
        if (desk()?.plays() && n !== NEXT) { if (n === SWAP) desk().swap(); else if (note >= 0) desk().pad(note, true); return; }
        if (PT.music && n === NEXT && !over) return;
        if (n === UNDO) return game.send('undo');
        if (n === HINT) return game.send('hint');
        if (n === NEXT) return game.send(over ? 'next' : 'send'); // send does nothing without a mixed load
        const i = SLOT_PADS.indexOf(n);
        if (i >= 0 && i < R.stockOf(g.state) && !over) input.slot(i);
      },
      // Of a real one. Its left fader sets three levels in the friend's studio, so it is not where the level is.
      // The level then moves along with it, and the two meet at the ends.
      pot(i, v) {
        if (now() === deskPots && i > 0 && i < 5) { desk()?.turn(DIALS[i - 1], v); return tell(`${now()[i].name}: ${said(i)}`); }
        const was = fader, level = value(i);
        if (i === 6) fader = v;
        if (g.friend && i === 6 && was !== null && v !== was) v = v > was ? level + (1 - level) * (v - was) / (1 - was) : level * v / was;
        if (i > 5 && !meet.takes(i, v, value(i))) return tell(`${now()[i].name}${now()[i].what || ''} stays at ${said(i)} until the fader gets there`);
        turn(i, v);
      },
      turnSwitch(i, at) {
        state.switches[i] = at;
        if (g.friend) return flip(i, at); // the rest follows on the way out
        if (i === 0) input.base(MODES[at]); else sound.place(at);
        const octave = i === 0 && g.mine >= 0;
        if (octave) game.send('octave', at);
        tell(octave ? `Octave: ${['low', 'middle', 'high'][at]}` : i === 0 ? MODE_NAMES[at] : soundFrom());
        draw();
      },
      // The connected one has the sound engine. send gives it MIDI bytes.
      // version: what its firmware can play, kSoundVersion in firmware/config.h. 2: the notes of the studio. 3: the friend's studio too. 5: the drum machine too.
      canSound(send, version) {
        if (state.sounds) return;
        state.sounds = true;
        state.keys = version > 1;
        sound.device(send, state.keys, version > 4);
        oled.connect(send, version); // a board without an OLED ignores it
        draw();
      },
      connected(on) {
        state.sounds = state.keys = false;
        sound.device(null);
        oled.connect(null);
        meet.clear();
        desk()?.plug();
        if (!on) felt.length = 0;
        const lost = state.on && !on;
        state.on = on;
        if (!on) hit.fill(false);
        // Small screens hide the drawn switch, so an unplugged device must not leave push or listen on.
        if (lost && state.switches[0]) device.turnSwitch(0, 0);
        draw();
      },
    };

    const panel = PT.createPanel($('controls'), canvas, {
      pots, value, said, pot: turn, pad: device.pad,
      switches: ['Left switch: what the pads do, or the octave in the studio', 'Right switch: where the sound comes from, or room, play and arp in the friend\'s studio'],
      flip: i => g.friend ? flip(i, ([g.octave, g.mode][i] + 1) % 3) : device.turnSwitch(i, (state.switches[i] + 1) % 3),
    });
    panel.labels.forEach((el, n) => { el.textContent = { [UNDO]: 'Undo', [HINT]: 'Hint', [NEXT]: 'Next' }[n] || SLOT_PADS.indexOf(n) + 1 || ''; });
    game.on(e => { if (e.type === 'keyDown' || e.type === 'keyUp') return;
      if (e.type === 'tempo') state.pots[6] = tempoPot();
      if (visiting && !g.friend) { // a real one may have turned its switches in there
        layer = 'volume';
        tapped = false;
        clearTimeout(timer);
        input.base(MODES[state.switches[0]]);
        sound.place(state.switches[1]);
      }
      visiting = g.friend;
      draw();
    });
    // The faders of a real one aim from where they are, and wait for the tempo and the loops afterwards.
    ducks.onChange(() => {
      if (throwing !== ducks.on) {
        throwing = ducks.on;
        meet.clear();
        if (!throwing) meet.loosen(); else if (state.on && (felt[6] ?? felt[7]) !== undefined) ducks.set((felt[6] ?? value(6)) * 127, (felt[7] ?? value(7)) * 127);
      }
      draw();
    });
    new ResizeObserver(draw).observe(canvas);
    draw();
    return device;
  };
})(globalThis);
