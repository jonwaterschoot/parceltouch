/* What a finished order is worth on the leaderboard. No browser calls: the game shows it, and server/worker.mjs plays
   the order again to check it. A change here, in rules.js, deal.js or levels.js needs a new deploy of the server. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const MOST = 3000; // actions in one stage

  // The score of an order, at most 1000: per stage 100 for being on time, 60 for moves and 40 for clean loads.
  // A stage in which the creatures helped gives nothing. No time: a browser can say anything about that.
  const ON_TIME = 100, MOVES = 60, LOADS = 40, SLIP = 25; // SLIP: for each day late, and for each parcel thrown out
  // Moves are full up to the usual number for that stage, and gone at twice that. A hint counts as one more move.
  const forMoves = (moves, usual) => MOVES * Math.max(0, Math.min(1, 2 - moves / usual));

  // deals: the layout number of each stage. log: the actions that finished each stage. Both may come from anyone.
  // parcels: in clean loads, from before the creatures took over. profit: cones earned minus cones thrown out.
  // What was spent on scales does not count. null: not a finished order.
  // score is made of parts: days, moves and loads. moves and usual are of the stages that the player sorted alone.
  // hints: how many in each stage. Like the help of the creatures, they are what the browser says.
  PT.scoreOrder = function (levels, deals, log, hints = []) {
    const R = PT.rules;
    if (!Array.isArray(deals) || !Array.isArray(log) || deals.length !== levels.length || log.length !== levels.length) return null;
    let parcels = 0, carry, moves = 0, usual = 0;
    const parts = { days: 0, moves: 0, loads: 0 };
    for (let n = 0; n < levels.length; n++) {
      const deal = deals[n], acts = log[n];
      if (!Number.isInteger(deal) || deal < 0 || deal > PT.LAST_DEAL || !Array.isArray(acts) || acts.length > MOST) return null;
      const l = PT.layout(levels[n], deal), s = R.create(l, carry), late = s.delay;
      let thrown = 0;
      const size = d => l.route ? 1 : l.caps ? l.caps[PT.KINDS[d.kind]] : l.vans ? l.vans.find(v => v.kind === PT.KINDS[d.kind]).cap : l.height;
      for (const a of acts) {
        if (Array.isArray(a) && a[0] === 'help') { R.help(s); continue; }
        if (!R.canDo(s, a)) return null;
        const before = s.done.length;
        R[a[0]](s, a[1], a[2]);
        if (a[0] === 'throwOut') thrown++;
        if (!s.helped) for (const d of s.done.slice(before)) if (d.clean) parcels += size(d);
      }
      if (!R.isWon(s)) return null;
      if (!s.helped) {
        const count = acts.length + (Number.isInteger(hints?.[n]) && hints[n] > 0 ? hints[n] : 0);
        moves += count; usual += l.moves;
        parts.days += Math.max(0, ON_TIME - SLIP * (s.delay - late + thrown));
        parts.moves += forMoves(count, l.moves);
        parts.loads += LOADS * s.done.filter(d => d.clean).length / s.done.length;
      }
      carry = { money: s.money, delay: s.delay };
    }
    for (const k in parts) parts[k] = Math.round(parts[k]);
    return { parcels, profit: carry.money - R.COST.startMoney, days: carry.delay, score: parts.days + parts.moves + parts.loads, parts, moves, usual };
  };
  // The titles of the week, each with its own list. line: what a card says about a row from the server.
  // js/best.js adds one for the best run of each game.
  PT.TITLES = [
    { id: 'employee', name: 'Employee of the week', line: r => `${r.parcels} parcels sorted` },
    { id: 'nerd', name: 'Nerd of the week', line: r => `${r.points} points for ${r.prs} PR${r.prs === 1 ? '' : 's'}` },
    { id: 'patron', name: 'Patron of the week', line: r => `${r.cones} cones to open source` },
  ];
  // The Client ID of the Discord application, which is public. Empty means no login.
  PT.DISCORD = '1587432617236504589';
  PT.counts = score => !!score && score.parcels > 0 && score.profit > 0;

  // 2 to 16 letters, digits, spaces, dots, dashes and underscores, with a letter or digit at both ends.
  PT.isName = name => typeof name === 'string' && name.length <= 16 && /^[\p{L}\p{N}][\p{L}\p{N} ._-]*[\p{L}\p{N}]$/u.test(name);
})(globalThis);
