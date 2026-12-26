/* Sounds, all made in the browser. Listens to game events, never changes the game.

   Every voice is calculated once into a buffer and then only played back. That costs a phone far less than
   building oscillators for each note, so taps answer faster and the loops do not crackle.
   To use samples from the device later, fill the buffers from files in render(). */
(function (root) {
  const PT = root.PT = root.PT || {};
  const TAU = Math.PI * 2, AHEAD = 0.4; // seconds

  // t is the time in seconds, f the frequency in Hz. Attacks stay under 15 ms, or a tap feels late.
  const attack = (t, s) => 1 - Math.exp(-t / s);
  const VOICES = {
    // tree: a breathy reed that sways
    t: { octave: 1, dur: 1.9, pan: -0.35, level: 0.42, wave(t, f) {
      const p = TAU * f * t + 0.012 * f * Math.min(t, 0.6) / 4.5 * Math.sin(TAU * 4.5 * t);
      const air = (Math.random() * 2 - 1) * 0.12 * Math.exp(-t * 14);
      return (Math.sin(p) + 0.32 * Math.sin(2 * p) + 0.2 * Math.sin(3 * p) + 0.06 * Math.sin(5 * p) + air) * attack(t, 0.004) * (0.55 + 0.45 * attack(t, 0.09)) * Math.exp(-t * 2.4);
    } },
    // drop: a short drip with a bent start
    d: { octave: 2, dur: 0.6, pan: 0.35, level: 0.34, wave(t, f) {
      const p = TAU * f * (t - 0.004 * Math.exp(-t * 70));
      return (Math.sin(p) + 0.22 * Math.sin(2.76 * p) * Math.exp(-t * 30)) * attack(t, 0.0015) * Math.exp(-t * 10);
    } },
    // brain: a soft electric piano, no sharp overtones
    b: { octave: 1, dur: 2.4, pan: 0.12, level: 0.36, wave(t, f) {
      const p = TAU * f * t, m = 0.55 * Math.exp(-t * 5);
      return (Math.sin(p + m * Math.sin(p)) + 0.6 * Math.sin(p * 1.0035)) * 0.62 * attack(t, 0.005) * Math.exp(-t * 2.1);
    } },
    // pad: a warm, round bass. The overtones keep it audible on phone speakers.
    p: { octave: 0, dur: 1.3, pan: 0, level: 0.5, wave(t, f) {
      const p = TAU * f * t + 1.5 * (1 - Math.exp(-t * 45));
      return (Math.sin(p) + 0.5 * Math.sin(2 * p) + 0.18 * Math.sin(3 * p)) * attack(t, 0.003) * Math.exp(-t * 3.6);
    } },
    // glitch: a stuttering, coarse square. Played at one pitch only.
    x: { octave: 0, dur: 0.42, pan: 0, level: 0.2, one: true, wave(t) {
      const cut = Math.floor(t / 0.07), gate = [1, 1, 1, 0, 1, 0][cut] || 0, f = [110, 104, 147, 0, 98, 0][cut];
      return Math.sign(Math.sin(TAU * f * t)) * 0.5 * gate * Math.exp(-(t % 0.07) * 16);
    } },
  };

  // Loop rhythms: the steps in a bar on which a kind plays.
  const RHYTHM = {
    p: [[0, 6, 12], [0, 8], [0, 6, 10], [0, 3, 8]],
    t: [[0], [0, 8], [4], [0, 12]],
    d: [[2, 5, 8, 11, 14], [0, 3, 6, 12], [4, 6, 8, 14], [2, 10], [3, 5, 7]],
    b: [[6], [2, 10], [12, 14], [], [4, 7]],
  };
  const CHORDS = [0, 3, 4, 2]; // the scale degree each bar is built on
  // The reward for a finished stage: all four voices, a chord line of its own and a tune on the brain.
  // chords: one scale degree per bar. tune: [step, degree above the chord], played over two bars.
  const REWARDS = [
    { chords: [0, 3, 4, 0], tune: [[0, 2], [3, 4], [6, 5], [10, 4], [16, 2], [19, 1], [22, 0]] },
    { chords: [0, 4, 3, 1], tune: [[0, 4], [2, 5], [4, 4], [8, 2], [16, 4], [18, 5], [20, 7], [26, 5]] },
    { chords: [3, 4, 0, 0], tune: [[0, 0], [4, 2], [8, 4], [12, 7], [18, 5], [24, 4]] },
    { chords: [0, 1, 3, 4], tune: [[2, 5], [5, 4], [8, 2], [11, 4], [18, 5], [21, 7], [24, 4]] },
    { chords: [0, 3, 1, 4], tune: [[0, 7], [3, 5], [6, 4], [8, 5], [14, 2], [16, 4], [22, 2], [24, 0]] },
  ];
  const pickOne = a => a[Math.floor(Math.random() * a.length)];

  PT.createSound = function (game) {
    const mix = { t: 0.5, d: 0.5, b: 0.5, p: 0.5 }; // tone of each voice, 0 dark to 1 bright. 0.5 leaves it as it is.
    let ac, dry, loopBus, echo, taps, muted = false;
    const bank = {}, buses = {};
    let song = null;
    const fading = []; // songs that are on their way out
    let melody = 2; // the last degree a tap played, so taps in a row form a line
    const stepTime = () => 15 / game.state.tempo; // seconds. 4 steps make a beat, 16 a bar.
    const scale = () => PT.SCALES[game.state.scale];

    function render(k, hz) {
      const v = VOICES[k], n = Math.ceil(v.dur * ac.sampleRate), buf = ac.createBuffer(1, n, ac.sampleRate), out = buf.getChannelData(0);
      const fade = 0.03 * ac.sampleRate;
      for (let i = 0; i < n; i++) out[i] = v.wave(i / ac.sampleRate, hz) * v.level * Math.min(1, (n - i) / fade);
      (bank[k] = bank[k] || []).push({ hz, buf });
    }
    // Three pitches for each voice, so that no note is stretched far.
    const jobs = Object.keys(VOICES).flatMap(k => VOICES[k].one ? [[k, 0]] : [0, 6, 12].map(semi => [k, PT.ROOT * 2 ** (VOICES[k].octave + semi / 12)]));

    function open() {
      // Made at load and still silent: starting audio on the first tap is what makes that tap late.
      ac = new (root.AudioContext || root.webkitAudioContext)({ latencyHint: 'interactive' });
      dry = ac.createGain();
      dry.gain.value = muted ? 0 : 1;
      dry.connect(ac.destination);
      // Only the loops pass the compressor, because it holds sound back for a few ms.
      const squeeze = ac.createDynamicsCompressor();
      loopBus = ac.createGain();
      loopBus.gain.value = 0.5;
      loopBus.connect(squeeze).connect(dry);
      echo = ac.createGain();
      echo.gain.value = 0.3;
      const a = ac.createDelay(1), b = ac.createDelay(1), back = ac.createGain(), dull = ac.createBiquadFilter();
      taps = [a, b];
      setEcho(0.001);
      back.gain.value = 0.42; dull.frequency.value = 1800;
      const side = x => { const p = ac.createStereoPanner(); p.pan.value = x; p.connect(loopBus); return p; };
      echo.connect(dull).connect(a); a.connect(side(-0.6)); a.connect(b); b.connect(side(0.6)); b.connect(back).connect(dull);
      for (const k in VOICES) {
        const p = ac.createStereoPanner();
        buses[k] = k === 'x' ? p : tuned(k, p);
        p.pan.value = VOICES[k].pan;
        p.connect(dry);
        if (k !== 'x') p.connect(echo);
      }
      (function next() { if (jobs.length) { render(...jobs.shift()); setTimeout(next); } })();
    }
    // Two filters in front of a voice: the lower half of the knob dulls it, the upper half lifts its overtones.
    function tuned(k, to) {
      const low = ac.createBiquadFilter(), high = ac.createBiquadFilter();
      high.type = 'highshelf';
      high.frequency.value = PT.ROOT * 2 ** (VOICES[k].octave + 1.5);
      low.connect(high).connect(to);
      low.tune = glide => {
        const v = mix[k], now = ac.currentTime, shut = PT.ROOT * 2 ** VOICES[k].octave * 0.8;
        low.frequency.setTargetAtTime(v < 0.5 ? shut * (16000 / shut) ** (v * 2) : 20000, now, glide);
        high.gain.setTargetAtTime(Math.max(0, v - 0.5) * 26, now, glide);
      };
      low.tune(0.001);
      return low;
    }
    const setEcho = glide => taps.forEach(x => x.delayTime.setTargetAtTime(stepTime() * 1.5, ac.currentTime, glide));
    const wake = () => { if (ac.state !== 'running' && !document.hidden) ac.resume(); };
    // at 0 means now, without any margin.
    function play(k, hz, at = 0, vol = 1, bus = buses) {
      if (muted) return;
      while (!bank[k] && jobs.length) render(...jobs.shift());
      const best = bank[k].reduce((a, b) => Math.abs(Math.log(b.hz / hz)) < Math.abs(Math.log(a.hz / hz)) ? b : a);
      const src = ac.createBufferSource(), g = ac.createGain();
      src.buffer = best.buf;
      if (best.hz) src.playbackRate.value = hz / best.hz;
      g.gain.value = vol;
      src.connect(g).connect(bus[k]);
      src.start(at);
    }
    // n is a scale degree inside the voice's own octave.
    const note = (k, n, at, vol, bus) => play(k, PT.degree(scale(), n + VOICES[k].octave * scale().steps.length), at, vol, bus);
    const later = s => ac.currentTime + s;

    // Steps through the scale, and turns back before it leaves the octave.
    function wander(from, lo = 0, hi = scale().steps.length) {
      const n = from + pickOne([-2, -1, -1, 1, 1, 2]);
      return n < lo ? lo + 1 : n > hi ? hi - 1 : n;
    }
    const chordTone = n => { const c = song.chords[song.bar % 4]; return [c, c + 2, c + 4, c - 3].reduce((a, b) => Math.abs(b - n) < Math.abs(a - n) ? b : a); };
    // The kind sets the voice. A star label answers upwards, a moon downwards, a heart not at all.
    function parcel(p, n, at = 0) {
      const k = PT.KINDS[PT.rules.kindOf(p)], tail = [0, 2, -3][PT.rules.labelOf(p)], t0 = at || ac.currentTime;
      note(k, n, at);
      if (k === 'd') { note(k, n + 1, t0 + 0.11, 0.5); note(k, n + 2, t0 + 0.22, 0.25); }
      if (tail) note(k === 'd' ? 'b' : k, n + tail, t0 + 0.26, 0.45);
    }

    // A song has its own volume, so an old one can fade while the next one starts.
    function newSong(reward) {
      const gain = ac.createGain(), bus = {};
      gain.connect(loopBus);
      gain.connect(echo);
      for (const k in RHYTHM) {
        const p = ac.createStereoPanner();
        p.pan.value = VOICES[k].pan;
        p.connect(gain);
        bus[k] = tuned(k, p);
      }
      return { gain, bus, reward, chords: reward ? reward.chords : CHORDS, kinds: [], step: 0, bar: 0, nextAt: 0, phrase: {}, run: 0 };
    }
    function fade(old, seconds) {
      if (!old || !old.kinds.length) return;
      old.gain.gain.setValueAtTime(1, ac.currentTime);
      old.gain.gain.linearRampToValueAtTime(0, later(seconds));
      fading.push(old);
      old.endAt = later(seconds);
    }
    function schedule() {
      if (ac.state !== 'running' || muted) { for (const x of [song, ...fading]) x.nextAt = 0; return; }
      while (fading.length && fading[0].endAt < ac.currentTime) fading.shift().gain.disconnect();
      for (const x of [song, ...fading]) if (x.kinds.length) compose(x);
    }
    function compose(x) {
      const len = scale().steps.length;
      if (x.nextAt < ac.currentTime) x.nextAt = later(x.nextAt ? 0.05 : x.reward ? 0.9 : 0.6);
      while (x.nextAt < later(AHEAD)) {
        const { step, bar } = x;
        // Eight bars on the same phrases, played A A B A, then new ones.
        if (step === 0 && bar % 8 === 0) for (const k in RHYTHM) x.phrase[k] = [pickOne(RHYTHM[k]), pickOne(RHYTHM[k])];
        const c = x.chords[bar % 4], b = bar % 4 === 2 ? 1 : 0, down = c > 2 ? len : 0, at = x.nextAt + (step % 2 ? 0.02 : 0);
        for (const k of x.kinds) {
          const vol = 0.75 + Math.random() * 0.25;
          if (x.reward && k === 'b') { // the tune, joined by a soft octave from the fifth bar
            for (const [s, n] of x.reward.tune) if (s === step + bar % 2 * 16) {
              note(k, c + n - down, at, vol, x.bus);
              if (bar > 3) note(k, c + n - down + len, at, vol * 0.3, x.bus);
            }
            continue;
          }
          if (!x.phrase[k][b].includes(step) || Math.random() < 0.08) continue;
          if (k === 'p') note(k, step === 0 ? c - down : pickOne([c, c, c + 2, c + 4]) - down, at, vol, x.bus);
          if (k === 't') {
            const n = pickOne([c, c + 2, c + 4]) - down;
            note(k, n, at, vol * 0.8, x.bus);
            if (x.reward) note(k, n + 2, at, vol * 0.5, x.bus);
          }
          if (k === 'd') { x.run = step === x.phrase[k][b][0] ? c : wander(x.run, c - 2, c + 5); note(k, x.run - down, at, vol * 0.7, x.bus); }
          if (k === 'b') note(k, pickOne([c + 2, c + 4, c + 5]), at, vol * 0.7, x.bus);
        }
        x.nextAt += stepTime();
        x.step = (step + 1) % 16;
        if (x.step === 0) x.bar++;
      }
    }
    // Loops while sorting, the reward once the stage is won. Both change over with a fade.
    function sync(leaving) {
      const g = game.state, reward = g.won ? REWARDS[g.level % REWARDS.length] : null;
      if (!song || leaving || song.reward !== reward) {
        fade(song, leaving ? leaving : 1.2);
        song = newSong(reward);
      }
      song.kinds = reward ? Object.keys(RHYTHM) : [...new Set(g.state.done.map(d => PT.KINDS[d.kind]))];
    }
    const line = (k, notes, gap, wait = 0, vol = 1) => notes.forEach((n, i) => note(k, n, i || wait ? later(wait + i * gap) : 0, vol));

    // What each instrument in the studio plays: a swelling chord, plucks, a loop that comes round, first beeps, a strum, a beat.
    function phrase(n, wait = 0) {
      if (n === 0) line('t', [0, 4, 2, 7], 0.22, wait, 0.8);
      if (n === 1) line('p', [0, 2, 4, 5, 4, 7], 0.15, wait, 0.8);
      if (n === 2) line('b', [0, 4, 2, 0, 4, 2, 0, 4], 0.17, wait, 0.7);
      if (n === 3) line('d', [0, 0, 3, 0, 5], 0.2, wait, 0.8);
      if (n === 4) line('t', [0, 2, 4, 7, 9], 0.06, wait, 0.7);
      if (n === 5) { line('p', [0, 0, 0, 0], 0.36, wait, 0.8); line('d', [7, 7, 7], 0.36, wait + 0.18, 0.4); }
    }

    game.on(e => {
      wake();
      const s = game.state.state;
      if (e.type === 'pick') { melody = wander(melody); parcel(e.parcel, melody); }
      if (e.type === 'move') { melody = chordTone(melody); parcel(e.parcel, melody); }
      if (e.type === 'cancel' || e.type === 'undo') note('p', 4, 0, 0.6);
      if (['empty', 'nothing', 'paid', 'nopush', 'nothrow', 'poor'].includes(e.type)) note('p', 0, 0, 0.6);
      if (e.type === 'wrong') play('x', 0);
      if (e.type === 'push') line('p', [5, 4, 3, 1, 0], 0.09, 0, 0.7);
      if (e.type === 'throwOut') line('d', [2, 0], 0.12);
      if (e.type === 'send') line('p', [0, 0], 0.3);
      if (e.type === 'packed') line('b', [0, 2, 4], 0.12, 0.3, 0.7);
      if (e.type === 'bankrupt') line('t', [4, 3, 1, 0], 0.35, 0.3);
      if (e.type === 'scale') line('b', [0, 1, 2, 3, 4, 5], 0.13);
      if (e.type === 'listen') s.slots[e.slot].items.slice().reverse().forEach((p, i) => parcel(p, 0, i ? later(i * 0.8) : 0));
      if (e.type === 'tempo') setEcho(0.2);
      if (e.type === 'arrived') {
        // Three knocks, then the door opens. The times match SCENES in view.js.
        for (const t of [0.32, 0.7, 1.12]) play('p', 110, later(t), 0.9);
        line('b', [0, 2, 4, 5, 7, 9], 0.2, 1.7);
      }
      if (e.type === 'unwrap') {
        // Shake, tape, pop, leap, steps to its place, then its first phrase. Times match SCENES.unwrap in view.js.
        line('p', [0, 0, 0], 0.3, 0.2, 0.5);
        line('d', [4, 5, 6, 7], 0.12, 1.15, 0.4);
        line('b', [0, 4, 7], 0.08, 1.9);
        note('p', 0, later(2.8), 0.8);
        line('d', [0, 2, 0, 2, 0, 2, 0], 0.25, 3.5, 0.35);
        if (e.stays) phrase(e.kind, 6);
      }
      if (e.type === 'jam') phrase(e.kind);
      if (e.type === 'home') line('b', e.on ? [0, 4] : [4, 0], 0.12, 0, 0.6);
      sync(e.type === 'level' ? (e.travel ? 3.4 : 1) : 0);
    });

    // Milliseconds to the next beat of the loops, or one whole beat while they are silent.
    function untilBeat() {
      const beat = 60 / game.state.tempo;
      if (ac.state !== 'running' || muted || !song.kinds.length || !song.nextAt) return beat * 1000;
      let t = song.nextAt + (4 - song.step % 4) % 4 * stepTime() - ac.currentTime;
      while (t > beat * 1.5) t -= beat;
      while (t < beat * 0.5) t += beat;
      return t * 1000;
    }

    open();
    sync(0);
    setInterval(schedule, 80);
    // Any first touch wakes the audio, before the tap itself is handled.
    for (const x of ['pointerdown', 'keydown']) addEventListener(x, wake, { capture: true });
    document.addEventListener('visibilitychange', () => document.hidden ? ac.suspend() : ac.resume());
    return {
      untilBeat,
      // The knobs, all from 0 to 1. 0.5 is the sound as designed.
      tone(k, v) { mix[k] = v; for (const bus of [buses, song.bus, ...fading.map(x => x.bus)]) bus[k].tune(0.03); },
      echo(v) { echo.gain.setTargetAtTime(v * 0.6, ac.currentTime, 0.03); },
      loops(v) { loopBus.gain.setTargetAtTime(v, ac.currentTime, 0.03); },
      get muted() { return muted; },
      mute(on) { muted = on; dry.gain.setTargetAtTime(on ? 0 : 1, ac.currentTime, 0.03); },
      preview(i) { wake(); [0, 1, 2, 3, 4, 5, 6, 7].slice(0, PT.SCALES[i].steps.length + 1).forEach((n, j) => play('b', PT.degree(PT.SCALES[i], n + PT.SCALES[i].steps.length), j ? later(j * 0.17) : 0)); },
      // What the browser reports in ms. Bluetooth speakers add delay that may not show here.
      delay: () => ac.state === 'running' ? Math.round(((ac.outputLatency || 0) + (ac.baseLatency || 0)) * 1000) : null,
    };
  };
})(globalThis);
