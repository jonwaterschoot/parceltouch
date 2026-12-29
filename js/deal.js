/* Lays out the parcels of a stage anew for each order. No browser calls.
   A layout is one whole number, so an undo, a restart or a save only has to remember that number.
   0 is the layout as written in levels.js. Changing random() or layout() changes the stages in saved games. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const TRIES = 60;
  // Mulberry32: the same whole numbers, from 1 up to 32 bits, for the same seed.
  PT.random = seed => () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, seed | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return (t ^ t >>> 14) >>> 0 || 1;
  };
  // The same parcels in other places, on racks as full as before. The delivery stops change order too.
  PT.layout = function (level, n) {
    if (!n) return level;
    const next = PT.random(n);
    const mix = text => {
      const all = text.match(/../g) || [];
      for (let i = all.length - 1; i > 0; i--) { const j = next() % (i + 1); [all[i], all[j]] = [all[j], all[i]]; }
      return all.join('');
    };
    const all = mix(level.racks.join(''));
    let at = 0;
    return { ...level, racks: level.racks.map(r => all.slice(at, at += r.length)), route: level.route && mix(level.route) };
  };
  // Nothing may be finished, or ready to leave mixed, before the first move.
  const isSorted = s => s.packs && s.slots.some(x => x.type === 'rack' && x.items.length === x.cap
    && x.items.every(p => s.match === 'kind' ? PT.rules.kindOf(p) === PT.rules.kindOf(x.items[0]) : PT.rules.labelOf(p) === PT.rules.labelOf(x.items[0])));
  // Picks a layout that can be finished cleanly in about as many moves as the written one.
  // Two boxes on one rack free another rack, which makes the end easier, so those stages look for a longer one.
  // When none of the tries comes that close, the nearest one will do.
  PT.deal = function (level, next) {
    const moves = n => { const s = PT.rules.create(PT.layout(level, n)); return isSorted(s) ? 0 : PT.solve(s, { limit: 250 })?.length || 0; };
    const goal = moves(0) * (level.vans || level.route ? 1 : 1.1);
    let best = 0, off = Infinity;
    for (let i = 0; i < TRIES && off > goal * 0.2; i++) {
      const n = next(), m = moves(n);
      if (m && Math.abs(m - goal) < off) { best = n; off = Math.abs(m - goal); }
    }
    return best;
  };
})(globalThis);
