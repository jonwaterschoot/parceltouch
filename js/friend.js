/* The controls of the friend's studio: Room, Play and Arp, the knobs, the scales and the sound input of the standalone mode.
   Turns them into game.send() commands and shows what the game says. The sound input goes straight to js/sound.js. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const $ = id => document.getElementById(id);
  const make = (tag, props) => Object.assign(document.createElement(tag), props);
  const MODES = ['Room', 'Play', 'Arp'], ORDERS = ['up', 'down', 'up and down', 'random'];
  const NAMES = { echo: 'Echo', tone: 'Tone', length: 'Length', drift: 'Drift', grit: 'Grit', volume: 'Volume', input: 'Input', exciter: 'Exciter' };

  PT.createFriend = function (game, sound) {
    const g = game.state;
    const button = (to, text, act) => { const el = make('button', { textContent: text }); el.addEventListener('click', act); $(to).append(el); return el; };
    const modes = MODES.map((name, i) => button('mode', name, () => game.send('mode', i)));
    const hold = button('arp', 'Hold', () => game.send('hold')), order = button('arp', '', () => game.send('order'));
    const sliders = Object.entries(NAMES).map(([name, text]) => {
      const el = make('label', { innerHTML: `<span>${text}</span><input type="range" min="0" max="1" step="0.01">` }), input = el.lastElementChild;
      input.addEventListener('input', () => game.send('knob', name, +input.value));
      $('knobs').append(el);
      return [name, input];
    });
    $('scale').innerHTML = PT.SCALES.map((s, i) => `<option value="${i}">${s.name}</option>`).join('');
    $('scale').addEventListener('change', e => game.send('scale', +e.target.value));

    // Sound for the input and the exciter.
    let asked = 0, inside = false;
    const sources = ['Off', 'Mic', 'File'].map((name, i) => button('source', name, () => i === 2 ? $('file').click() : listen(i, i ? () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }) : () => null)));
    const loops = PT.createLoops($('source'), loop => loop ? listen(3, () => loops.bytes(loop), loop) : listen(0, () => null));
    const show = (on, text, loop) => { sources.forEach((el, i) => el.setAttribute('aria-pressed', i === on)); loops.show(loop); $('heard').textContent = text; };
    $('file').addEventListener('change', e => { const file = e.target.files[0]; e.target.value = ''; if (file) listen(2, () => file.arrayBuffer()); });
    async function listen(at, get, loop) {
      const turn = ++asked;
      if (loop) show(at, 'Loading the loop', loop);
      try {
        const from = await get();
        if (turn !== asked || !g.friend) return from?.getTracks?.().forEach(t => t.stop()); // another choice or a closed door came first
        await sound.listen(from);
        if (turn !== asked) return;
        show(at, at === 1 ? 'Use headphones, or it feeds back.' : loop?.bpm ? `This loop is ${loop.bpm} bpm.` : '', loop);
        if (at && !g.knobs.input && !g.knobs.exciter) game.send('knob', 'input', 0.6); // or nothing would be heard
      } catch (e) {
        console.warn(e);
        if (turn !== asked) return;
        sound.listen(null);
        show(0, at === 1 ? 'No microphone. Allow it for this page in the browser, then try again.' : loop ? 'The loop did not load. It needs an internet connection.' : 'This file does not play here. Try a WAV or MP3.');
      }
    }

    function render() {
      $('how').hidden = $('rig').hidden = !g.friend;
      if (g.friend && !inside) loops.load();
      inside = g.friend;
      if (!g.friend) { asked++; return show(0, ''); } // js/sound.js lets go of the input
      modes.forEach((el, i) => el.setAttribute('aria-pressed', i === g.mode));
      $('arp').hidden = g.mode !== 2;
      hold.setAttribute('aria-pressed', g.arp.hold);
      order.textContent = 'Order: ' + ORDERS[g.arp.order];
      $('scale').value = game.scale();
      sliders.forEach(([name, el]) => { if (+el.value !== g.knobs[name]) el.value = g.knobs[name]; });
    }
    game.on(e => { if (e.type !== 'keyDown' && e.type !== 'keyUp') render(); });
    render();
  };
})(globalThis);
