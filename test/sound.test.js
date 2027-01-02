/* Runs the browser build of the sound engine without a browser: is it up to date, does every message sound,
   and is silence silent? Run: node test/sound.test.js */
require('../js/scales.js');
require('../js/tape.js');
require('../js/engine-wasm.js');
const { sources } = require('../tools/build-engine.js');
const { PT } = globalThis;
const RATE = 48000, CONTROL = 0xb0, SCALE = 0xc0, TEMPO = 0xe0;
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.error('FAIL ' + what); } };

check(PT.ENGINE.sources === sources(), 'js/engine-wasm.js is older than engine/. Run: npm run engine');

const module_ = new WebAssembly.Module(Buffer.from(PT.ENGINE.wasm, 'base64'));
function start(rate = RATE) {
  const x = new WebAssembly.Instance(module_).exports;
  x.init(rate);
  const say = (a, b) => x.message(CONTROL, a, b);
  function run(seconds, size = 128) {
    let peak = 0, sum = 0, n = 0, finite = true;
    for (let k = Math.ceil(seconds * rate / size); k > 0; k--) {
      const at = x.process(size);
      for (const side of [at, at + 512]) for (const v of new Float32Array(x.memory.buffer, side, size)) {
        if (!Number.isFinite(v)) finite = false;
        peak = Math.max(peak, Math.abs(v)); sum += v * v; n++;
      }
    }
    return { peak, rms: Math.sqrt(sum / n), finite };
  }
  return { x, say, run };
}

