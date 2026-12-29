/* Sorting rules for every stage. No drawing, sound, input, clock or browser calls in here.
   State is small integers in short arrays (money moves in steps of 0.5), so it can become fixed-size C arrays on a Daisy.

   A parcel is one integer: kind in bits 0 to 2, label in bits 3 and up.
   A slot is a rack, a van (any vehicle, takes one kind), the route (takes the next stop only) or the stock. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const COST = { throwOut: 6, push: 1, startMoney: 15, startDelay: 1, cleanPay: 1, helpedPay: 0.5 }; // cones and days

  const kindOf = p => p & 7, labelOf = p => p >> 3;
  // "t2" is a tree with label 2. See levels.js for the letters.
  const parse = (kinds, text) => (text.match(/../g) || []).map(x => {
    const kind = kinds.indexOf(x[0]), label = x[1] - 1;
    if (kind < 0 || !(label >= 0)) throw new Error(`Unknown parcel "${x}". Use a letter from "${kinds}" and a label number.`);
    return kind | label << 3;
  });

  function create(level, carry) {
    const slot = (type, cap, only, items) => ({ type, cap, only, items, left: false }); // left: a load has gone from this rack
    const slots = level.racks.map(r => slot('rack', level.height, -1, parse(PT.KINDS, r)));
    for (const v of level.vans || []) slots.push(slot('van', v.cap, PT.KINDS.indexOf(v.kind), []));
    if (level.route) slots.push(slot('route', 1, -1, []));
    slots.push(slot('stock', 99, -1, []));
    return {
      match: level.match, ships: !level.vans && !level.route, slots, // ships: full racks leave, and come back empty
      route: parse(PT.KINDS, level.route || ''), at: 0,
      helped: false, // true once the creatures played a part of this stage
      done: [], // one { kind, label, clean } per packed rack, departed vehicle or delivered stop
      money: carry ? carry.money : COST.startMoney, delay: carry ? carry.delay : COST.startDelay,
    };
  }
  const clone = s => ({ ...s, slots: s.slots.map(x => ({ ...x, items: x.items.slice() })), done: s.done.slice() });
  const top = x => x.items[x.items.length - 1];
  const stockOf = s => s.slots.length - 1;
  const same = (s, a, b) => s.match === 'kind' ? kindOf(a) === kindOf(b) : labelOf(a) === labelOf(b);
  const isFull = (s, i) => s.slots[i].items.length >= s.slots[i].cap;
  const canPick = (s, i) => s.slots[i].items.length > 0;

  // '' when the move is allowed, otherwise the reason it is not.
  function whyNot(s, from, to) {
    const p = top(s.slots[from]), x = s.slots[to];
    if (x.type === 'stock') return 'stock';
    if (x.type === 'route') return p === s.route[s.at] ? '' : 'route';
    if (isFull(s, to)) return 'full';
    if (x.type === 'van') return kindOf(p) === x.only ? '' : 'van';
    return !x.items.length || same(s, top(x), p) ? '' : s.match;
  }
  const canMove = (s, from, to) => from !== to && canPick(s, from) && whyNot(s, from, to) === '';

  // Parcels that differ from the most common one. 0 means clean.
  const odd = items => items.length - Math.max(...items.map(p => items.filter(q => q === p).length));
  const pay = s => s.helped ? COST.helpedPay : COST.cleanPay;
  const help = s => { s.helped = true; };
  function finish(s, i, clean) {
    const x = s.slots[i], p = top(x);
    s.done.push({ kind: kindOf(p), label: labelOf(p), clean });
    if (clean && x.type !== 'route') s.money += pay(s);
    if (x.type === 'rack') x.left = true;
    x.items = [];
  }
  function settle(s, i) {
    const x = s.slots[i];
    if (x.type === 'route') { finish(s, i, true); s.at++; }
    else if (x.type === 'stock' || !isFull(s, i) || (x.type === 'rack' && !s.ships)) return;
    else if (odd(x.items) === 0) finish(s, i, true);
  }
  function move(s, from, to) {
    s.slots[to].items.push(s.slots[from].items.pop());
    settle(s, to);
  }
  // A full rack or vehicle that matches but is not clean. It may leave, at the price of a longer trip.
  function canSend(s, i) {
    const x = s.slots[i];
    if (!(x.type === 'van' || (x.type === 'rack' && s.ships)) || !isFull(s, i)) return false;
    return odd(x.items) > 0 && x.items.every(p => same(s, p, x.items[0]) || x.type === 'van');
  }
  const sendDelay = (s, i) => odd(s.slots[i].items);
  function send(s, i) { s.delay += sendDelay(s, i); finish(s, i, false); }

  // Parcels roll onto the other racks in turn, whatever they land on.
  // The pushed slot always ends up empty while the racks have one rack of free space in total.
  // Up to version 0.4.0 a rack stayed closed once its load was packed. A push in an older save or order comes without all,
  // and skips those racks as it did then. Nothing else in an old list of actions depends on it.
  const canPush = (s, i) => ['rack', 'van'].includes(s.slots[i].type) && canPick(s, i)
    && s.slots.some((x, j) => j !== i && x.type === 'rack' && !isFull(s, j));
  function push(s, i, all) {
    const n = s.slots.length, from = s.slots[i].items;
    let j = i, misses = 0;
    while (from.length && misses < n) {
      j = (j + 1) % n;
      const x = s.slots[j];
      if (j === i || x.type !== 'rack' || (x.left && !all) || isFull(s, j)) { misses++; continue; }
      x.items.push(from.pop());
      misses = 0;
    }
    s.delay += COST.push;
    s.slots.forEach((x, k) => { if (x.type === 'rack') settle(s, k); });
  }

  // The thrown parcel is replaced by an identical new one, which waits in the stock.
  const canThrow = (s, i) => canPick(s, i) && s.slots[i].type !== 'stock';
  function throwOut(s, i) {
    s.slots[stockOf(s)].items.push(s.slots[i].items.pop());
    s.money -= COST.throwOut;
  }
  // Whether an action from a save, or from someone else, is allowed. It may hold anything.
  const canDo = (s, a) => Array.isArray(a) && !!s.slots[a[1]] && Number.isInteger(a[1]) && (
    a[0] === 'move' ? Number.isInteger(a[2]) && !!s.slots[a[2]] && canMove(s, a[1], a[2])
      : a[0] === 'send' ? canSend(s, a[1]) : a[0] === 'push' ? canPush(s, a[1]) : a[0] === 'throwOut' && canThrow(s, a[1]));
  const buy = (s, price) => { s.money -= price; };
  const isBankrupt = s => s.money < 0;
  const isWon = s => s.slots.every(x => !x.items.length) && s.at === s.route.length;

  PT.KINDS = 'tdbp';
  PT.rules = { COST, create, clone, parse, kindOf, labelOf, stockOf, canPick, canMove, whyNot, move, canSend, sendDelay, send, canPush, push, canThrow, throwOut, canDo, buy, help, pay, isBankrupt, isWon };
})(globalThis);
