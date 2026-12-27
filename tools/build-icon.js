/* Draws the owl of the site icon and writes favicon.ico. Run after a change to this file or the colours in js/art.js: npm run icon
   A browser tab shows 16 pixels, too few for the large drawing, so that size has its own. 48 pixels is the small one three times as large. */
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const ROOT = path.join(__dirname, '..');

// art.js does not draw on the page while it loads, but makes a canvas.
globalThis.document = { createElement: () => ({}) };
(0, eval)(fs.readFileSync(path.join(ROOT, 'js/art.js'), 'utf8'));
const { colours } = PT.art;

// The left half, 7 by 14. Colour letters as in js/art.js.
const HALF = ['l......', 'll.....', 'llll.ll', 'lllllll', 'lddddll', 'ddllddl', 'ddllddl', 'lddddlo', 'llllllo', 'bllllll', 'lblblll', 'llblblb', '.llllll', '..lllll'];
const small = HALF.map(row => row + [...row].reverse().join(''));

// 30 by 30, a = distance to the nearest side.
const large = Array.from({ length: 30 }, (_, y) => Array.from({ length: 30 }, (_, x) => {
  const a = Math.min(x, 29 - x), eye = Math.hypot(a - 7.5, y - 11.5);
  const ear = a <= 3 + y * 1.4 && a >= y * .12 - .2, brow = y >= 4 && a >= 13 - (y - 4) * 3;
  if (y < 7 && !ear && !brow || y > 21 && a < (y - 21) ** 2 * .11) return '.';
  if (eye < 6.4) return eye < 2.2 ? 'l' : eye < 5.2 ? 'd' : 'b';
  if (a > 12 && y > 13 && y < 20 && 14.6 - a < (20 - y) * .45) return 'o';
  return y > 20 && y < 28 && y % 3 == 0 && (x + y % 2 * 3) % 6 < 2 ? 'b' : 'l';
}).join(''));

// Adds a dark edge of one pixel, so the owl shows on light and dark tabs. Empty is see-through.
function edge(rows) {
  const size = rows.length + 2, at = (x, y) => (rows[y - 1]?.[x - 1] ?? '.').replace('.', '');
  return Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) =>
    at(x, y) || (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1) ? 'd' : '')));
}

function png(grid, scale) {
  const size = grid.length * scale, line = size * 4 + 1, raw = Buffer.alloc(line * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const c = grid[y / scale | 0][x / scale | 0];
    if (c) raw.write(colours[c].slice(1) + 'ff', y * line + 1 + x * 4, 'hex');
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length);
    body.copy(out, 4);
    out.writeUInt32BE(crc(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 6], 8); // 8 bits, RGBA
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function crc(bytes) { // zlib.crc32 needs Node 22
  let c = ~0;
  for (const b of bytes) { c ^= b; for (let i = 0; i < 8; i++) c = c >>> 1 ^ (c & 1 ? 0xEDB88320 : 0); }
  return ~c >>> 0;
}

const images = [[16, png(edge(small), 1)], [32, png(edge(large), 1)], [48, png(edge(small), 3)]];
const header = Buffer.alloc(6 + 16 * images.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(images.length, 4);
let offset = header.length;
images.forEach(([size, data], i) => {
  const at = 6 + 16 * i;
  header.set([size, size], at);
  header.writeUInt16LE(1, at + 4);
  header.writeUInt16LE(32, at + 6);
  header.writeUInt32LE(data.length, at + 8);
  header.writeUInt32LE(offset, at + 12);
  offset += data.length;
});
fs.writeFileSync(path.join(ROOT, 'favicon.ico'), Buffer.concat([header, ...images.map(i => i[1])]));
console.log('favicon.ico: ' + images.map(i => i[0]).join(', ') + ' pixels');
