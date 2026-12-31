/* The instruments that come out of the parcels, in what order, and where each one ends up in the studio.
   No browser calls. js/studio.js draws them.
   Places are in studio pixels: x from the middle of the room, y the floor or table top the instrument stands on. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const KINDS = [
    { id: 'audrey', name: 'Audrey III', w: 48, h: 29, out: 'An Audrey III! It was humming all along.' },
    { id: 'touch', name: 'Simple Touch', w: 25, h: 40, out: 'A Simple Touch! It knows its way around parcels.' },
    { id: 'spotykach', name: 'Spotykach', w: 42, h: 26, out: 'A Spotykach! Two loops, one box.' },
    { id: 'kit', name: 'DIY kit', w: 28, h: 19, out: 'A DIY kit! It may take a weekend, and that is fine.' },
    { id: 'guitar', name: 'guitar', w: 20, h: 56, out: 'A guitar! Nobody remembers ordering it.' },
    { id: 'rhythm', name: 'rhythm box', w: 34, h: 16, out: 'A rhythm box! It taps its feet already.' },
    { id: 'drums', name: 'drum machine', w: 44, h: 18, out: 'A drum machine! It fell out of the pinball table.' },
  ];
  const AFTER = [2, 5, 0, 1, 6, 3, 4]; // the order once every kind is there
  // Hooks on the wall for guitars, and columns where the rest stands or stacks up. top is how high a column may get.
  const HOOKS = [222, 243, -152].map(x => [x, 72]);
  const ROOM = [
    [{ x: -66, w: 48, y: 98, top: 36 }, { x: -13, w: 25, y: 98, top: 36 }, { x: 22, w: 42, y: 98, top: 56 }, { x: 36, w: 28, y: 52, top: 33 }], // workbench and shelf
    [{ x: 138, w: 48, y: 98, top: 18 }, { x: 191, w: 25, y: 98, top: 18 }], // table on the right
    [{ x: -226, w: 48, y: 98, top: 18 }, { x: -256, w: 25, y: 98, top: 18 }], // table on the left
  ];
  const kindAt = n => n < KINDS.length ? n : AFTER[(n - KINDS.length) % AFTER.length];

  // An empty column that fits closely comes first, then the lowest pile. Up to 5 pixels may stick out on each side.
  function columnFor(k, high) {
    for (const group of ROOM) {
      const free = c => c.y - c.top - (high.get(c) || 0) >= k.h;
      const empty = group.filter(c => !high.get(c) && c.w >= k.w && free(c)).sort((a, b) => a.w - b.w)[0];
      const pile = group.filter(c => c.w + 10 >= k.w && free(c)).sort((a, b) => (high.get(a) || 0) - (high.get(b) || 0))[0];
      if (empty || pile) return empty || pile;
    }
  }
  const places = [], high = new Map();
  let hooks = 0;
  for (;;) { // the first instrument without a place ends the list
    const kind = kindAt(places.length), k = KINDS[kind];
    if (k.id === 'guitar') {
      if (hooks === HOOKS.length) break;
      const [x, y] = HOOKS[hooks++];
      places.push({ kind, x, y });
      continue;
    }
    const c = columnFor(k, high);
    if (!c) break;
    places.push({ kind, x: Math.round(c.x + (c.w - k.w) / 2), y: c.y - (high.get(c) || 0) });
    high.set(c, (high.get(c) || 0) + k.h);
  }
  // kinds: what there is. kindAt(n): what parcel n holds, from 0. places: where the instruments stand, in the order they came.
  PT.collection = { kinds: KINDS, kindAt, places };
})(globalThis);
