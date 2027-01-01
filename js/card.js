/* The share card: a pixel picture of a title, for Discord and friends. No browser calls: the server draws it too.
   Change the colours and the owl together with js/art.js. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const W = 240, H = 126, SCALE = 4;
  const COLOURS = { d: '#12130f', l: '#f3ead6', h: '#e2382f', g: '#7f9a2e', p: '#f0a9a4', o: '#e0782a', b: '#8f9180', m: '#454d2b', n: '#25291a' };
  const KEYS = Object.keys(COLOURS);
  const OWL = ['l.........l', 'll.l...l.ll', '.lllllllll.', '.ldddldddl.', '.ldldldldl.', '.ldddldddl.', '.llllolllll', 'lllllllllll', 'll.ldldl.ll', 'l.lllllll.l', '..lllllll..', '...o...o...', '..bbbdbbb..', '..bbbdbbb..', '..bbbbbbb..'];
  // Letters of 5 by 7, one number per column, the lowest bit on top.
  const FONT = {
    A: '7e1111117e', B: '7f49494936', C: '3e41414122', D: '7f4141221c', E: '7f49494941', F: '7f09090901', G: '3e4149497a', H: '7f0808087f', I: '00417f4100', J: '2040413f01',
    K: '7f08142241', L: '7f40404040', M: '7f020c027f', N: '7f0408107f', O: '3e4141413e', P: '7f09090906', Q: '3e4151215e', R: '7f09192946', S: '4649494931', T: '01017f0101',
    U: '3f4040403f', V: '1f2040201f', W: '3f4038403f', X: '6314081463', Y: '0708700807', Z: '6151494543',
    0: '3e5149453e', 1: '00427f4000', 2: '4261514946', 3: '2141454b31', 4: '1814127f10', 5: '2745454539', 6: '3c4a494930', 7: '0171090503', 8: '3649494936', 9: '064949291e',
    '.': '0060600000', ',': '0050300000', '-': '0808080808', _: '4040404040', ' ': '0000000000',
  };
  const flat = text => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').replace(/ø/gi, 'o').replace(/ł/gi, 'l').replace(/æ/gi, 'ae').toUpperCase();
  const widthOf = (text, s) => text.length * 6 * s - s;

  // A picture of w by h with the night garden and the owl on top. r draws a block, write a text around the middle x.
  function scene(w, h) {
    const px = new Uint8Array(w * h);
    const r = (x, y, wide, high, k) => { const c = KEYS.indexOf(k); for (let j = Math.max(0, y); j < Math.min(h, y + high); j++) px.fill(c, j * w + Math.max(0, x), j * w + Math.min(w, x + wide)); };
    const write = (text, middle, y, s, k) => {
      const all = flat(text);
      let x = Math.round(middle - widthOf(all, s) / 2);
      for (const c of all) { const f = FONT[c]; for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) if (parseInt(f.substr(i * 2, 2), 16) >> j & 1) r(x + i * s, y + j * s, s, s, k); x += 6 * s; }
    };
    const pine = (x, y, high, k) => { for (let j = 0; j < high; j++) { const wide = 1 + Math.floor(j * 0.36); r(x - wide, y - high + j, wide * 2, 1, j % 4 === 3 ? 'n' : k); } r(x - 1, y, 2, 3, 'b'); };
    const pines = Math.floor(w / 22) + 1, ox = Math.round((w - 44) / 2), oy = 4;
    r(0, 0, w, h, 'd');
    for (let i = 0; i < 26 * w / W; i++) r((i * 53) % w, (i * 37) % 60 + 4, 1, 1, i % 3 ? 'o' : 'l');
    for (let x = 0; x < w; x++) { const high = Math.round(16 + 7 * Math.sin(x / 23) + 4 * Math.sin(x / 9)); r(x, 62 - high, 1, high, 'n'); }
    for (let i = 0; i < pines; i++) if (Math.abs(10 + i * 22 - w / 2) > 30) pine(10 + i * 22, 58, 20 + i * 11 % 15, i % 3 ? 'g' : 'm');
    r(0, 60, w, 4, 'm'); r(0, 64, w, h - 64, 'd');
    // The owl on its parcel, with the badge.
    OWL.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') r(ox + x * 4, oy + y * 4, 4, 4, c); }));
    r(ox + 17, oy + 32, 10, 8, 'o'); r(ox + 18, oy + 33, 8, 6, 'h'); r(ox + 20, oy + 35, 4, 1, 'l');
    for (const [x, y, wide, high] of [[0, 0, w, 2], [0, h - 2, w, 2], [0, 0, 2, h], [w - 2, 0, 2, h]]) r(x, y, wide, high, 'l');
    return { r, write, card: { w, h, px } };
  }
  const drawn = name => [...flat(name)].every(c => FONT[c]);

  // title, name and line are drawn below each other. A name with letters the font has not is left out: the text beside the card has it.
  PT.card = function ({ title, name, line }) {
    const { write, card } = scene(W, H);
    write(title, W / 2, 72, 1, 'p');
    if (drawn(name)) write(name, W / 2, 85, 2, 'l');
    write(line, W / 2, 108, 1, 'g');
    return card;
  };

  // One card for several titles: two beside each other, and the last one in the middle when it is alone.
  // There is room for 28 letters, so a title goes without "of the week".
  PT.cardOfAll = function (heading, titles) {
    const w = 360, { write, card } = scene(w, 92 + Math.ceil(titles.length / 2) * 42);
    write(heading, w / 2, 71, 2, 'l');
    titles.forEach(({ title, name, line }, i) => {
      const x = i % 2 ? 268 : i === titles.length - 1 ? w / 2 : 92, y = 96 + (i >> 1) * 42;
      write(title, x, y, 1, 'p');
      if (drawn(name)) write(name, x, y + 11, 1, 'l');
      write(line, x, y + 22, 1, 'g');
    });
    return card;
  };

  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? n >>> 1 ^ 0xedb88320 : n >>> 1; return n >>> 0; });
  // A PNG file, 4 bits per pixel. Gives a promise of a Uint8Array.
  PT.cardPng = async function (card) {
    const w = card.w * SCALE, h = card.h * SCALE, line = w / 2 + 1, raw = new Uint8Array(line * h);
    // Filter 2 stores the difference with the row above, so three of every four rows are zeros.
    for (let y = 0; y < card.h; y++) {
      const at = y * SCALE * line;
      for (let i = 1; i < line; i++) { const x = (i - 1) * 2 / SCALE | 0, c = card.px[y * card.w + x], up = y ? card.px[(y - 1) * card.w + x] : 0; raw[at + i] = c * 17 - up * 17; }
      for (let k = 0; k < SCALE; k++) raw[at + k * line] = 2;
    }
    const data = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
    const head = new Uint8Array(13), v = new DataView(head.buffer);
    v.setUint32(0, w); v.setUint32(4, h); head.set([4, 3, 0, 0, 0], 8);
    const palette = Uint8Array.from(KEYS.flatMap(k => [1, 3, 5].map(i => parseInt(COLOURS[k].substr(i, 2), 16))));
    const chunk = (type, body) => {
      const out = new Uint8Array(body.length + 12), d = new DataView(out.buffer);
      d.setUint32(0, body.length);
      out.set([...type].map(c => c.charCodeAt(0)), 4);
      out.set(body, 8);
      let crc = ~0;
      for (let i = 4; i < body.length + 8; i++) crc = CRC[(crc ^ out[i]) & 255] ^ crc >>> 8;
      d.setUint32(body.length + 8, ~crc);
      return out;
    };
    return new Uint8Array(await new Blob([Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk('IHDR', head), chunk('PLTE', palette), chunk('IDAT', data), chunk('IEND', new Uint8Array(0))]).arrayBuffer());
  };
  PT.CARD_COLOURS = COLOURS;
})(globalThis);
