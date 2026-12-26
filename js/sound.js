/* Sound: turns game events into messages for the sound engine. Never changes the game.

   The engine is C++, in engine/. It runs here as WebAssembly on the audio thread, and on a Simple Touch
   as part of its firmware. Both get the same messages, listed in engine/messages.h. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const CONTROL = 0xb0, SCALE = 0xc0, TEMPO = 0xe0;
  const ECHO = 20, TONE = 21, LOOPS = 27, PARTS = 40, FADE = 41, SONG = 42, BAR = 43, PICK = 50, PLACE = 51, LISTEN = 52, CUE = 53, TRY = 54, UNWRAP = 55, JAM = 56;
  const CUES = ['back', 'nothing', 'wrong', 'push', 'throwOut', 'send', 'packed', 'bankrupt', 'scale', 'arrived', 'visit', 'leave'];
  const TAPS = 1, SONGS = 2, INPUT = 4;
  // Which parts sound where, for each place of the right switch: Simple Touch, both, computer.
  // In the last two the Simple Touch passes on what the computer sends into its audio input.
  const PLACES = [{ here: 0, there: TAPS | SONGS }, { here: SONGS, there: TAPS | INPUT }, { here: TAPS | SONGS, there: INPUT }];
  const HERE = 2;

  // Runs on the audio thread. It is sent there as text, so it can use nothing from this file.
  function worklet() {
    registerProcessor('parceltouch', class extends AudioWorkletProcessor {
      constructor({ processorOptions }) {
        super();
        this.x = new WebAssembly.Instance(new WebAssembly.Module(processorOptions.wasm)).exports;
        this.x.init(sampleRate); // calculates the voices, so nothing is left to do on the first tap
        this.beats = 0;
        this.port.onmessage = e => this.x.message(...e.data);
        this.port.postMessage('ready');
      }
      process(_, [out]) {
        const x = this.x, n = out[0].length;
        for (let from = 0; from < n; from += 128) {
          const size = Math.min(128, n - from), at = x.process(size);
          out[0].set(new Float32Array(x.memory.buffer, at, size), from);
          if (out[1]) out[1].set(new Float32Array(x.memory.buffer, at + 512, size), from);
        }
        if (x.beats() !== this.beats) {
          this.beats = x.beats();
          this.port.postMessage({ beat: x.beat(), bar: x.bar(), at: currentTime + (n - x.sinceBeat()) / sampleRate });
        }
        return true;
      }
    });
  }

  PT.createSound = function (game) {
    let ac = null, node = null, there = null, place = HERE, muted = false, beatAt = -1;
    const state = new Map(); // the last message of everything that lasts, for an engine that joins later
    const stepTime = () => 15 / game.state.tempo; // seconds. 4 steps make a beat, 16 a bar.

    const here = bytes => node?.port.postMessage(bytes);
    const both = bytes => { here(bytes); there?.(bytes); };
    // For what lasts: sent only when it changes.
    function set(status, a, b = 0) {
      const key = status === CONTROL ? a : status, now = state.get(key);
      if (now && now[1] === a && now[2] === b) return;
      state.set(key, [status, a, b]);
      both([status, a, b]);
    }
    const once = (a, b) => both([CONTROL, a, b]);
    const cue = name => once(CUE, CUES.indexOf(name));
    // 64 is exactly 0.5, the sound as designed.
    const knob = v => v <= 0.5 ? Math.round(v * 128) : 64 + Math.round((v - 0.5) * 126);

    // Without a connected Simple Touch everything sounds here.
    function route() {
      const silent = muted || document.hidden, p = PLACES[there ? place : HERE];
      here([CONTROL, PARTS, silent ? 0 : p.here]);
      there?.([CONTROL, PARTS, silent ? p.there & INPUT : p.there]);
    }
    const tellAll = to => { for (const m of state.values()) to(m); };

    async function open() {
      ac = new (root.AudioContext || root.webkitAudioContext)({ latencyHint: 'interactive' });
      // A data: address also loads when the game is opened from a file. A blob: address does not.
      await ac.audioWorklet.addModule('data:text/javascript,' + encodeURIComponent(`(${worklet})()`));
      const wasm = Uint8Array.from(atob(PT.ENGINE.wasm), c => c.charCodeAt(0));
      node = new AudioWorkletNode(ac, 'parceltouch', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { wasm } });
      node.port.onmessage = ({ data }) => {
        if (data.at === undefined) return;
        beatAt = data.at;
        if (data.beat === 0) there?.([CONTROL, BAR, data.bar]); // the Simple Touch follows
      };
      node.connect(ac.destination);
      tellAll(here);
      route();
    }
    const wake = () => { if (ac && ac.state !== 'running' && !document.hidden) ac.resume(); };

    // The kind sets the voice, the label what it answers.
    const parcel = p => PT.rules.kindOf(p) * 3 + PT.rules.labelOf(p);
    // Loops while sorting, the reward once the stage is won. The engine changes over with a fade.
    function sync() {
      const g = game.state;
      set(SCALE, g.scale);
      set(TEMPO, g.tempo & 127, g.tempo >> 7);
      set(CONTROL, SONG, g.won ? 16 + g.level : g.state.done.reduce((bits, d) => bits | 1 << d.kind, 0));
    }

    game.on(e => {
      wake();
      const s = game.state.state;
      set(SCALE, game.state.scale);
      if (e.type === 'level') {
        state.delete(SONG); // the old song goes, so the next one is always sent
        once(FADE, e.travel ? 34 : 10);
      }
      if (e.type === 'pick') once(PICK, parcel(e.parcel));
      if (e.type === 'move') once(PLACE, parcel(e.parcel));
      if (e.type === 'cancel' || e.type === 'undo') cue('back');
      if (['empty', 'nothing', 'paid', 'nopush', 'nothrow', 'poor'].includes(e.type)) cue('nothing');
      if (['wrong', 'push', 'throwOut', 'send', 'packed', 'bankrupt', 'scale', 'arrived'].includes(e.type)) cue(e.type);
      // An instrument that stays plays its phrase. 127 is none.
      if (e.type === 'unwrap') once(UNWRAP, e.stays ? e.kind : 127);
      if (e.type === 'jam') once(JAM, e.kind);
      if (e.type === 'home') cue(e.on ? 'visit' : 'leave');
      if (e.type === 'listen') s.slots[e.slot].items.slice().reverse().forEach((p, i) => { if (i < 10) once(LISTEN, parcel(p) + 12 * i); });
      sync();
    });

    // Milliseconds to the next beat of the loops, or one whole beat while they are silent.
    function untilBeat() {
      const beat = 60 / game.state.tempo, since = ac ? ac.currentTime - beatAt : 0;
      if (muted || beatAt < 0 || ac.state !== 'running' || since > beat * 1.5) return beat * 1000;
      let t = beat - since;
      while (t < beat * 0.5) t += beat;
      return t * 1000;
    }

    // Made at load and still silent: starting audio on the first tap is what makes that tap late.
    open().catch(e => { node = null; console.warn('No sound here: this browser cannot run the sound engine.', e); });
    sync();
    // Any first touch wakes the audio, before the tap itself is handled.
    for (const x of ['pointerdown', 'keydown']) addEventListener(x, wake, { capture: true });
    document.addEventListener('visibilitychange', () => { route(); if (document.hidden) ac?.suspend(); else ac?.resume(); });
    return {
      untilBeat,
      // The knobs, all from 0 to 1. 0.5 is the sound as designed.
      tone(k, v) { set(CONTROL, TONE + 'tdbp'.indexOf(k), knob(v)); },
      echo(v) { set(CONTROL, ECHO, knob(v)); },
      loops(v) { set(CONTROL, LOOPS, knob(v)); },
      // The right switch: 0 Simple Touch, 1 both, 2 computer.
      place(at) { place = at; route(); },
      // send: gives bytes to a Simple Touch that has the engine, or null when it is gone.
      device(send) {
        there = send;
        if (there) tellAll(there);
        route();
      },
      get muted() { return muted; },
      mute(on) { muted = on; route(); },
      preview(i) { wake(); once(TRY, i); },
      // What the browser reports in ms. Bluetooth speakers add delay that may not show here.
      delay: () => ac?.state === 'running' ? Math.round(((ac.outputLatency || 0) + (ac.baseLatency || 0)) * 1000) : null,
    };
  };
})(globalThis);
