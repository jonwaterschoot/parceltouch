/* Draws the Simple Touch of js/board.js as img/drawing.svg, for the Simple Touch library. Run after a change to the board: npm run panel
   Each pad, knob, fader and switch is a group named after its control. The names are in SPEC.md of simple-touch-labels, "Own drawing". */
const fs = require('node:fs'), path = require('node:path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'img/drawing.svg');

// Neither file draws on the page while it loads, but art.js makes a canvas.
globalThis.document = { createElement: () => ({}) };
(0, eval)(fs.readFileSync(path.join(ROOT, 'js/art.js'), 'utf8'));
(0, eval)(fs.readFileSync(path.join(ROOT, 'js/board.js'), 'utf8'));

const board = PT.board, { colours } = PT.art, { W, H } = board;
const all = { knobs: board.knobs, faders: board.faders, switches: board.switches };
const AWAY = { at: [-99, -99], turn: 0 }; // a switch outside the picture
const pads = state => Array(12).fill(state), pots = value => Array(8).fill(value);

// Draws the board with only the given controls. Returns one colour per pixel, null where nothing was drawn.
function shot(controls = {}, state = {}) {
  const pixels = Array(W * H).fill(null);
  const context = {
    fillStyle: '',
    fillRect(x, y, w, h) {
      for (let j = Math.max(0, y); j < Math.min(H, y + h); j++)
        for (let i = Math.max(0, x); i < Math.min(W, x + w); i++) pixels[j * W + i] = this.fillStyle;
    },
  };
  Object.assign(board, { knobs: [], faders: [], switches: [] }, controls);
  board.draw({ getContext: () => context }, { pads: pads('idle'), pots: pots(0.5), switches: [1, 1], on: false, ...state });
  Object.assign(board, all);
  return pixels;
}

const pick = (pixels, keep) => pixels.map((c, i) => keep(c, i % W, Math.floor(i / W)) ? c : null);
const bare = shot(), changed = pixels => pixels.map((c, i) => c === bare[i] ? null : c);

// Pixels of one colour next to each other become one run, and each colour one path.
function group(id, pixels) {
  const runs = {};
  for (let y = 0; y < H; y++) for (let x = 0; x < W;) {
    const c = pixels[y * W + x];
    let n = 1;
    while (x + n < W && pixels[y * W + x + n] === c) n++;
    if (c) (runs[c] ||= []).push(`M${x} ${y}h${n}v1h-${n}z`);
    x += n;
  }
  return `<g id="${id}">${Object.entries(runs).map(([c, d]) => `<path fill="${c}" d="${d.join('')}"/>`).join('')}</g>`;
}

// The device's outline, GAP pixels away from the board. The library cuts off what is more than 2 pixels away. The pages draw theirs in style.css and standalone.css.
const GAP = 1, L = -GAP - 1, w = W + 2 * GAP, h = H + 2 * GAP; // w and h: inside the outline
const outline = `<path fill="${colours.d}" d="M${L + 1} ${L + 1}h${w}v${h}h-${w}z"/>`
  + `<path fill="${colours.m}" d="M${L + 1} ${L}h${w}v1h-${w}zM${L + 1} ${L + h + 1}h${w}v1h-${w}zM${L} ${L + 1}h1v${h}h-1zM${L + w + 1} ${L + 1}h1v${h}h-1z"/>`;

// The name and two creatures of the game, on the free part of the plate between the audio jacks and the curve.
const LETTERS = {
  P: ['###.', '#..#', '###.', '#...', '#...'], A: ['.##.', '#..#', '####', '#..#', '#..#'], R: ['###.', '#..#', '###.', '#.#.', '#..#'],
  C: ['.###', '#...', '#...', '#...', '.###'], E: ['####', '#...', '###.', '#...', '####'], L: ['#...', '#...', '#...', '#...', '####'],
  T: ['###.', '.#..', '.#..', '.#..', '.#..'], O: ['.##.', '#..#', '#..#', '#..#', '.##.'], U: ['#..#', '#..#', '#..#', '#..#', '.##.'],
  H: ['#..#', '#..#', '####', '#..#', '#..#'],
};
const word = (text, left, top) => `<path fill="${colours.l}" d="${[...text].flatMap((letter, n) => LETTERS[letter].flatMap((row, y) =>
  [...row].map((dot, x) => dot === '#' ? `M${left + n * 5 + x} ${top + y}h1v1h-1z` : ''))).join('')}"/>`;
const sprite = (svg, x, y) => `<g transform="translate(${x} ${y})">${svg.replace(/^<svg[^>]*>|<\/svg>$/g, '').replace(/var\(--(\w)\)/g, (_, c) => colours[c]).replaceAll('height="1.03"', 'height="1"')}</g>`;
const artwork = sprite(PT.art.courier, 20, 16) + sprite(PT.art.crew[0], 34, 20) + word('PARCEL', 20, 32) + word('TOUCH', 20, 38);

const base = group('BASE', pick(bare, (c, x, y) => board.padAt(x, y) < 0));
const parts = [base.replace('>', '>' + outline).replace(/<\/g>$/, artwork + '</g>')];

const hit = shot({}, { pads: pads('hit') });
for (let n = 0; n < 12; n++) {
  const id = 'P' + String(n).padStart(2, '0'), own = (c, x, y) => board.padAt(x, y) === n;
  parts.push(group(id, pick(bare, own)), group(id + '_on', pick(hit, own)));
}

all.knobs.forEach((knob, i) => {
  const pixels = changed(shot({ knobs: [knob] })), pointer = c => c === colours.d;
  parts.push(group(`S3${i}`, pixels.map(c => pointer(c) ? colours.b : c)), group(`S3${i}_pointer`, pick(pixels, pointer)));
});

all.faders.forEach((fader, i) => {
  const id = `S3${6 + i}`, middle = (fader[1] + fader[2]) / 2;
  const top = changed(shot({ faders: [fader] }, { pots: pots(1) })); // leaves the middle of the track free
  parts.push(group(id, pick(top, c => c === colours.m)));
  parts.push(group(id + '_cap', pick(changed(shot({ faders: [fader] })), (c, x, y) => Math.abs(y + 0.5 - middle) < 3.6)));
});

[['S09_S10', ['left', 'centre', 'right']], ['S07_S08', ['up', 'centre', 'down']]].forEach(([id, positions], i) => {
  const switches = i ? [AWAY, all.switches[1]] : [all.switches[0]];
  positions.forEach((name, v) => parts.push(group(`${id}_${name}`, changed(shot({ switches }, { switches: [v, v] })))));
});

const led = (c, x, y) => x > 86 && x < 90 && y > 24 && y < 28;
parts.push(group('LED', pick(bare.map(() => colours.m), led)), group('LED_on', changed(shot({}, { on: true }))));

// The transform puts the board on the 1080 × 1598.24 artboard of the library.
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1598.24" shape-rendering="crispEdges">
<g transform="translate(93.67 97.61) scale(8.94)">
${parts.join('\n')}
</g>
</svg>
`);
console.log('Wrote ' + path.relative(ROOT, OUT));
