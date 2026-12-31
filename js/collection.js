/* The instruments that come out of the parcels, in what order, and where each one ends up in the studio.
   Also what the shop has for that room: PT.DECOR.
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
  // Every time the room grows, a wall moves out on both sides: a table on the right, a hook and a smaller table on the left.
  const START = 11, STEP = 4, SIZES = 3, SIDE = 96; // metres, metres, how often, and pixels on each side. 48 pixels are a metre
  const HALF = 264; // half of the first room, in pixels
  const rightOf = i => HALF + 8 + i * SIDE, leftOf = i => -HALF - (i + 1) * SIDE; // of extension i, from 0: its right table, and its left wall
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
  function fill() { // the first instrument without a place ends the list
    for (;;) {
      const kind = kindAt(places.length), k = KINDS[kind];
      if (k.id === 'guitar') {
        if (hooks === HOOKS.length) return places.length;
        const [x, y] = HOOKS[hooks++];
        places.push({ kind, x, y });
        continue;
      }
      const c = columnFor(k, high);
      if (!c) return places.length;
      places.push({ kind, x: Math.round(c.x + (c.w - k.w) / 2), y: c.y - (high.get(c) || 0) });
      high.set(c, (high.get(c) || 0) + k.h);
    }
  }
  const holds = [fill()]; // instruments that fit, for each size of the room. A bigger room never moves the ones that stand there
  for (let i = 0; i < SIZES; i++) {
    const r = rightOf(i), l = leftOf(i);
    ROOM.push([{ x: r + 4, w: 48, y: 98, top: 18 }, { x: r + 57, w: 25, y: 98, top: 18 }], [{ x: l + 37, w: 48, y: 98, top: 18 }]);
    HOOKS.push([l + 4, 72]);
    holds.push(fill());
  }
  // kinds: what there is. kindAt(n): what parcel n holds, from 0. places: where the instruments stand, in the order they came.
  // holds[size]: how many of those places a room of that size has. The friend's studio is size 0.
  PT.collection = { kinds: KINDS, kindAt, places, holds, SIDE, HALF, rightOf, leftOf, metres: size => START + STEP * size };

  /* Things for your own studio, traded for cones in the shop. One price: bought once, then put out or away for free.
     More prices: it is built in steps, each with its own price, and stays. Of one group only one can be out.
     tint: a colour letter of js/art.js. The ids and prices are in saves, so a price that changes stays valid through was. */
  PT.DECOR = [
    { id: 'room', name: 'Bigger room', prices: [12, 16, 20] },
    { id: 'speakers', name: 'Speakers', prices: [10], text: 'Two towers beside the rug. They move with what you play.' },
    { id: 'sub', name: 'Subwoofer', prices: [8], text: 'Mostly for the floor. Drops feel at home near it.' },
    { id: 'fridge', name: 'Fridge', prices: [8], text: 'Tap it for a look inside. The light really goes out.' },
    { id: 'pinball', name: 'Pinball table', prices: [40], text: 'Three balls and an owl that runs. Your friend already has one.' },
    { id: 'panels', name: 'Soundproofing', prices: [6], text: 'Foam panels for the wall. The neighbours sent a card.' },
    { id: 'paint-moss', name: 'Moss paint', prices: [5], group: 'paint', tint: 'g', text: 'Green walls, as if the garden came in.' },
    { id: 'paint-brick', name: 'Brick paint', prices: [5], group: 'paint', tint: 'h', text: 'A warm dark red. It took two coats.' },
    { id: 'paint-ochre', name: 'Ochre paint', prices: [5], group: 'paint', tint: 'o', text: 'The colour of lamplight, also when it is off.' },
    { id: 'carpet-moss', name: 'Moss carpet', prices: [6], group: 'carpet', text: 'Long hair, soft, and it needs water.' },
    { id: 'carpet-brain', name: 'Brain carpet', prices: [6], group: 'carpet', text: 'Handy when a melody slips your mind.' },
    { id: 'carpet-keys', name: 'Piano carpet', prices: [6], group: 'carpet', text: 'Two octaves for your feet. It stays silent.' },
    { id: 'carpet-check', name: 'Checkered carpet', prices: [6], group: 'carpet', text: 'Black and cream squares. Nobody has won yet.' },
  ];
})(globalThis);
