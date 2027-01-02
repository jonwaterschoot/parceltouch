/* Sound: turns game events into messages for the sound engine. Never changes the game.

   The engine is C++, in engine/. It runs here as WebAssembly on the audio thread, and on a Simple Touch
   as part of its firmware. Both get the same messages, listed in engine/messages.h. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const CONTROL = 0xb0, SCALE = 0xc0, TEMPO = 0xe0, KEY = 0x90, HOLD = 0xd0, LENGTH = 0xa0;
  const ECHO = 20, TONE = 21, LOOPS = 27, PARTS = 40, FADE = 41, SONG = 42, BAR = 43, PICK = 50, PLACE = 51, LISTEN = 52, CUE = 53, TRY = 54, UNWRAP = 55, JAM = 56, RIFF = 57, DRUM = 58;
  const BRIGHT = 30, LONG = 31, DRIFT = 32, GRIT = 33, LINE_IN = 34, EXCITE = 35, VOLUME = 36, FILTER = 37, DIRT = 38;
  const CUES = ['back', 'nothing', 'wrong', 'push', 'throwOut', 'send', 'packed', 'bankrupt', 'scale', 'arrived', 'visit', 'leave'];
  const RESIDENTS = 1 | 4; // the tree and the brain live in the studio, so their loops carry the band
  const DRUMS = 6; // the drum machine, in js/collection.js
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
        this.beats = this.frames = 0;
        this.bpm = 72;
        this.bar = this.next = []; // what the band plays, see js/band.js
        this.due = []; // its notes of this beat: [frame, note]
        this.arp = { keys: [] }; // the arp of the friend's studio: { kind, octave, order, keys: [[key, length]] }, low to high
        this.step = this.at = 0; // when it plays next, 0 for at once, and its last place
        this.port.onmessage = ({ data }) => {
          if (data.arp) {
            if (!this.arp.keys.length) { this.step = 0; this.at = -1; }
            this.arp = data.arp;
            return;
          }
          if (data.band) { // the next bar. Notes that wait stay, but not of the kinds that stopped
            const on = n => data.kinds.includes(n.kind);
            this.next = data.band;
            this.bar = this.bar.filter(on);
            this.due = this.due.filter(([, n]) => n.arp || on(n));
            return;
          }
          if (data[0] === 0xe0) this.bpm = data[1] | data[2] << 7;
          this.x.message(...data);
        };
        this.port.postMessage('ready');
      }
      // The key after the last one, in the order up, down, up and down, or random. As _next_key() in firmware/standalone.cpp.
      nextKey() {
        const { keys, order } = this.arp, low = keys[0][0], high = keys.at(-1)[0];
        if (order === 3) return keys[Math.random() * keys.length | 0];
        if (this.at < 0) { this.up = order !== 1; return this.up ? keys[0] : keys.at(-1); }
        if (order === 2) { if (this.up ? this.at >= high : this.at <= low) this.up = !this.up; } else this.up = order === 0;
        return this.up ? keys.find(k => k[0] > this.at) || keys[0] : keys.findLast(k => k[0] < this.at) || keys.at(-1);
      }
      process([input], [out]) {
        const x = this.x, n = out[0].length, eighth = 30 / this.bpm * sampleRate;
        if (this.arp.keys.length) for (this.step ||= this.frames; this.step < this.frames + n; this.step += eighth) {
          const [key, length] = this.nextKey();
          this.at = key;
          this.due.push([this.step, { kind: this.arp.kind, octave: this.arp.octave, key, length, arp: true }]);
        }
        const now = this.due.filter(([at]) => at < this.frames + n);
        if (now.length) {
          this.due = this.due.filter(d => !now.includes(d));
          for (const [, k] of now) { x.message(0x90, k.kind * 8 + k.key, k.octave); x.message(0xa0, k.kind * 8 + k.key, k.length); }
          this.port.postMessage({ played: now.map(d => d[1]) });
        }
        for (let from = 0; from < n; from += 128) {
          const size = Math.min(128, n - from);
          if (input?.length) [0, 1].forEach(i => new Float32Array(x.memory.buffer, x.input() + i * 512, size).set((input[i] || input[0]).subarray(from, from + size)));
          const at = input?.length ? x.processInput(size) : x.process(size);
          out[0].set(new Float32Array(x.memory.buffer, at, size), from);
          if (out[1]) out[1].set(new Float32Array(x.memory.buffer, at + 512, size), from);
        }
        if (x.beats() !== this.beats) {
          this.beats = x.beats();
          const beat = x.beat(), from = this.frames + n - x.sinceBeat(), step = 15 / this.bpm * sampleRate;
          if (this.step) this.step = from + Math.round((this.step - from) / eighth) * eighth; // the arp falls in with the band
          if (beat === 0) { this.bar = this.next; this.next = []; }
          for (const k of this.bar) if (k.step >> 2 === beat) this.due.push([from + k.step % 4 * step, k]);
          this.port.postMessage({ beat: x.beat(), bar: x.bar(), at: currentTime + (n - x.sinceBeat()) / sampleRate });
        }
        this.frames += n;
        return true;
      }
    });
  }

  // The same processor on the page itself, for a page that may not load worklets, such as a preview in a frame.
  // Its sound can break up while the page is busy.
  function onPage(ac, wasm) {
    const node = ac.createScriptProcessor(1024, 2, 2), page = {}, inside = {};
    page.postMessage = data => inside.onmessage({ data });
    inside.postMessage = data => setTimeout(() => page.onmessage?.({ data }));
    let Processor;
    root.AudioWorkletProcessor = class { constructor() { this.port = inside; } };
    root.registerProcessor = (name, made) => { Processor = made; };
    root.sampleRate = ac.sampleRate;
    Object.defineProperty(root, 'currentTime', { get: () => ac.currentTime, configurable: true });
    worklet();
    const processor = new Processor({ processorOptions: { wasm } });
    const both = buffer => [0, 1].map(i => buffer.getChannelData(i));
    node.onaudioprocess = e => processor.process([both(e.inputBuffer)], [both(e.outputBuffer)]);
    return Object.assign(node, { port: page });
  }

  PT.createSound = function (game) {
    let ac = null, node = null, there = null, keys = false, drums = false, place = HERE, muted = false, beatAt = -1, bar = 0, onBand = () => {}, loud = null, source = null, heard = 0;
    let taping = false; // the tape recorder hears only this page, so everything sounds here meanwhile
    let guest = false; // in the friend's studio, where the knobs are those of the standalone mode
    let parts = ['', '']; // what was sent last: sending it again would let go of held notes
    const state = new Map(); // the last message of everything that lasts, for an engine that joins later
    let resting = false;
    const extra = {}; // the knobs of the owl's desk in the parcel game, js/desk.js
    const away = () => resting || (document.hidden && !PT.music); // endless autoplay goes on behind other tabs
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

    const playsThere = kind => keys && (kind !== DRUMS || drums);
    // Without a connected Simple Touch everything sounds here.
    function route() {
      const silent = muted || away();
      let p = PLACES[there && !taping ? place : HERE];
      // Firmware up to 0.3.0 cannot play the keys, and up to 0.6.0 no drum machine, so that then sounds here.
      const mine = game.state.mine;
      if (there && mine >= 0 && !playsThere(PT.collection.kindAt(mine))) p = { here: PLACES[HERE].here, there: p.there & INPUT };
      const want = [silent ? 0 : p.here, silent ? p.there & INPUT : p.there];
      [here, there].forEach((to, i) => {
        if (!to || want[i] === parts[i]) return;
        to([CONTROL, PARTS, want[i]]); // sets the knobs of the friend's studio back
        parts[i] = want[i];
        if (guest) Object.keys(game.state.knobs).forEach(name => turn(name, to));
        else for (const name in extra) turn(name, to, extra[name]);
      });
    }
    // One knob of the friend's studio, or of the owl's desk.
    function turn(name, to, v = game.state.knobs[name]) {
      if (to === there && !keys) return;
      const a = { echo: ECHO, tone: BRIGHT, length: LONG, drift: DRIFT, grit: GRIT, volume: VOLUME, input: LINE_IN, exciter: EXCITE, filter: FILTER, dirt: DIRT }[name];
      to([CONTROL, a, ['echo', 'tone', 'length', 'filter'].includes(name) ? knob(v) : Math.round(v * 127)]);
      if (name === 'volume' && to === here) loud?.gain.setTargetAtTime(v * (1.5 - 0.5 * v), ac.currentTime, 0.01); // as in firmware/sound.cpp
    }
    // In or out of the friend's studio. The game gets its own tones and echo back.
    function visit() {
      if (guest === game.state.friend) return;
      guest = !guest;
      parts = ['', ''];
      route();
      if (guest) return;
      for (const a of [ECHO, TONE, TONE + 1, TONE + 2, TONE + 3]) both(state.get(a) || [CONTROL, a, 64]);
      loud?.gain.setTargetAtTime(1, ac.currentTime, 0.01);
      listen(null);
    }
    // What goes into the input: a MediaStream, the bytes of a sound file that then goes round, or null for nothing.
    async function listen(from) {
      source?.stop();
      source = null;
      const mine = ++heard;
      if (!from || !node) return;
      if (from instanceof ArrayBuffer) {
        const buffer = await ac.decodeAudioData(from);
        if (mine !== heard) return; // something else was chosen meanwhile
        const x = new AudioBufferSourceNode(ac, { buffer, loop: true });
        x.connect(node);
        x.start();
        source = { stop() { x.stop(); x.disconnect(); } };
      } else {
        const x = new MediaStreamAudioSourceNode(ac, { mediaStream: from });
        x.connect(node);
        source = { stop() { x.disconnect(); from.getTracks().forEach(t => t.stop()); } };
      }
    }
    // The arp runs on the audio thread. It is told only what changed.
    let arping = '';
    function arpeggio() {
      const g = game.state, keys = g.arp.set.flatMap((on, i) => on ? [[i, g.arp.length[i]]] : []);
      const arp = { keys, order: g.arp.order, octave: g.octave, kind: g.mine < 0 ? 0 : PT.collection.kindAt(g.mine) }, text = JSON.stringify(arp);
      if (text !== arping) node?.port.postMessage({ arp });
      arping = text;
    }
    const tellAll = to => { for (const m of state.values()) to(m); };

    async function start(wasm) {
      const code = `(${worklet})()`;
      // A data: address also loads when the game is opened from a file, a blob: address in some previews.
      for (const at of [() => 'data:text/javascript,' + encodeURIComponent(code), () => URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))]) {
        try { await ac.audioWorklet.addModule(at()); return new AudioWorkletNode(ac, 'parceltouch', { outputChannelCount: [2], processorOptions: { wasm } }); } catch {}
      }
      return onPage(ac, wasm);
    }
    async function open() {
      ac = new (root.AudioContext || root.webkitAudioContext)({ latencyHint: 'interactive' });
      const wasm = Uint8Array.from(atob(PT.ENGINE.wasm), c => c.charCodeAt(0));
      node = await start(wasm);
      node.port.onmessage = ({ data }) => {
        if (data.played) {
          for (const k of data.played) {
            if (playsThere(k.kind)) { there?.([KEY, k.kind * 8 + k.key, k.octave]); there?.([LENGTH, k.kind * 8 + k.key, k.length]); }
            onBand(k.kind, 60 * 2 ** (k.length * 5.5 / 127), k.arp ? k.key : -1);
          }
          return;
        }
        if (typeof data.at !== 'number') return; // 'ready' is a string, and strings have a function called at
        beatAt = data.at;
        if (data.beat === 0) { bar = data.bar; rehearse(); }
        if (data.beat === 0) there?.([CONTROL, BAR, data.bar]); // the Simple Touch follows
      };
      loud = new GainNode(ac);
      node.connect(loud).connect(ac.destination);
      parts[0] = '';
      tellAll(here);
      route();
    }
    const wake = () => { if (ac && ac.state !== 'running' && !away()) ac.resume(); };

    // The kind sets the voice, the label what it answers.
    const parcel = p => PT.rules.kindOf(p) * 3 + PT.rules.labelOf(p);
    // Loops while sorting, the reward once the stage is won. The engine changes over with a fade.
    function sync() {
      const g = game.state;
      set(SCALE, game.scale());
      set(TEMPO, g.tempo & 127, g.tempo >> 7);
      // In the studio the music is the band, or nothing but you.
      if (g.mine >= 0) set(CONTROL, SONG, g.band ? RESIDENTS : 0);
      else set(CONTROL, SONG, g.won ? 16 + g.level : g.state.done.reduce((bits, d) => bits | 1 << d.kind, 0));
    }

    // Hands the audio thread the next bar of the other instruments.
    let playing = '';
    function rehearse() {
      const g = game.state, kinds = g.mine < 0 || !g.band ? [] : game.others();
      if (kinds.length || playing) node?.port.postMessage({ band: PT.bandBar(kinds, bar + 1, PT.SCALES[game.scale()].steps.length), kinds });
      playing = kinds.join();
    }

    // A key of an instrument goes down or up. length: 0 to 127.
    function note({ kind, key, on, octave, length }) {
      const at = kind * 8 + key, to = m => { here(m); if (playsThere(kind)) there?.(m); };
      if (on) to([KEY, at, octave]);
      to([HOLD, at, +on]);
      if (on) to([LENGTH, at, length]);
    }
    const riff = (kind, notes) => once(RIFF, kind * 16 + notes);

    game.on(e => {
      wake();
      if (e.type === 'keyDown' || e.type === 'keyUp') return note({ ...e, on: e.type === 'keyDown' });
      if (e.type === 'knob') { turn(e.name, here); if (there) turn(e.name, there); return; }
      visit();
      route();
      arpeggio();
      const s = game.state.state;
      set(SCALE, game.scale());
      if (e.type === 'level') {
        state.delete(SONG); // the old song goes, so the next one is always sent
        once(FADE, e.travel ? 34 : 10);
      }
      if (e.type === 'pick') once(PICK, parcel(e.parcel));
      if (e.type === 'move') once(PLACE, parcel(e.parcel));
      if (e.type === 'cancel' || e.type === 'undo') cue('back');
      if (['empty', 'nothing', 'paid', 'nopush', 'nothrow', 'poor'].includes(e.type)) cue('nothing');
      if (['wrong', 'push', 'throwOut', 'send', 'packed', 'bankrupt', 'scale', 'arrived'].includes(e.type) && !(guest && e.type === 'scale')) cue(e.type);
      // An instrument that stays plays its phrase. 127 is none.
      if (e.type === 'unwrap') once(UNWRAP, e.stays ? e.kind : 127);
      if (e.type === 'jam' && e.heard) once(JAM, e.kind); // without it, choosing one for a recording leaves no sound on the tape
      if (e.type === 'riff') riff(e.kind, e.notes);
      if (e.type === 'home') cue(e.on ? 'visit' : 'leave');
      if (e.type === 'listen') s.slots[e.slot].items.slice().reverse().forEach((p, i) => { if (i < 10) once(LISTEN, parcel(p) + 12 * i); });
      sync();
      if (game.others().join() !== playing || !game.state.band || game.state.mine < 0) rehearse();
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
    const opening = open();
    opening.catch(e => { node = null; console.warn('No sound here: this browser cannot run the sound engine.', e); });
    sync();
    // Any first touch wakes the audio, before the tap itself is handled.
    for (const x of ['pointerdown', 'keydown']) addEventListener(x, wake, { capture: true });
    document.addEventListener('visibilitychange', () => { route(); if (away()) ac?.suspend(); else ac?.resume(); });
    return {
      untilBeat,
      // The knobs, all from 0 to 1. 0.5 is the sound as designed.
      tone(k, v) { set(CONTROL, TONE + 'tdbp'.indexOf(k), knob(v)); },
      echo(v) { set(CONTROL, ECHO, knob(v)); },
      loops(v) { set(CONTROL, LOOPS, knob(v)); },
      // The ducks between two stages: { filter, dirt, echo } from js/yard.js, or null for the usual sound, with the echo at this value.
      effects(to, echo = 0.5) {
        if (!to && !state.has(FILTER)) return;
        set(CONTROL, FILTER, knob(to ? to.filter : 0.5));
        set(CONTROL, DIRT, to ? Math.round(to.dirt * 127) : 0);
        set(CONTROL, ECHO, knob(to ? to.echo : echo));
      },
      // For the owl's desk, js/desk.js. v: 0 to 1.
      desk: {
        knob(name, v) {
          (guest ? game.state.knobs : extra)[name] = v;
          for (const to of [here, there]) if (to) turn(name, to, v);
        },
        key(e) { wake(); note(e); },
        riff,
      },
      // One short sound by its name. kind: the voice for pick and move.
      play(name, kind) { if (name === 'pick' || name === 'move') once(name === 'pick' ? PICK : PLACE, kind * 3); else cue(name); },
      // One of the drums, 0 to 6 as kDrum in engine/messages.h. hard: 0 to 1.
      drum(n, hard = 1) { once(DRUM, n * 16 + Math.max(1, Math.min(15, Math.round(hard * 15)))); },
      // The right switch: 0 Simple Touch, 1 both, 2 computer.
      place(at) { place = at; route(); },
      // send: gives bytes to a Simple Touch that has the engine, or null when it is gone. canKeys: it also plays the keys. canDrums: also the drums.
      device(send, canKeys = false, canDrums = false) {
        there = send;
        keys = canKeys;
        drums = canDrums;
        parts[1] = '';
        if (there) tellAll(there);
        route();
      },
      listen,
      // For js/tape.js: where all sound of this page comes by, and whether it is being recorded.
      async output() { await opening; return { ac, out: loud }; },
      taping(on) { taping = on; route(); },
      // fn(kind, ms, key): an instrument of the band or the arp plays a note. key is -1 for the band.
      onBand(fn) { onBand = fn; },
      // Quiet while the other page of the endless autoplay sounds.
      rest(on) {
        resting = on;
        route();
        if (on) setTimeout(() => { if (resting) ac?.suspend(); }, 500); else wake(); // the last notes fade first
      },
      get muted() { return muted; },
      mute(on) { muted = on; route(); },
      preview(i) { wake(); once(TRY, i); },
      // What the browser reports in ms. Bluetooth speakers add delay that may not show here.
      delay: () => ac?.state === 'running' ? Math.round(((ac.outputLatency || 0) + (ac.baseLatency || 0)) * 1000) : null,
    };
  };
})(globalThis);
