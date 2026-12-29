/* The creatures of the bug hunt as SVG text, for js/hunt.js and the playground. Uses the heads of js/art.js. */
{
  const PT = globalThis.PT;
  // A creature, 20 by 22: antennae, a head of the game, six legs or five.
  const px = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--${c})"/>`;
  const svg = (w, h, s) => `<svg viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${s}</svg>`;
  const heads = [...PT.KINDS].map(k => { let s = ''; for (let y = 0; y < 15; y++) for (let x = 0; x < 20; x++) { const c = PT.art.head(k, x, y); if (c) s += px(x, y, 1.03, 1.03, c); } return s; });
  const EYES = [...PT.KINDS].map(k => k === 't' || k === 'p' ? 9 : 7), TOP = [...PT.KINDS].map(k => k === 'p' ? 2 : 0);
  function creature(c) {
    const y = EYES[c.kind] + 4, t = TOP[c.kind];
    // Eyes look right, or left. A sleepy one is half closed.
    const lid = c.sleepy ? 2 : 0, to = c.left ? 0 : 2;
    const eyes = c.one ? px(7, y - 1 + lid, 6, 5 - lid, 'l') + px('left' in c ? 8 + to : 9, y + 1, 2, 2, 'd')
      : px(5, y, 4, 4, 'l') + px(11, y + lid, 4, 4 - lid, 'l') + px(5 + to, y + 1, 2, 2, 'd') + px(11 + to, y + 1 + lid / 2, 2, 2 - lid / 2, 'd');
    const antennae = c.antennae ? [[8, 11, 3 + t], [6, 13, 2], [5, 14, 1]].map(([a, b, h]) => px(a, h > 2 ? 2 : h, 1, h > 2 ? h : 2, 'l') + px(b, h > 2 ? 2 : h, 1, h > 2 ? h : 2, 'l')).join('') + px(6.5, 2, 2, 1, 'l') + px(11.5, 2, 2, 1, 'l') + px(3, 0, 3, 2, 'o') + (c.bare ? '' : px(14, 0, 3, 2, 'o')) : '';
    const gap = c.five ? 1 + c.kind : -1;
    const feet = [0, 1, 2, 3, 4, 5].map(i => i === gap ? '' : px(1 + i * 3 + (i > 2 ? 1 : 0), 19, 2, 3, 'l')).join('');
    return svg(20, 22, antennae + `<g transform="translate(0 4)">${heads[c.kind]}</g>` + eyes + `<g class="feet">${feet}</g>`);
  }
  const typeOf = k => svg(20, 15, heads[k]);
  PT.critters = { creature, typeOf };
}
