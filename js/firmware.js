/* Loads the firmware's browser build and runs it: the same build that the Simple Touch library plays,
   named under "emulator" in simple-touch-labels.json. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const LABELS = 'simple-touch-labels.json', ONLINE = 'https://raw.githubusercontent.com/jonwaterschoot/parceltouch/main/' + LABELS;
  const LOUDER = 2.8; // the firmware plays at the level of an audio output, 0.35 of the game's (kOutputLevel in firmware/config.h)
  // The Daisy pin that each place of a switch connects to ground. The centre connects neither.
  const CONTACTS = [{ 0: 8, 2: 9 }, { 0: 7, 2: 6 }];

  async function get(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return r;
  }
  async function build() {
    // A page that is opened as a file may not read the file beside it.
    const { emulator } = await (await get(LABELS).catch(() => get(ONLINE))).json();
    const wasm = await (await get(emulator.wasm)).arrayBuffer();
    if (root.crypto?.subtle) { // only on https and localhost
      const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', wasm))].map(b => b.toString(16).padStart(2, '0')).join('');
      if (hash !== emulator.sha256) throw new Error('This is not the approved build.');
    }
    return wasm;
  }

  // pots: 8 values from 0 to 1. switches: left and right, 0 to 2. on: { oled(ram), led(on), level(peak), error(text) }
  PT.startFirmware = async function (pots, switches, on) {
    const ac = new (root.AudioContext || root.webkitAudioContext)({ sampleRate: 48000, latencyHint: 'interactive' });
    let resting = false;
    const wake = () => { if (ac.state !== 'running' && !document.hidden && !resting) ac.resume(); };
    for (const x of ['pointerdown', 'pointerup', 'keydown']) addEventListener(x, wake, { capture: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) ac.suspend(); else wake(); });
    // A data: address also loads when the page is opened from a file.
    const [wasm] = await Promise.all([build(), ac.audioWorklet.addModule('data:text/javascript,' + encodeURIComponent(`(${PT.simpleTouchWeb})()`))]);
    const pins = (i, at) => Object.entries(CONTACTS[i]).map(([place, pin]) => [pin, +place === at ? 0 : -1]);
    const node = new AudioWorkletNode(ac, 'simple-touch', { outputChannelCount: [2], processorOptions: { wasm, adc: pots, pins: Object.fromEntries(switches.flatMap((at, i) => pins(i, at))) } });
    const send = m => node.port.postMessage(m);
    // Audio starts at the first tap, and that tap is over before the firmware can read it. So it waits, and is played back slowly.
    let waiting = [], awake = false;
    function start() {
      if (awake) return;
      awake = true;
      const next = () => { const m = waiting.shift(); if (m) { send(m); setTimeout(next, 60); } else waiting = null; };
      setTimeout(next, 60);
    }
    const ready = new Promise((done, fail) => {
      node.port.onmessage = ({ data: m }) => {
        if (m.type === 'ready') done();
        if (m.type === 'oled') on.oled(m.ram);
        if (m.type === 'led') on.led(m.on);
        if (m.type === 'meter') { start(); on.level(m.peak); }
        if (m.type === 'error') { fail(new Error(m.message)); on.error(m.message); }
      };
    });
    let playing = null, turn = 0;
    node.connect(new GainNode(ac, { gain: LOUDER })).connect(new DynamicsCompressorNode(ac, { threshold: -3, knee: 0, ratio: 20, attack: 0.001, release: 0.1 })).connect(ac.destination);
    await ready;
    return {
      // Stands still and is silent, while a real Simple Touch plays.
      rest(on) { resting = on; if (on) ac.suspend(); else wake(); },
      pot(i, value) { send({ type: 'adc', index: i, value }); },
      flip(i, at) { for (const [index, level] of pins(i, at)) send({ type: 'pin', index, level }); },
      // What goes into the audio input: a MediaStream, the bytes of a sound file that then goes round, or null for nothing.
      async input(from) {
        playing?.stop();
        playing = null;
        const mine = ++turn;
        if (!from) return;
        if (from instanceof ArrayBuffer) {
          const buffer = await ac.decodeAudioData(from);
          if (mine !== turn) return; // something else was chosen meanwhile
          const source = new AudioBufferSourceNode(ac, { buffer, loop: true });
          source.connect(node);
          source.start();
          playing = { stop() { source.stop(); source.disconnect(); } };
        } else {
          const source = new MediaStreamAudioSourceNode(ac, { mediaStream: from });
          source.connect(node);
          playing = { stop() { source.disconnect(); from.getTracks().forEach(t => t.stop()); } };
        }
      },
      pad(index, down, force) { const m = { type: 'pad', index, down, force }; if (waiting) waiting.push(m); else send(m); },
    };
  };
})(globalThis);
