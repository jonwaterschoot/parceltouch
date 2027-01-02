/* Pointer and keyboard. Turns them into game.send() commands and nothing else.
   The Simple Touch has its own files, device.js and midi.js. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const $ = id => document.getElementById(id);

  const NOTES = 7;

  PT.createInput = function (game, view, app) {
    // mode: the next slot is listened to or pushed over instead of pressed.
    // base: what a slot does when no mode is chosen. The left switch of the Simple Touch sets it.
    let mode = '', base = 'press', drag = null, handled = false;
    const stock = () => PT.rules.stockOf(game.state.state);
    function setMode(m) {
      mode = m;
      for (const x of ['listen', 'push']) $(x).setAttribute('aria-pressed', x === m);
      $('floor').dataset.mode = m || base;
    }
    function slot(i) {
      if (game.state.home || game.state.arrived) return; // the studio has notes instead
      const cmd = mode || base;
      setMode('');
      game.send(cmd, i);
    }
    function run(cmd, n) {
      if (cmd === 'listen' || cmd === 'push') { game.send('cancel'); return setMode(mode === cmd ? '' : cmd); }
      setMode('');
      if (app[cmd]) return app[cmd]();
      if (cmd === 'cancel' && view.tall(false)) return;
      if (cmd === 'tall') return view.tall();
      if (['next', 'press', 'home', 'band', 'friend', 'room'].includes(cmd) && view.skip()) return; // a tap during a scene only ends it
      game.send(cmd, n);
      if (cmd === 'next' || cmd === 'home' || cmd === 'friend') (game.state.home ? document.querySelector('#rooms [aria-pressed=true]') : $(game.state.ducks ? 'throw' : game.state.arrived ? 'next' : 'slot0')).focus({ preventScroll: true });
    }
    const slotAt = e => document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-slot]:not([data-cmd])')?.dataset.slot;
    const slotOf = el => el.id === 'stock' ? stock() : +el.dataset.slot;

    // Slots act on pointer down, so a tap and a drag both start the same way.
    $('game').addEventListener('pointerdown', e => {
      const el = e.target.closest('.slot, #stock');
      if (!el || el.disabled || e.button || !e.isPrimary) return;
      handled = true;
      const i = slotOf(el), before = game.state.held;
      slot(i);
      if (before < 0 && game.state.held === i) drag = { i, x: e.clientX, y: e.clientY, el: view.topParcel(i), moved: false };
    });
    addEventListener('pointermove', e => {
      if (!drag || !e.isPrimary) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 8) return;
      drag.moved = true;
      drag.el.classList.add('dragged');
      drag.el.style.translate = `${dx}px ${dy}px`;
    });
    function drop(e) {
      if (!drag || !e.isPrimary) return;
      const d = drag;
      drag = null;
      if (!d.moved) return;
      const to = e.type === 'pointerup' ? slotAt(e) : undefined;
      if (to !== undefined && +to !== d.i && game.state.held === d.i) {
        view.remember(d.el);
        game.send('press', +to);
      }
      game.send('cancel'); // does nothing unless the parcel is still in hand
      d.el.classList.remove('dragged');
      d.el.style.translate = '';
    }
    addEventListener('pointerup', drop);
    addEventListener('pointercancel', drop);

    // A click without a pointer down comes from Enter, Space or a screen reader.
    document.addEventListener('click', e => {
      const el = e.target.closest('button'), wasPointer = handled;
      handled = false;
      if (!el) return;
      if (el.dataset.cmd) return run(el.dataset.cmd, el.dataset.slot && +el.dataset.slot);
      if (el.dataset.octave) return game.send('octave', +el.dataset.octave);
      if (!wasPointer && el.dataset.note) { noteOn('click', +el.dataset.note, 0.5); return setTimeout(noteOff, 300, 'click'); }
      if (!wasPointer && el.matches('.slot, #stock')) slot(slotOf(el));
    });

    // The notes of an instrument in the studio, for every finger. Higher on a pad is a harder tap, and that lasts longer.
    $('notes').innerHTML = Array.from({ length: NOTES }, (_, i) => `<button class="s${i % 3}" data-note="${i}">${i + 1}</button>`).join('');
    const down = new Map(); // finger or key: note
    const noteOn = (id, n, force) => { if (!view.skip()) { down.set(id, n); game.send('keyDown', n, Math.round(Math.max(0, Math.min(1, force)) * 127)); } };
    function noteOff(id) {
      if (!down.has(id)) return;
      const n = down.get(id);
      down.delete(id);
      if (![...down.values()].includes(n)) game.send('keyUp', n);
    }
    $('notes').addEventListener('pointerdown', e => {
      const el = e.target.closest('button');
      if (!el || e.button) return;
      handled = true;
      if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId);
      const b = el.getBoundingClientRect();
      noteOn(e.pointerId, +el.dataset.note, 1 - (e.clientY - b.top) / b.height);
    });
    for (const x of ['pointerup', 'pointercancel']) addEventListener(x, e => noteOff(e.pointerId));
    addEventListener('keyup', e => noteOff(e.code));
    // Nothing may stay held: some notes go on for as long as their pad is down.
    const release = () => { for (const id of [...down.keys()]) noteOff(id); };
    for (const x of ['blur', 'pagehide']) addEventListener(x, release);
    document.addEventListener('visibilitychange', release);
    // A long press on a phone belongs to the pad.
    $('notes').addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    $('notes').addEventListener('contextmenu', e => e.preventDefault());

    $('tempo').min = PT.TEMPO.min;
    $('tempo').max = PT.TEMPO.max;
    $('tempo').value = game.state.tempo; // it was cut off at the old maximum
    $('tempo').addEventListener('input', e => game.send('tempo', +e.target.value));
    PT.createSteps($('slower'), $('faster'), by => game.send('tempo', game.state.tempo + by));

    const keys = { z: 'undo', Backspace: 'undo', p: 'push', t: 'throwOut', s: 'send', k: 'stock', h: 'hint', a: 'auto', l: 'listen', r: 'restart', n: 'next', m: 'menu', d: 'home', b: 'band', f: 'friend', v: 'tall', Escape: 'cancel' };
    const friendKeys = { r: ['mode', 0], p: ['mode', 1], a: ['mode', 2], h: ['hold'], o: ['order'] }; // as on the standalone page
    addEventListener('keydown', e => {
      if (e.altKey || e.repeat || document.querySelector('dialog[open]')) return;
      if (!e.ctrlKey && !e.metaKey && view.skip()) return e.preventDefault(); // the first key only ends a travel scene
      if (e.target.closest?.('[type=range], [role=slider], select') && /^(Arrow|Home|End|Page)/.test(e.key)) return; // a slider's own keys
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (e.ctrlKey || e.metaKey) { if (k === 'z') { e.preventDefault(); run('undo'); } return; }
      const digit = /^(?:Digit|Numpad)(\d)$/.exec(e.code), n = stock();
      const closed = game.state.home || game.state.arrived || game.state.bankrupt;
      if (game.state.friend && friendKeys[k]) { e.preventDefault(); return game.send(...friendKeys[k]); }
      if (closed && k === 't') { e.preventDefault(); return run('tape'); } // Throw out has nothing to do there
      if (digit) {
        const i = digit[1] - 1;
        if (closed) { if (i >= 0 && i < NOTES) noteOn(e.code, i, e.shiftKey ? 1 : 0.5); return; }
        if (i < 0 || i >= n) return;
        $('slot' + i).focus({ preventScroll: true });
        if (e.shiftKey) game.send('listen', i); else slot(i);
      } else if (k === 'ArrowLeft' || k === 'ArrowRight') {
        if (closed) { e.preventDefault(); return game.send('swap', k === 'ArrowRight' ? 1 : -1); }
        const at = document.activeElement?.closest?.('.slot')?.dataset.slot;
        const i = at === undefined ? 0 : (+at + (k === 'ArrowRight' ? 1 : n - 1)) % n;
        $('slot' + i).focus({ preventScroll: true });
        e.preventDefault();
      } else if ((k === 'ArrowUp' || k === 'ArrowDown') && game.state.mine >= 0) {
        e.preventDefault();
        game.send('octave', game.state.octave + (k === 'ArrowUp' ? 1 : -1));
      } else if (k === '-' || k === '+' || k === '=') game.send('tempo', game.state.tempo + (k === '-' ? -8 : 8));
      else if (keys[k]) { e.preventDefault(); run(keys[k]); }
    });
    return { slot, base(cmd) { base = cmd; game.send('cancel'); setMode(''); } };
  };
})(globalThis);
