/* Sorting rules for every stage. No drawing, sound, input, clock or browser calls in here.
   State is small integers in short arrays (money moves in steps of 0.5), so it can become fixed-size C arrays on a Daisy.

   A parcel is one integer: kind in bits 0 to 2, label in bits 3 and up.
   A slot is a rack, a van (any vehicle, takes one kind), a dock (a van with a line of loads: the vehicle in front takes only its own load, then the next one comes), the route (takes the next stop only) or the stock.
   A full rack is packed: its parcels become one box that keeps the rack closed. Two boxes fit on one rack, so moving a box
   onto another one frees a rack. */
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
    const slot = (type, cap, only, items) => ({ type, cap, only, items, boxes: [], left: false }); // left: a load was packed here, only for old pushes
    const slots = level.racks.map(r => slot('rack', level.height, -1, parse(PT.KINDS, r)));
    for (const v of level.vans || []) {
      if (!v.line) { slots.push(slot('van', v.cap, PT.KINDS.indexOf(v.kind), [])); continue; }
      const line = parse(PT.KINDS, v.line).map(p => ({ parcel: p, cap: level.caps[PT.KINDS[kindOf(p)]] }));
      slots.push({ ...slot('van', line[0].cap, kindOf(line[0].parcel), []), line });
    }
    if (level.route) slots.push(slot('route', 1, -1, []));
    slots.push(slot('stock', 99, -1, []));
    return {
      match: level.match, packs: !level.vans && !level.route, slots, // packs: full racks are packed
      route: parse(PT.KINDS, level.route || ''), at: 0,
      helped: false, // true once the creatures played a part of this stage
      done: [], // one { kind, label, clean } per packed rack, departed vehicle or delivered stop
      money: carry ? carry.money : COST.startMoney, delay: carry ? carry.delay : COST.startDelay,
    };
  }
  const clone = s => ({ ...s, slots: s.slots.map(x => ({ ...x, items: x.items.slice(), boxes: x.boxes.slice(), ...(x.line && { line: x.line.slice() }) })), done: s.done.slice() });
  const top = x => x.items[x.items.length - 1];
  const stockOf = s => s.slots.length - 1;
  const same = (s, a, b) => s.match === 'kind' ? kindOf(a) === kindOf(b) : labelOf(a) === labelOf(b);
  const isFull = (s, i) => s.slots[i].items.length >= s.slots[i].cap;
  const BOXES = 2; // on one rack
  const hasBox = (s, i) => s.slots[i].boxes.length > 0 && !s.slots[i].items.length;
  const canPick = (s, i) => s.slots[i].items.length > 0 || (hasBox(s, i) && s.slots[i].boxes.length < BOXES);

  // '' when the move is allowed, otherwise the reason it is not.
  // From before boxes could be moved, saves and orders have racks that were free again after packing. old: a move may do that.
  function whyNot(s, from, to, old) {
    const p = top(s.slots[from]), x = s.slots[to];
    if (hasBox(s, from)) return x.boxes.length === 1 ? '' : x.boxes.length ? 'packed' : 'box';
    if (x.type === 'stock') return 'stock';
    if (x.boxes.length && !old) return 'packed';
    if (x.type === 'route') return p === s.route[s.at] ? '' : 'route';
    if (isFull(s, to)) return 'full';
    if (x.line) return p === x.line[0]?.parcel ? '' : 'dock';
    if (x.type === 'van') return kindOf(p) === x.only ? '' : 'van';
    return !x.items.length || same(s, top(x), p) ? '' : s.match;
  }
  const canMove = (s, from, to, old) => from !== to && canPick(s, from) && whyNot(s, from, to, old) === '';

  // Parcels that differ from the most common one. 0 means clean.
  const odd = items => items.length - Math.max(...items.map(p => items.filter(q => q === p).length));
  const pay = s => s.helped ? COST.helpedPay : COST.cleanPay;
  const help = s => { s.helped = true; };
  function finish(s, i, clean) {
    const x = s.slots[i], p = top(x);
    const load = { kind: kindOf(p), label: labelOf(p), clean };
    s.done.push(load);
    if (clean && x.type !== 'route') s.money += pay(s);
    if (x.type === 'rack') { x.left = true; x.boxes = [load]; }
    x.items = [];
    if (x.line) { // the next vehicle, or none: only is then -1
      x.line.shift();
      x.only = x.line.length ? kindOf(x.line[0].parcel) : -1;
      x.cap = x.line[0]?.cap ?? x.cap;
    }
  }
  function settle(s, i) {
    const x = s.slots[i];
    if (x.type === 'route') { finish(s, i, true); s.at++; }
    else if (x.type === 'stock' || !isFull(s, i) || (x.type === 'rack' && !s.packs)) return;
    else if (odd(x.items) === 0) finish(s, i, true);
  }
  function move(s, from, to) {
    const a = s.slots[from], b = s.slots[to];
    if (hasBox(s, from)) { b.boxes.push(a.boxes.pop()); return; }
    b.boxes = []; // there are none, except in an old move
    b.items.push(a.items.pop());
    settle(s, to);
  }
  // A full rack or vehicle that matches but is not clean. It may leave, at the price of a longer trip.
  function canSend(s, i) {
    const x = s.slots[i];
    if (!(x.type === 'van' || (x.type === 'rack' && s.packs)) || !isFull(s, i)) return false;
    return odd(x.items) > 0 && x.items.every(p => same(s, p, x.items[0]) || x.type === 'van');
  }
  const sendDelay = (s, i) => odd(s.slots[i].items);
  function send(s, i) { s.delay += sendDelay(s, i); finish(s, i, false); }

  // Parcels roll onto the other racks in turn, whatever they land on.
  // The pushed slot always ends up empty while the racks have one rack of free space in total.
  // by: the rules that the push was made with, so that saves and orders play as they did. 2 skips racks with boxes.
  // 1 is from when a rack was free again after packing. Without it, up to version 0.4.0, a rack stayed closed for good.
  const canPush = (s, i, old) => ['rack', 'van'].includes(s.slots[i].type) && s.slots[i].items.length > 0
    && s.slots.some((x, j) => j !== i && x.type === 'rack' && (old || !x.boxes.length) && !isFull(s, j));
  function push(s, i, by) {
    const closed = x => by === 2 ? x.boxes.length > 0 : by !== 1 && x.left;
    const n = s.slots.length, from = s.slots[i].items;
    let j = i, misses = 0;
    while (from.length && misses < n) {
      j = (j + 1) % n;
      const x = s.slots[j];
      if (j === i || x.type !== 'rack' || closed(x) || isFull(s, j)) { misses++; continue; }
      x.boxes = [];
      x.items.push(from.pop());
      misses = 0;
    }
    s.delay += COST.push;
    s.slots.forEach((x, k) => { if (x.type === 'rack') settle(s, k); });
  }

  // The thrown parcel is replaced by an identical new one, which waits in the stock.
  const canThrow = (s, i) => s.slots[i].items.length > 0 && s.slots[i].type !== 'stock';
  function throwOut(s, i) {
    s.slots[stockOf(s)].items.push(s.slots[i].items.pop());
    s.money -= COST.throwOut;
  }
  // Whether an action from a save, or from someone else, is allowed. It may hold anything.
  const canDo = (s, a) => Array.isArray(a) && !!s.slots[a[1]] && Number.isInteger(a[1]) && (
    a[0] === 'move' ? Number.isInteger(a[2]) && !!s.slots[a[2]] && canMove(s, a[1], a[2], true)
      : a[0] === 'send' ? canSend(s, a[1]) : a[0] === 'push' ? canPush(s, a[1], a[2] !== 2) : a[0] === 'throwOut' && canThrow(s, a[1]));
  const buy = (s, price) => { s.money -= price; };
  const isBankrupt = s => s.money < 0;
  const isWon = s => s.slots.every(x => !x.items.length) && s.at === s.route.length;

  PT.KINDS = 'tdbp';
  PT.rules = { COST, PUSH: 2, BOXES, hasBox, create, clone, parse, kindOf, labelOf, stockOf, canPick, canMove, whyNot, move, canSend, sendDelay, send, canPush, push, canThrow, throwOut, canDo, buy, help, pay, isBankrupt, isWon };
})(globalThis);