// The tape recorder: a WAV file of the right length, and a start and stop without a click.
{
  const piece = new Int16Array(4000).fill(9000);
  PT.fadeTape(piece);
  PT.fadeTape(piece, true);
  check(piece[0] === 0 && piece[3999] === 0 && piece[1999] === 9000, 'the tape fades in and out');
  const tape = [0, 1, 2].map(() => new Int16Array(2000).fill(8000)), part = PT.cutTape(tape, 500, 2500, 100, 1000);
  const all = part.flatMap(p => [...p]);
  check(all.length === 4000 && all[0] === 0 && all[100] === 4000 && all[1000] === 8000 && all.at(-1) === 0, 'a part of the tape, with fades');
  check(tape.every(p => p.every(v => v === 8000)), 'the tape stays whole');
  PT.wav([piece, piece], 44100).arrayBuffer().then(b => {
    const v = new DataView(b), text = (at, n) => String.fromCharCode(...new Uint8Array(b, at, n));
    check(text(0, 4) + text(8, 8) + text(36, 4) === 'RIFFWAVEfmt data' && v.getUint32(4, true) === b.byteLength - 8, 'a WAV file');
    check(v.getUint32(24, true) === 44100 && v.getUint32(40, true) === 16000 && b.byteLength === 16044, 'its rate and length');
    check(v.getInt16(44 + 3998, true) === 9000, 'its sound');
    if (failed) process.exitCode = 1;
  });
}
// The engine and js/scales.js hold the same scales.
{
  const { x } = start();
  PT.SCALES.forEach((s, i) => { for (let n = -9; n < 16; n++) check(Math.abs(x.degree(i, n) / PT.degree(s, n) - 1) < 1e-5, `${s.name}, degree ${n}`); });
}
// Every message that plays something, on its own.
const good = (r, what) => check(r.finite && r.peak > 0.02 && r.peak <= 1, `${what}: peak ${r.peak.toFixed(3)}`);
{
  check(start().run(1).peak === 0, 'nothing plays before the first message');
  const each = (a, from, to, name) => { for (let b = from; b <= to; b++) { const e = start(); e.say(a, b); good(e.run(2.6), `${name} ${b}`); } };
  each(50, 0, 11, 'pick'); each(51, 0, 11, 'place'); each(52, 0, 11, 'listen'); each(53, 0, 11, 'cue'); each(54, 0, 6, 'try scale'); each(55, 0, 6, 'unwrap'); each(55, 127, 127, 'unwrap without a phrase'); each(56, 0, 6, 'studio');
  for (let kind = 0; kind < 7; kind++) for (const notes of [1, 15]) { const e = start(); e.say(57, kind * 16 + notes); good(e.run(4), `riff ${kind}, ${notes} notes`); }
  for (let drum = 0; drum < 7; drum++) for (const hard of [2, 15]) { const e = start(); e.say(58, drum * 16 + hard); good(e.run(0.5), `drum ${drum}, ${hard} of 15`); check(e.run(3).peak < 0.4, `drum ${drum} goes on`); }
  each(42, 16, 20, 'reward');
  for (const bits of [1, 2, 4, 8, 15]) { const e = start(); e.say(42, bits); good(e.run(14), `loops ${bits}`); }
}
// Everything at once, at the ends of the knobs, tempos and sample rates.
for (const rate of [22050, 44100, 48000, 96000, 192000]) for (const [knob, bpm] of [[0, 40], [127, 200]]) {
  const e = start(rate);
  for (const k of [20, 21, 22, 23, 24, 27]) e.say(k, knob);
  e.x.message(TEMPO, bpm & 127, bpm >> 7);
  e.say(42, 15);
  let r = e.run(3);
  for (let i = 0; i < 40; i++) { e.x.message(SCALE, i % 7, 0); e.say(50, i % 12); e.say(53, i % 10); const s = e.run(0.05); r = { finite: r.finite && s.finite, peak: Math.max(r.peak, s.peak) }; }
  good(r, `${rate} Hz, knobs at ${knob}, ${bpm} beats per minute`);
}
// The keys: every one sounds, a short one stops soon, and a long one goes on.
for (let key = 0; key < 56; key++) for (const octave of [0, 1, 2]) {
  if (key % 8 === 7) continue;
  const e = start();
  e.x.message(TEMPO, 200, 1); e.say(20, 0); e.run(0.4); // no echo
  e.x.message(0x90, key, octave); e.x.message(0xa0, key, 127);
  good(e.run(0.3), `key ${key}, octave ${octave}`);
  e.x.message(0x90, key, octave); e.x.message(0xa0, key, 0); e.run(0.7);
  check(e.run(0.2).peak < 0.002, `key ${key}, octave ${octave} goes on after a short tap`);
}
// The four knobs without a game work on every instrument, and never let it clip.
{
  const [BRIGHT, LONG, DRIFT, GRIT] = [30, 31, 32, 33], names = ['tone', 'length', 'drift', 'grit'];
  // Four seconds after one key, mono. What is heard: level, how bright, and how long.
  function hear(instrument, knobs) {
    const e = start(), out = new Float32Array(192000);
    e.say(40, 1); e.say(20, 0);
    for (const [k, v] of knobs) e.say(k, v);
    e.run(0.4);
    e.x.message(0x90, instrument * 8, 1); e.x.message(0xa0, instrument * 8, 80);
    for (let i = 0; i < 1500; i++) out.set(new Float32Array(e.x.memory.buffer, e.x.process(128), 128), i * 128);
    let power = 0, slope = 0, loudest = 0, last = 0;
    out.forEach((v, i) => { power += v * v; if (i) slope += (v - out[i - 1]) ** 2; loudest = Math.max(loudest, Math.abs(v)); });
    out.forEach((v, i) => { if (Math.abs(v) > loudest * 0.05) last = i; });
    return { out, power, bright: Math.sqrt(slope / power), long: last / RATE, loudest };
  }
  for (let i = 0; i < 7; i++) {
    const plain = hear(i, []), at = (k, v) => hear(i, [[k, v]]);
    check(at(BRIGHT, 0).bright < plain.bright * 0.97 && at(BRIGHT, 127).bright > plain.bright * 1.4, `tone does little on instrument ${i}`);
    check(at(LONG, 0).long < plain.long * 0.6 && at(LONG, 127).long > plain.long * 1.4, `length does little on instrument ${i}`);
    const drift = at(DRIFT, 127), grit = at(GRIT, 127);
    check(drift.out.reduce((s, v, n) => s + (v - plain.out[n]) ** 2, 0) > plain.power * 0.2, `drift does little on instrument ${i}`);
    check(grit.bright > plain.bright * 1.5 && grit.power / plain.power > 0.3 && grit.power / plain.power < 4, `grit on instrument ${i}`);
    // A game that takes over gets the clean sound back.
    const e = start();
    for (const k of [BRIGHT, LONG, DRIFT, GRIT]) e.say(k, 127);
    e.say(40, 1); for (const k of [20, 21, 22, 23, 24]) e.say(k, 64); e.run(1);
    const f = start(); f.say(40, 1); f.run(1);
    e.say(50, 0); f.say(50, 0);
    check(Math.abs(e.run(0.5).rms / f.run(0.5).rms - 1) < 0.01, 'the knobs still work after a game takes over');
  }
  // Fast, hard and overlapping, with each knob at its end: below 0.7, where the soft clip starts.
  for (let i = 0; i < 7; i++) for (const knob of [-1, 0, 1, 2, 3]) {
    const e = start();
    e.say(40, 1); e.say(20, 0);
    if (knob >= 0) e.say(30 + knob, 127);
    let peak = 0;
    for (let n = 0; n < 42; n++) { const key = i * 8 + n * 3 % 7; e.x.message(0x90, key, n / 14 | 0); e.x.message(0xa0, key, 127); peak = Math.max(peak, e.run(0.12).peak); }
    check(peak < 0.7, `instrument ${i}, ${names[knob] || 'knobs in the middle'}: peak ${peak.toFixed(2)}`);
  }
  // The loop of the Spotykach goes round while its key is held.
  const e = start();
  e.say(40, 1); e.say(20, 0); e.x.message(0x90, 16, 1); e.x.message(0xd0, 16, 1); e.x.message(0xa0, 16, 20); e.run(8);
  good(e.run(1), 'a held loop');
  e.x.message(0xd0, 16, 0); e.run(0.5);
  check(e.run(0.5).peak < 0.002, 'a loop goes on after its key is let go');
}
// The drums: a harder hit is louder, the closed hi-hat ends the open one, and a wild ball does not clip.
{
  const hit = (e, drum, hard = 15) => e.say(58, drum * 16 + hard);
  const loud = [3, 15].map(hard => { const e = start(); hit(e, 0, hard); return e.run(0.3).peak; });
  check(loud[1] > loud[0] * 3, `soft and hard kick: ${loud.map(v => v.toFixed(2))}`);
  const rings = shut => { const e = start(); e.say(20, 0); hit(e, 5); e.run(0.05); if (shut) hit(e, 4, 1); e.run(0.06); return e.run(0.1).rms; };
  check(rings(true) < rings(false) * 0.4, 'the closed hi-hat leaves the open one ringing');
  const e = start();
  e.say(42, 15);
  let peak = 0;
  for (let i = 0; i < 150; i++) { hit(e, i * 5 % 7); peak = Math.max(peak, e.run(0.06).peak); }
  check(peak < 0.8, `150 fast drums over the loops: peak ${peak.toFixed(2)}`);
}
// The filter and the grit over everything: strong at the ends, open in the middle, and off again with a game.
{
  const [FILTER, DIRT] = [37, 38];
  function loops(knobs, sweep) {
    const e = start(), out = new Float32Array(384000);
    e.say(42, 15);
    for (const [k, v] of knobs) e.say(k, v);
    let peak = 0;
    for (let i = 0; i < 3000; i++) {
      if (sweep) e.say(sweep, i * 5 % 128);
      out.set(new Float32Array(e.x.memory.buffer, e.x.process(128), 128), i * 128);
    }
    let power = 0, slope = 0;
    out.forEach((v, i) => { power += v * v; peak = Math.max(peak, Math.abs(v)); if (i) slope += (v - out[i - 1]) ** 2; });
    return { out, power, bright: Math.sqrt(slope / power), peak };
  }
  const plain = loops([]), dull = loops([[FILTER, 0]]), thin = loops([[FILTER, 127]]), dirty = loops([[DIRT, 127]]), both = loops([[FILTER, 127], [DIRT, 127]]);
  check(dull.bright < plain.bright * 0.7 && thin.bright > plain.bright * 1.5, `filter on the loops: ${dull.bright.toFixed(4)}, ${plain.bright.toFixed(4)}, ${thin.bright.toFixed(4)}`);
  check(dirty.bright > plain.bright * 2 && dirty.power / plain.power > 0.3 && dirty.power / plain.power < 6, `grit on the loops: ${dirty.bright.toFixed(4)}, power ${(dirty.power / plain.power).toFixed(2)}`);
  check(loops([[FILTER, 64], [DIRT, 0]]).out.every((v, i) => v === plain.out[i]), 'the filter in the middle changes the sound');
  check(loops([[FILTER, 0], [DIRT, 127], [40, 3]]).out.every((v, i) => v === plain.out[i]), 'filter and grit stay on after a game takes over');
  for (const r of [dull, thin, dirty, both, loops([], FILTER), loops([[FILTER, 0]], DIRT)]) check(Number.isFinite(r.power) && r.peak > 0.01 && r.peak <= 1, `filter and grit: peak ${r.peak.toFixed(2)}`);
  for (const rate of [22050, 192000]) for (const v of [0, 127]) { const e = start(rate); e.say(42, 15); e.say(FILTER, v); e.say(DIRT, 127); good(e.run(4), `filter ${v} at ${rate} Hz`); }
}
// Sound from outside: silent until it is asked for, through the knobs, tuned by the keys, and off again with a game.
{
  const [BRIGHT, LONG, DRIFT, GRIT, INPUT, EXCITE] = [30, 31, 32, 33, 34, 35];
  // Four beats of a drum with a hiss, or a steady tone. Then a second of silence.
  function hear(messages, keys = [], tone = 0) {
    const e = start(), out = new Float32Array(144000), at = e.x.input();
    e.say(40, 1); e.say(20, 0);
    for (const [k, v] of messages) e.say(k, v);
    for (const k of keys) { e.x.message(0x90, k, 1); e.x.message(0xd0, k, 1); e.x.message(0xa0, k, 64); }
    let seed = 1;
    for (let b = 0; b < 1125; b++) {
      const left = new Float32Array(e.x.memory.buffer, at, 256);
      for (let i = 0; i < 128; i++) {
        const n = b * 128 + i, t = n % 24000 / RATE;
        seed = Math.imul(seed, 1664525) + 1013904223 | 0;
        left[i] = left[i + 128] = n > 96000 ? 0 : tone ? 0.3 * Math.sin(2 * Math.PI * tone * n / RATE) : (0.5 * Math.sin(2 * Math.PI * 60 * t) + 0.2 * seed / 2 ** 31) * Math.exp(-t * 8);
      }
      if (b === 760) for (const k of keys) e.x.message(0xd0, k, 0);
      out.set(new Float32Array(e.x.memory.buffer, e.x.processInput(128), 128), b * 128);
    }
    let power = 0, slope = 0, peak = 0, end = 0;
    out.forEach((v, i) => { power += v * v; if (i) slope += (v - out[i - 1]) ** 2; peak = Math.max(peak, Math.abs(v)); if (i > 139000) end = Math.max(end, Math.abs(v)); });
    return { out, power, peak, end, bright: Math.sqrt(slope / power) };
  }
  const apart = (a, b) => a.out.reduce((s, v, i) => s + (v - b.out[i]) ** 2, 0) / b.power;
  check(hear([]).peak === 0, 'the input is heard before it is turned up');
  const plain = hear([[INPUT, 80]]);
  check(plain.out.every(Number.isFinite) && plain.peak > 0.1 && plain.peak < 0.7, `the input: peak ${plain.peak.toFixed(2)}`);
  check(plain.end < 0.002, 'the input goes on after its sound');
  check(hear([[INPUT, 127]]).peak < 0.75, 'the input at full clips');
  check(hear([[INPUT, 80], [40, 1]]).peak === 0, 'the input goes on after a game takes over');
  const at = (k, v) => hear([[INPUT, 80], [k, v]]);
  check(at(BRIGHT, 0).bright < plain.bright * 0.5 && at(BRIGHT, 127).bright > plain.bright * 1.2, 'tone does little on the input');
  check(at(LONG, 0).power < plain.power * 0.7 && at(LONG, 127).power > plain.power * 1.1, 'length does little on the input');
  check(apart(at(DRIFT, 127), plain) > 0.2, 'drift does little on the input');
  check(apart(at(GRIT, 127), plain) > 0.2, 'grit does little on the input');
  check(apart(at(20, 127), plain) > 0.02, 'echo does little on the input');
  for (const i of [0, 1, 2, 3, 4, 5, 6]) {
    const keys = [i * 8, i * 8 + 2], alone = hear([], keys), shaken = hear([[EXCITE, 127]], keys);
    check(apart(shaken, alone) > 0.05 && shaken.peak < 0.75, `the exciter on instrument ${i}: ${apart(shaken, alone).toFixed(2)}, peak ${shaken.peak.toFixed(2)}`);
    check(shaken.end < 0.02, `the strings of instrument ${i} ring on: ${shaken.end.toFixed(3)}`);
  }
  check(hear([[EXCITE, 127]]).peak === 0, 'the exciter sounds without a key');
  // The first note of the pluck is D3: a tone on it makes the string sing, one beside it hardly does.
  const d = start().x.degree(0, 0), on = hear([[EXCITE, 60]], [8], d), off = hear([[EXCITE, 60]], [8], d * 1.4), none = hear([], [8]);
  check(apart(on, none) > 4 * apart(off, none), 'the strings are out of tune');
}
// Parts: taps and loops can each be silent, and 0 silences what still rings.
{
  const e = start();
  e.say(40, 2); e.say(50, 0);
  check(e.run(0.5).peak === 0, 'a tap sounds while only loops are on');
  e.say(40, 1); e.say(42, 15);
  check(e.run(5).peak === 0, 'loops sound while only taps are on');
  e.say(50, 0); good(e.run(0.2), 'a tap while only taps are on');
  e.say(40, 0); e.run(0.4);
  check(e.run(0.5).peak < 0.0005, 'something sounds with all parts off');
}
// Fast taps over the loops: the compressor keeps the sum below 0.7, where the soft clip starts to colour it.
// With every knob at its end a short peak may pass that, but never comes near full scale.
for (const [knob, most] of [[64, 0.7], [127, 0.9]]) {
  const e = start();
  for (const k of [20, 21, 22, 23, 24, 27]) e.say(k, knob);
  e.say(42, 15);
  let peak = 0;
  for (let i = 0; i < 200; i++) { e.say(51, i * 5 % 12); peak = Math.max(peak, e.run(0.1).peak); }
  check(peak < most, `200 fast taps, knobs at ${knob}: peak ${peak.toFixed(2)}`);
}
// Long low notes on top of each other, in the block size of the Simple Touch. When the compressor pulls the
// level down too fast, every wave gets an edge that crackles. The fourth difference shows edges, not notes.
{
  const e = start(), last = [0, 0, 0, 0, 0];
  let edge = 0;
  for (let i = 0; i < 24; i++) {
    e.x.message(0x90, i % 7, 1); e.x.message(0xa0, i % 7, 127);
    for (let k = 0; k < 200; k++) for (const v of new Float32Array(e.x.memory.buffer, e.x.process(48), 48)) {
      last.unshift(v); last.pop();
      edge = Math.max(edge, Math.abs(last[0] - 4 * last[1] + 6 * last[2] - 4 * last[3] + last[4]));
    }
  }
  check(edge < 0.005, `long notes of the Audrey III crackle: ${edge.toFixed(4)}`);
}
// A held key of the Audrey III goes on evenly, stops after it is let go, and others die out by themselves.
{
  const hold = (e, key, on) => e.x.message(0xd0, key, on);
  for (const octave of [0, 1, 2]) {
    const e = start();
    e.say(20, 0); // no echo
    e.x.message(0x90, 2, octave); hold(e, 2, 1); e.x.message(0xa0, 2, 0);
    e.run(8);
    const levels = [1, 2, 3, 4].map(() => e.run(1).rms);
    check(Math.min(...levels) > 0.02 && Math.max(...levels) / Math.min(...levels) < 1.05, `held key, octave ${octave}: ${levels.map(v => v.toFixed(3))}`);
    hold(e, 2, 0); e.run(1.2);
    check(e.run(0.5).peak < 0.002, `octave ${octave} goes on after the key is let go`);
  }
  const e = start();
  for (let key = 0; key < 7; key++) { e.x.message(0x90, key, 1); hold(e, key, 1); e.x.message(0xa0, key, 127); e.run(0.3); }
  const { peak } = e.run(10);
  check(peak > 0.1 && peak < 0.7, `7 held keys: peak ${peak.toFixed(2)}`);
  for (let key = 0; key < 7; key++) hold(e, key, 0);
  e.run(6);
  check(e.run(0.5).peak < 0.002, 'something goes on after 7 keys are let go');
  const pluck = start();
  pluck.x.message(0x90, 8, 1); hold(pluck, 8, 1); pluck.x.message(0xa0, 8, 127); pluck.run(8);
  check(pluck.run(0.5).peak < 0.002, 'a held pluck goes on');
  const taken = start();
  taken.x.message(0x90, 0, 1); hold(taken, 0, 1); taken.x.message(0xa0, 0, 127); taken.run(4); taken.say(40, 3); taken.run(6);
  check(taken.run(0.5).peak < 0.002, 'a held key goes on after a game takes over');
}
// The tempo is exact, and a second engine falls in step with the first.
{
  const a = start(), b = start();
  for (const e of [a, b]) { e.x.message(TEMPO, 120, 0); e.say(42, 15); }
  a.run(0.6); const from = a.x.beats(); a.run(30);
  check(Math.abs(a.x.beats() - from - 60) <= 1, `${a.x.beats() - from} beats in 30 s at 120 per minute`);
  b.run(30.83); // runs late
  let bar = a.x.bar();
  for (let i = 0; i < 6000; i++) { a.run(0.002); b.run(0.002); if (a.x.bar() !== bar) { bar = a.x.bar(); b.say(43, bar); } }
  const off = Math.abs((a.x.sinceBeat() - b.x.sinceBeat()) / RATE);
  check(Math.min(off, 0.5 - off) < 0.006 && a.x.beat() === b.x.beat() && a.x.bar() === b.x.bar(), `two engines are ${off.toFixed(3)} s apart`);
}
{
  const t = performance.now(), e = start(), ready = performance.now() - t;
  e.x.message(TEMPO, 200 & 127, 1); e.say(42, 16);
  const s = performance.now(); e.run(20);
  console.log(`${(Buffer.from(PT.ENGINE.wasm, 'base64').length / 1024).toFixed(1)} KB, ready in ${ready.toFixed(0)} ms, plays a full reward ${(20000 / (performance.now() - s)).toFixed(0)} times faster than real time`);
}
if (failed) process.exit(1);
console.log('Sound engine: ok');
