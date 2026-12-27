/* Scales for the sounds, in semitones above the root. The first one is free, the others cost cones, the game money, once. */
(function (root) {
  const PT = root.PT = root.PT || {};
  PT.SCALES = [
    { id: 'major-pentatonic', name: 'Major pentatonic', mood: 'open and sunny', price: 0, steps: [0, 2, 4, 7, 9] },
    { id: 'minor-pentatonic', name: 'Minor pentatonic', mood: 'late and bluesy', price: 5, steps: [0, 3, 5, 7, 10] },
    { id: 'dorian', name: 'Dorian', mood: 'cool, a little hopeful', price: 7, steps: [0, 2, 3, 5, 7, 9, 10] },
    { id: 'lydian', name: 'Lydian', mood: 'floating', price: 8, steps: [0, 2, 4, 6, 7, 9, 11] },
    { id: 'hirajoshi', name: 'Hirajoshi', mood: 'sparse and rainy', price: 10, steps: [0, 2, 3, 7, 8] },
    { id: 'phrygian', name: 'Phrygian', mood: 'dark and mossy', price: 10, steps: [0, 1, 3, 5, 7, 8, 10] },
    { id: 'whole-tone', name: 'Whole tone', mood: 'dreaming, no home', price: 12, steps: [0, 2, 4, 6, 8, 10] },
  ];
  PT.ROOT = 146.83; // D3, in Hz
  // Degree 0 is the root. Negative degrees and degrees past the scale continue in the next octave.
  PT.degree = function (scale, n) {
    const len = scale.steps.length, oct = Math.floor(n / len);
    return PT.ROOT * 2 ** ((scale.steps[n - oct * len] + 12 * oct) / 12);
  };
})(globalThis);
