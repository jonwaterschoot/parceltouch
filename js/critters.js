/* The creatures of the bug hunt as SVG text for js/hunt.js and the playground, and as a list of rectangles for a canvas. Uses the heads of js/art.js. */
{
  const PT = globalThis.PT;
  // A creature, 20 by 22: antennae, a head of the game, six legs or five.
  const px = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--${c})"/>`;
  const svg = (w, h, s) => `<svg viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${s}</svg>`;
  const heads = [...PT.KINDS].map(k => { let s = ''; for (let y = 0; y < 15; y++) for (let x = 0; x < 20; x++) { const c = PT.art.head(k, x, y); if (c) s += px(x, y, 1.03, 1.03, c); } return s; });
  const EYES = [...PT.KINDS].map(k => k === 't' || k === 'p' ? 9 : 7), TOP = [...PT.KINDS].map(k => k === 'p' ? 2 : 0);
  // Everything but the head, as [x, y, width, height, colour]. Also for the canvas of js/yard.js.
  function parts(c) {
    const y = EYES[c.kind] + 4, t = TOP[c.kind];
    // Eyes look right, or left. A sleepy one is half closed.
    const lid = c.sleepy ? 2 : 0, to = c.left ? 0 : 2;
    const eyes = c.one ? [[7, y - 1 + lid, 6, 5 - lid, 'l'], ['left' in c ? 8 + to : 9, y + 1, 2, 2, 'd']]
      : [[5, y, 4, 4, 'l'], [11, y + lid, 4, 4 - lid, 'l'], [5 + to, y + 1, 2, 2, 'd'], [11 + to, y + 1 + lid / 2, 2, 2 - lid / 2, 'd']];
    const antennae = c.antennae ? [[8, 11, 3 + t], [6, 13, 2], [5, 14, 1]].flatMap(([a, b, h]) => [a, b].map(x => [x, h > 2 ? 2 : h, 1, h > 2 ? h : 2, 'l'])).concat([[6.5, 2, 2, 1, 'l'], [11.5, 2, 2, 1, 'l'], [3, 0, 3, 2, 'o']], c.bare ? [] : [[14, 0, 3, 2, 'o']]) : [];
    const gap = c.five ? 1 + c.kind : -1;
    return { antennae, eyes, feet: [0, 1, 2, 3, 4, 5].filter(i => i !== gap).map(i => [1 + i * 3 + (i > 2 ? 1 : 0), 19, 2, 3, 'l']) };
  }
  function creature(c) {
    const { antennae, eyes, feet } = parts(c), draw = list => list.map(p => px(...p)).join('');
    return svg(20, 22, draw(antennae) + `<g transform="translate(0 4)">${heads[c.kind]}</g>` + draw(eyes) + `<g class="feet">${draw(feet)}</g>`);
  }
  const typeOf = k => svg(20, 15, heads[k]);
  // A bug and a feature of each file in js/bugs.js, as [creature, the kind of head its place is for].
  const examples = file => [
    [[{ kind: 0, antennae: true }], [{ kind: 0 }]],
    [[{ kind: 1, one: true }], [{ kind: 1, antennae: true }]],
    [[{ kind: 2 }, 1], [{ kind: 2 }, 2]],
    [[{ kind: 3, five: true }], [{ kind: 3 }]],
    [[{ kind: 2, one: true, antennae: true }], [{ kind: 2, one: true }]],
  ][file];
  PT.critters = { creature, typeOf, parts, examples };
}
