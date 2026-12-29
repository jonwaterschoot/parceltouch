/* Finds a way to finish, for hints and for the level test. Best-first search, so short but not always shortest.
   Returns a list of actions, or null when none turned up within the limit.
   Actions: ['move', from, to] and, only with mixed set, ['send', slot]. */
(function (root) {
  const PT = root.PT = root.PT || {};
  // Rack order does not matter for solving, so sorted racks merge mirrored states.
  const key = s => {
    const racks = [], rest = [s.at];
    for (const x of s.slots) (x.type === 'rack' ? racks : rest).push('!'.repeat(x.boxes.length) + x.items.join());
    return racks.sort().join('|') + '#' + rest.join('|');
  };
  // Rough distance to the end: parcels that sit on something different, and parcels split over racks.
  function distance(s) {
    let h = 0;
    const seen = new Set();
    for (const x of s.slots) {
      if (!x.items.length) continue;
      if (!s.packs) h += x.items.length * 1.5;
      if (x.type === 'stock') { h += x.items.length * 2; continue; }
      if (seen.has(x.items[0])) h += 1;
      seen.add(x.items[0]);
      for (let k = 1; k < x.items.length; k++) if (x.items[k] !== x.items[k - 1]) h += s.route.length ? 0.5 : x.items.length - k + 1;
    }
    return h;
  }
  function actions(s, mixed) {
    const R = PT.rules, out = [], n = s.slots.length;
    // Putting two boxes together costs nothing and frees a rack, so it always comes first.
    const [a, b] = s.slots.flatMap((x, i) => x.boxes.length === 1 ? [i] : []);
    if (b !== undefined) return [['move', a, b]];
    for (let a = 0; a < n; a++) {
      if (mixed && R.canSend(s, a)) out.push(['send', a]);
      if (!R.canPick(s, a)) continue;
      let empty = false;
      for (let b = 0; b < n; b++) {
        if (!R.canMove(s, a, b)) continue;
        if (s.slots[b].type === 'rack' && !s.slots[b].items.length) {
          if (empty || (s.slots[a].type === 'rack' && s.slots[a].items.length === 1)) continue; // same as staying put
          empty = true;
        }
        out.push(['move', a, b]);
      }
    }
    return out;
  }
  PT.solve = function (start, { mixed = false, limit = 6000 } = {}) {
    const R = PT.rules, seen = new Set([key(start)]), buckets = [];
    const add = node => { const f = Math.round(node.g * 0.6 + distance(node.s) * 2); (buckets[f] = buckets[f] || []).push(node); };
    add({ s: R.clone(start), prev: null, act: null, g: 0 });
    for (let count = 0; count < limit; count++) {
      const b = buckets.findIndex(x => x && x.length);
      if (b < 0) return null;
      const node = buckets[b].pop();
      if (R.isWon(node.s)) {
        const path = [];
        for (let p = node; p.prev; p = p.prev) path.push(p.act);
        return Object.assign(path.reverse(), { count });
      }
      for (const act of actions(node.s, mixed)) {
        const s = R.clone(node.s);
        R[act[0]](s, act[1], act[2]);
        const k = key(s);
        if (!seen.has(k)) { seen.add(k); add({ s, prev: node, act, g: node.g + 1 }); }
      }
    }
    return null;
  };
})(globalThis);
