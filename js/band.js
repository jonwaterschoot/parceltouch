/* The band in the studio: what the other instruments play along while you play one. No browser calls.
   One takes the lead for two bars, then the next. A rhythm box or a drum machine keeps the beat all the time. With both, they take turns every four bars.
   js/sound.js asks for a bar at a time. The notes are the same keys that you play. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const CHORDS = [0, 3, 4, 2]; // the degree each bar is built on, as kChords in engine/engine.cpp
  const RHYTHM = 5, DRUMS = 6;
  // Per kind, two bars that take turns. A note: sixteenth step 0 to 15, degree above the chord, length 0 to 127.
  const PARTS = [
    [[[0, 0, 80], [8, 4, 70]], [[0, 2, 90]]], // Audrey III: short enough to stay a hum
    [[[0, 0, 60], [3, 2, 60], [6, 4, 60], [10, 2, 60], [12, 5, 60]], [[0, 4, 60], [3, 2, 60], [6, 0, 60], [12, 2, 60]]],
    [[[0, 0, 100]], [[0, 2, 85], [10, 4, 70]]],
    [[[2, 4, 50], [6, 4, 50], [12, 2, 50]], [[2, 2, 50], [10, 4, 50]]],
    [[[0, 0, 105], [10, 0, 80]], [[0, 0, 105]]],
  ];
  // For the rhythm box a degree is one of its seven sounds.
  const BEAT = [[[0, 0, 60], [4, 4, 50], [8, 1, 60], [12, 4, 50], [14, 6, 40]], [[0, 0, 60], [4, 4, 50], [7, 0, 50], [8, 1, 60], [12, 5, 50]]];

  // The drum machine: kick, snare, rimshot, clap, closed and open hi-hat, cowbell.
  const DRUM_BEAT = [[[0, 0, 70], [2, 4, 40], [4, 2, 50], [6, 4, 40], [8, 0, 70], [10, 4, 40], [12, 1, 60], [14, 5, 60]], [[0, 0, 70], [2, 4, 40], [4, 2, 50], [6, 4, 40], [7, 0, 60], [10, 0, 70], [12, 1, 60], [14, 4, 40], [15, 4, 40]]];

  /* kinds: the instruments that play along. size: how many steps the scale has.
     Returns notes as { step, kind, key, octave, length }, in order. */
  PT.bandBar = function (kinds, bar, size) {
    const notes = [], lead = kinds.filter(k => k !== RHYTHM && k !== DRUMS), chord = CHORDS[bar % 4];
    if (lead.length) {
      const kind = lead[(bar >> 1) % lead.length];
      for (const [step, above, length] of PARTS[kind][bar % 2]) {
        let key = chord + above, octave = 1;
        if (key > 6) { key -= size; octave = 2; }
        notes.push({ step, kind, key: Math.min(6, key), octave, length });
      }
    }
    const beats = [[RHYTHM, BEAT], [DRUMS, DRUM_BEAT]].filter(([kind]) => kinds.includes(kind)), [kind, beat] = beats[(bar >> 2) % beats.length] || [];
    if (beat) for (const [step, key, length] of beat[bar % 2]) notes.push({ step, kind, key, octave: 1, length });
    return notes.sort((a, b) => a.step - b.step);
  };
})(globalThis);
