/* What a finished order is worth on the leaderboard. No browser calls: the game shows it, and server/worker.mjs plays
   the order again to check it. A change here, in rules.js, deal.js or levels.js needs a new deploy of the server. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const MOST = 3000; // actions in one stage

  // deals: the layout number of each stage. log: the actions that finished each stage. Both may come from anyone.
  // parcels: in clean loads, from before the creatures took over. profit: cones earned minus cones thrown out.
  // What was spent on scales does not count. null: not a finished order.
  PT.scoreOrder = function (levels, deals, log) {
    const R = PT.rules;
    if (!Array.isArray(deals) || !Array.isArray(log) || deals.length !== levels.length || log.length !== levels.length) return null;
    let parcels = 0, carry;
    for (let n = 0; n < levels.length; n++) {
      const deal = deals[n], acts = log[n];
      if (!Number.isInteger(deal) || deal < 0 || deal > PT.LAST_DEAL || !Array.isArray(acts) || acts.length > MOST) return null;
      const l = PT.layout(levels[n], deal), s = R.create(l, carry);
      const size = d => l.route ? 1 : l.caps ? l.caps[PT.KINDS[d.kind]] : l.vans ? l.vans.find(v => v.kind === PT.KINDS[d.kind]).cap : l.height;
      for (const a of acts) {
        if (Array.isArray(a) && a[0] === 'help') { R.help(s); continue; }
        if (!R.canDo(s, a)) return null;
        const before = s.done.length;
        R[a[0]](s, a[1], a[2]);
        if (!s.helped) for (const d of s.done.slice(before)) if (d.clean) parcels += size(d);
      }
      if (!R.isWon(s)) return null;
      carry = { money: s.money, delay: s.delay };
    }
    return { parcels, profit: carry.money - R.COST.startMoney, days: carry.delay };
  };
  // The titles of the week, each with its own list. line: what a card says about a row from the server.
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
