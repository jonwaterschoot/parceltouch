/* Lays out the parcels of a stage anew for each order. No browser calls.
   A layout is one whole number, so an undo, a restart or a save only has to remember that number.
   0 is the layout as written in levels.js. Changing random() or layout() changes the stages in saved games.
   A stage that changed keeps its old self in was: numbers below CHANGED are layouts of that one, from old saves and orders. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const CHANGED = 2 ** 32;
  const TRIES = 40; // layouts to look at
  const RUNS = 16; // careless games to try on each
  const NEAR = 0.07; // close enough to the ease that is asked for
  PT.LAST_DEAL = 2 * CHANGED - 1;
  PT.written = level => level.was ? CHANGED : 0;
  // Mulberry32: the same whole numbers, from 1 up to 32 bits, for the same seed.
  PT.random = seed => () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, seed | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return (t ^ t >>> 14) >>> 0 || 1;
  };
  // The same parcels in other places, on racks as full as before. The delivery stops and the vehicles change order too.
  PT.layout = function (level, n) {
    if (level.was) {
      if (n < CHANGED) level = { ...level, ...level.was };
      else n -= CHANGED;
    }
    if (!n) return level;
    const next = PT.random(n);
    const mix = text => {
      const all = text.match(/../g) || [];
      for (let i = all.length - 1; i > 0; i--) { const j = next() % (i + 1); [all[i], all[j]] = [all[j], all[i]]; }
      return all.join('');
    };
    const deal = texts => { const all = mix(texts.join('')); let at = 0; return texts.map(t => all.slice(at, at += t.length)); };
    const racks = deal(level.racks), route = level.route && mix(level.route);
    const lines = level.caps && deal(level.vans.map(v => v.line));
    return { ...level, racks, route, vans: lines ? lines.map(line => ({ line })) : level.vans };
  };
  // Nothing may be finished, or ready to leave mixed, before the first move.
  const isSorted = s => s.packs && s.slots.some(x => x.type === 'rack' && x.items.length === x.cap
    && x.items.every(p => s.match === 'kind' ? PT.rules.kindOf(p) === PT.rules.kindOf(x.items[0]) : PT.rules.labelOf(p) === PT.rules.labelOf(x.items[0])));

  // One game by a player who stacks what belongs together and digs for what is wanted, but never plans ahead.
  // True when that ends well, false when it gets stuck or goes on and on.
  const MOST = 150;
  function careless(start, next) {
    const R = PT.rules, seen = new Set(), text = s => s.slots.map(x => x.items.join() + '!'.repeat(x.boxes.length)).join('|');
    let s = R.clone(start), last = text(s);
    seen.add(last);
    for (let n = 0; n < MOST; n++) {
      if (R.isWon(s)) return true;
      const wanted = p => s.route[s.at] === p || s.slots.some(x => x.line?.[0]?.parcel === p);
      let dig = -1, depth = 99;
      if (s.route.length || s.slots.some(x => x.line)) s.slots.forEach((x, i) => {
        if (x.type === 'rack') x.items.forEach((p, k) => { const d = x.items.length - 1 - k; if (d < depth && wanted(p)) { depth = d; dig = i; } });
      });
      const moves = [];
      s.slots.forEach((x, a) => {
        if (x.type !== 'rack' || !R.canPick(s, a)) return;
        const p = x.items.at(-1), pure = x.items.every(q => q === p);
        s.slots.forEach((y, b) => {
          if (!R.canMove(s, a, b)) return;
          let w; // how likely this move is
          if (x.boxes.length || y.type === 'route' || y.line) w = 100000;
          else if (y.type === 'van') w = y.items.every(q => q === p) ? 50000 : 0;
          else {
            if (!y.items.length) w = pure ? 0 : 300;
            else if (y.items.every(q => q === p)) w = pure && x.items.length > y.items.length ? 0 : 20000;
            else w = y.items.at(-1) === p ? 3000 : s.packs ? 200 : 1000;
            if (dig >= 0 && a !== dig) w = w / 20 | 0;
            if (b === dig) w = w / 50 | 0;
          }
          if (w) moves.push({ a, b, w });
        });
      });
      // Never back to how the racks were before.
      let went = false;
      while (moves.length && !went) {
        let at = next() % moves.reduce((t, m) => t + m.w, 0), i = 0;
        while (at >= moves[i].w) at -= moves[i++].w;
        const [m] = moves.splice(i, 1), t = R.clone(s);
        R.move(t, m.a, m.b);
        last = text(t);
        if (seen.has(last)) continue;
        seen.add(last);
        s = t;
        went = true;
      }
      if (!went) return false;
    }
    return false;
  }
  // The share of careless games that end well, from 0 to 1: the lower, the harder the layout.
  PT.easeOf = function (level, n, runs = RUNS) {
    const s = PT.rules.create(PT.layout(level, n)), next = PT.random(n % CHANGED + 1);
    let won = 0;
    for (let i = 0; i < runs; i++) if (careless(s, next)) won++;
    return won / runs;
  };
  // Picks a layout that can be finished cleanly and is about as easy as level.ease says.
  // far: 0 in the first order to 1 when they are at their hardest. When none of the tries comes close, the nearest one will do.
  PT.deal = function (level, next, far = 0) {
    const goal = level.ease[0] + (level.ease[1] - level.ease[0]) * far, first = PT.written(level);
    const short = PT.solve(PT.rules.create(PT.layout(level, first))).length * 0.8; // easy, but still something to do
    let best = first, off = Infinity;
    for (let i = 0; i < TRIES && off > NEAR; i++) {
      const n = first + next(), s = PT.rules.create(PT.layout(level, n));
      if (isSorted(s)) continue;
      const miss = Math.abs(PT.easeOf(level, n) - goal);
      if (miss < off && PT.solve(s, { limit: 400 })?.length >= short) { best = n; off = miss; }
    }
    return best;
  };
})(globalThis);
