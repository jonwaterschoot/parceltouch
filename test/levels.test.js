/* Run: node test/levels.test.js
   Plays every stage to the end through the same commands as the browser, then plays badly on purpose. */
const assert = require('node:assert');
const path = require('node:path');
for (const f of ['rules', 'solver', 'deal', 'levels', 'scales', 'collection', 'progress', 'bugs', 'throw', 'band', 'game', 'board']) require(path.join(__dirname, '..', 'js', f + '.js'));
const { rules: R, levels, solve, createGame, KINDS } = globalThis.PT;
let seed = 5;
const rnd = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
const free = s => s.slots.reduce((n, x) => n + (x.type === 'rack' && !x.boxes.length ? x.cap - x.items.length : 0), 0);
// Stages wait for the one before, so tests that start later load a run that got there.
const startAt = (game, n) => game.load({ v: 2, level: n, acts: [], deals: levels.map(PT.written), starts: Array.from({ length: n + 1 }, () => ({ money: R.COST.startMoney, delay: R.COST.startDelay })), opened: game.state.opened });
// To the next stage, past the ducks.
const on = game => { game.send('next'); if (game.state.ducks) game.send('next'); };
const count = s => s.slots.reduce((n, x) => n + x.items.length, 0);

for (const l of levels) {
  const s = R.create(l), all = s.slots.flatMap(x => x.items), n = {};
  all.forEach(p => { n[p] = (n[p] || 0) + 1; });
  assert(free(s) >= l.height, `${l.name}: needs one rack of free space, or a pushed rack may not empty`);
  assert(s.slots.length - 1 <= 8, `${l.name}: more than 8 slots`);
  if (l.caps) assert.deepEqual(all.slice().sort(), s.slots.flatMap(x => (x.line || []).flatMap(y => Array(y.cap).fill(y.parcel))).sort(), `${l.name}: racks and vehicles differ`);
  if (l.route) assert.deepEqual(all.slice().sort(), s.route.slice().sort(), `${l.name}: racks and route differ`);
  assert(!s.slots.some((_, i) => R.canSend(s, i)), `${l.name}: starts with a rack that could already leave`);
  for (const [p, c] of Object.entries(n)) {
    const kind = KINDS[R.kindOf(+p)], load = l.caps ? l.caps[kind] : l.height;
    if (!l.route) assert.equal(c % load, 0, `${l.name}: ${KINDS[R.kindOf(+p)]}${R.labelOf(+p) + 1} does not fill whole loads`);
  }
}

// A full run without a single mistake.
const game = createGame(levels), g = game.state, press = i => game.send('press', i);
levels.forEach((l, n) => {
  assert.equal(g.level, n);
  const path = solve(g.state);
  assert(path, `${l.name}: cannot be finished cleanly`);
  for (const [, a, b] of path) { press(a); press(b); }
  assert(g.won && g.state.done.every(d => d.clean), `${l.name}: solution did not win`);
  console.log(`ok  stage ${n + 1} "${l.name}": ${path.length} moves, ${path.count} states searched`);
  const deals = g.deals.join();
  game.send('next');
  if (n === levels.length - 1) return;
  // Between two stages: three bugs for the ducks. Sorting waits, a look at the studio leads back, and the last ones fly in the wind.
  assert(g.ducks && g.won && g.level === n);
  const before = JSON.stringify([g.state, g.acts]);
  for (const c of [['press', 0], ['undo'], ['restart'], ['throwOut'], ['auto'], ['hint'], ['throw', -1, 5], ['settle']]) game.send(...c);
  assert.equal(JSON.stringify([g.state, g.acts]), before, 'the finished stage stays as it is');
  assert.equal(!!g.ducks.state.wind, n === levels.length - 2);
  const saved = createGame(levels); saved.load(JSON.parse(JSON.stringify(game.save()))); assert(saved.state.won && !saved.state.ducks);
  if (n === 0) { game.send('home'); assert(!g.ducks && g.home); game.send('home'); game.send('next'); assert(g.ducks); }
  if (n === 1) return game.send('next'); // skipped
  for (let i = 0; i < 3; i++) { assert.equal(g.ducks.state.phase, 'hunt'); game.send('throw', ...g.ducks.best()); game.send('settle'); }
  assert.equal(g.ducks.state.phase, 'ready');
  assert.equal(JSON.stringify([g.state, g.acts]), before, 'ducks cost and earn nothing');
  game.send('next');
  assert(!g.ducks && g.level === n + 1 && !g.won);
});
assert(g.arrived);
assert.equal(g.best, R.COST.startDelay, 'a clean run is only the first day late');

// Random play, then hints only: must always reach the end, whatever mess was made.
const tally = { games: 0, stuck: 0, pushes: 0, late: 0, broke: 0, hints: 0, slowest: 0 };
levels.forEach((l, n) => {
  for (let run = 0; run < 60; run++) {
    const fresh = createGame(levels), f = fresh.state;
    let stuck = 0;
    fresh.on(e => { if (e.type === 'stuck') stuck = 1; });
    startAt(fresh, n);
    const total = count(f.state);
    for (let i = 0; i < 80 && !f.won && !f.bankrupt; i++) {
      const r = rnd(40), slot = rnd(f.state.slots.length);
      if (r === 0) {
        const can = R.canPush(f.state, slot), done = f.state.done.length;
        fresh.send('push', slot);
        if (can && f.state.done.length === done) assert.equal(f.state.slots[slot].items.length, 0, 'a pushed rack must end up empty');
      } else if (r === 1) fresh.send('throwOut'); else if (r === 2) fresh.send('send'); else fresh.send('press', slot);
    }
    const now = JSON.stringify([f.state, f.won, f.bankrupt]), copy = createGame(levels);
    copy.load(JSON.parse(JSON.stringify(fresh.save())));
    assert.equal(JSON.stringify([copy.state.state, copy.state.won, copy.state.bankrupt]), now, 'save and load changed the state');
    if (!l.vans && !l.route) assert.equal(count(f.state) + f.state.done.length * l.height, total, 'parcels got lost');
    tally.games++; tally.stuck += stuck;
    if (f.bankrupt) { tally.broke++; continue; }
    let hint;
    fresh.on(e => { if (e.type === 'hint') hint = e; });
    for (let i = 0; !f.won; i++) {
      assert(i < 200, `${l.name}: hints did not finish the stage`);
      hint = null;
      const t = Date.now();
      fresh.send('hint');
      tally.slowest = Math.max(tally.slowest, Date.now() - t);
      assert(hint, `${l.name}: no hint`);
      if (hint.act === 'push') { fresh.send('push', hint.from); tally.pushes++; }
      else if (hint.act === 'send') { fresh.send('send'); tally.late++; }
      else { fresh.send('press', hint.from); fresh.send('press', hint.to); }
      tally.hints++;
    }
  }
});
console.log(`ok  ${tally.games} messy games: ${tally.stuck} got stuck, ${tally.broke} went bankrupt, all others finished on hints alone`);
console.log(`    ${tally.hints} hints, ${tally.pushes} pushes, ${tally.late} mixed loads, slowest hint ${tally.slowest} ms`);

// A stage opens when the one before it is won, and waits again in a new run.
const trip = createGame(levels), q = trip.state, said = [], open = () => levels.map((_, i) => +trip.isOpen(i)).join('');
trip.on(e => said.push(e));
trip.send('press', 0); trip.send('level', 4);
assert(q.level === 0 && q.held === 0 && said.at(-1).waits === 4, 'a waiting stage must not change the game');
trip.send('cancel');
levels.forEach((l, n) => {
  assert.equal(open(), '11111'.slice(0, n + 1).padEnd(levels.length, '0'));
  trip.send('auto'); while (q.auto) trip.send('autoStep');
  assert(q.won);
  if (n < levels.length - 1) trip.send('level', n + 1);
});
trip.send('level', 1); assert(q.level === 1 && open() === '11111', 'going back closes nothing');
const kept = createGame(levels); kept.load(JSON.parse(JSON.stringify(trip.save()))); assert(kept.isOpen(4), 'open stages survive a reload');
trip.send('level', 4); trip.send('auto'); while (q.auto) trip.send('autoStep');
for (let i = 0; i < 3; i++) trip.send('next');
assert(q.level === 0 && open() === '10000', 'a new order starts at the depot');
console.log('ok  stages wait for the one before');

// Money: throwing out until it runs dry.
const poor = createGame(levels);
for (let i = 0; i < 4; i++) { poor.send('press', i % 4); poor.send('throwOut'); }
assert(poor.state.bankrupt);
poor.send('undo'); assert(poor.state.bankrupt, 'undo must not refund');
poor.send('next'); assert(!poor.state.bankrupt && poor.state.level === 0 && poor.state.state.money === R.COST.startMoney);

// Scales cost money once, survive undo, restart, saving and a new run, and are never refunded.
const shop = createGame(levels), h = shop.state, eur = () => h.state.money;
shop.send('press', 0); shop.send('press', 4);
shop.send('scale', 1); assert.equal(eur(), R.COST.startMoney - 5); assert(h.scale === 1 && h.owned[1]);
shop.send('undo'); assert.equal(eur(), R.COST.startMoney - 5);
const again = createGame(levels); again.load(JSON.parse(JSON.stringify(shop.save())));
assert(again.state.owned[1] && again.state.scale === 1 && again.state.state.money === eur());
shop.send('restart'); assert.equal(eur(), R.COST.startMoney - 5);
shop.send('scale', 0); shop.send('scale', 1); assert.equal(eur(), R.COST.startMoney - 5, 'choosing an owned scale is free');
shop.send('scale', 6); assert(!h.owned[6] && h.scale === 1 && eur() >= 0, 'too expensive');
h.starts[1] = { money: eur(), delay: 1 }; // as if the depot had delivered
shop.send('level', 1); assert(h.level === 1 && eur() === R.COST.startMoney - 5);
shop.send('level', 0); assert.equal(eur(), R.COST.startMoney - 5);
console.log('ok  scales are paid once and kept');

// Things for the studio: paid once, then out or away for free. One paint at a time, and the room grows in steps.
{
  const { DECOR, collection } = globalThis.PT, at = id => DECOR.findIndex(d => d.id === id), rich = createGame(levels), g = rich.state, cones = () => g.state.money, log = [];
  const copy = d => { const x = createGame(levels); x.load(JSON.parse(JSON.stringify(d))); return x; };
  rich.on(e => log.push(e.type));
  rich.load({ v: 2, level: 1, acts: [], starts: [null, { money: 100, delay: 1 }], opened: 30 });
  assert.equal(rich.kept(), collection.holds[0]);
  rich.send('fridge'); rich.send('decor', at('fridge')); assert(cones() === 92 && g.decor.fridge === true);
  rich.send('decor', at('fridge')); assert(cones() === 92 && g.decor.fridge === false, 'away, and still yours');
  rich.send('decor', at('fridge')); rich.send('decor', at('paint-moss')); rich.send('decor', at('paint-brick'));
  assert(cones() === 82 && !g.decor['paint-moss'] && g.decor['paint-brick']);
  { const x = copy(rich.save()); x.send('decor', at('carpet-keys')); x.send('decor', at('carpet-moss')); assert(x.state.decor['carpet-moss'] && !x.state.decor['carpet-keys'] && x.state.decor['paint-brick'], 'one carpet, and the paint stays'); }
  for (const n of [1, 2, 3, 3]) { rich.send('decor', at('room')); assert.equal(g.size, n); assert.equal(rich.kept(), Math.min(30, collection.holds[n])); }
  assert.equal(cones(), 82 - 12 - 16 - 20, 'a full room costs nothing more');
  rich.send('decor', 99); rich.send('decor', at('room'));
  const back = copy(rich.save()).state;
  assert.deepEqual([back.state.money, back.size, back.decor, back.acts.length], [cones(), 3, g.decor, g.acts.length]);
  rich.send('restart'); assert.equal(cones(), 34, 'a restart does not refund');
  log.length = 0; rich.send('home'); rich.send('fridge'); rich.send('room', 1); rich.send('fridge'); assert.deepEqual(log, ['home', 'fridge', 'home'], 'the friend has no fridge');
  assert.equal(rich.kept(), collection.holds[0], 'and a room of the first size');
  { const x = createGame(levels); x.load({ v: 2, level: 1, acts: [], starts: [null, { money: 40, delay: 1 }] }); x.send('decor', at('pinball')); assert(x.state.state.money === 0 && x.state.decor.pinball); assert(copy(x.save()).state.decor.pinball); }
  rich.send('reset'); assert.deepEqual([g.size, g.decor], [0, {}]);
  g.state.money = 4; rich.send('decor', at('panels')); assert(cones() === 4 && !('panels' in g.decor), 'too expensive');
  const odd = copy({ ...rich.save(), size: 7, decor: { sofa: true, fridge: 'yes', sub: false, 'paint-moss': true, 'paint-ochre': true } }).state;
  assert.deepEqual([odd.size, odd.decor], [0, { sub: false, 'paint-moss': true, 'paint-ochre': false }]);
}
console.log('ok  things for the studio are paid once, and the room grows');

// A developer for the bug hunt is paid with earned cones, and a reload or restart does not give them back.
const boss = createGame(levels); boss.send('hire'); assert.equal(boss.state.state.money, R.COST.startMoney, 'the first cones stay with the depot');
boss.load({ v: 2, level: 1, acts: [], starts: [null, { money: R.COST.startMoney + PT.HIRE + 1, delay: 1 }] });
boss.send('hire'); boss.send('hire'); assert.equal(boss.earned(), 1);
const rehired = createGame(levels); rehired.load(JSON.parse(JSON.stringify(boss.save()))); assert.equal(rehired.earned(), 1);
rehired.send('restart'); assert.equal(rehired.earned(), 1);

// Autoplay finishes every stage, also after a mess. Clean loads then pay half, and taking over does not change that.
for (const mess of [0, 25]) {
  const auto = createGame(levels), a = auto.state;
  levels.forEach((l, n) => {
    for (let i = 0; i < mess; i++) auto.send('press', rnd(a.state.slots.length));
    const before = a.state.money, done = a.state.done.length;
    auto.send('auto');
    assert(a.auto && a.held < 0);
    let beats = 0;
    while (a.auto) { auto.send('autoStep'); assert(++beats < 600, `${l.name}: autoplay does not end`); }
    assert(a.won, `${l.name}: autoplay did not win`);
    const clean = l.route ? 0 : a.state.done.slice(done).filter(d => d.clean).length;
    assert.equal(a.state.money - before, clean * R.COST.cleanPay / 2, `${l.name}: autoplay must pay half`);
    const copy = createGame(levels); copy.load(JSON.parse(JSON.stringify(auto.save())));
    assert.deepEqual(copy.state.state, a.state);
    on(auto);
    if (n < levels.length - 1) assert(!a.state.helped, 'the next stage pays in full again');
  });
}
const take = createGame(levels), k = take.state;
take.send('auto'); take.send('autoStep'); assert(k.held >= 0);
take.send('press', 2); assert(!k.auto && k.held < 0 && k.state.helped, 'a tap takes over and puts the parcel back');
take.send('undo'); assert(k.state.helped, 'undo must not restore full pay');
take.send('restart'); assert(!k.state.helped);
take.send('tempo', 999); assert.equal(k.tempo, 200); take.send('tempo', NaN); assert.equal(k.tempo, 72);
console.log('ok  autoplay finishes every stage for half pay');

// The ending: the parcel comes in, is unwrapped once, and the studio keeps what was in it.
const home = createGame(levels), o = home.state, reload = () => { const x = createGame(levels); x.load(JSON.parse(JSON.stringify(home.save()))); return x.state; };
const heard = []; home.on(e => heard.push(e.type));
for (let run = 1; run <= 5; run++) {
  startAt(home, levels.length - 1);
  home.send('auto'); while (o.auto) home.send('autoStep');
  assert(o.won && !o.arrived);
  home.send('next'); assert(o.arrived && !o.unwrapped && o.opened === run - 1);
  heard.length = 0; home.send('press', 0); home.send('listen', 0); assert.deepEqual(heard, [], 'nothing plays before the parcel is open');
  assert(reload().arrived && !reload().unwrapped); home.send('room', 1); home.send('friend'); assert(!o.friend && !o.home, 'the parcel comes first');
  home.send('next'); assert(o.unwrapped && o.opened === run);
  assert(reload().unwrapped && reload().opened === run, 'a reload must not hand out another instrument');
  heard.length = 0; for (let i = -1; i < 30; i++) home.send('press', i);
  assert.equal(heard.length, run, 'every instrument plays, and nothing else answers');
  // From the open parcel to the friend and back, each way there is. The parcel stays open, and the order is still there.
  const kept = JSON.stringify(home.save());
  for (const back of [['room', 0], ['friend'], ['home'], ['next']]) {
    home.send('room', 1); assert(o.friend && o.home && o.unwrapped && home.kept() === globalThis.PT.collection.holds[0]);
    home.send(...back); assert(!o.friend && !o.home && o.arrived && o.unwrapped && o.mine === run - 1, back[0]);
  }
  home.send('home'); home.send('room', 0); assert(!o.home, 'there already'); assert.equal(JSON.stringify(home.save()), kept);
  // A new order: with Next, or through the door to work, also straight from the friend.
  if (run % 3 === 2) home.send('room', 1);
  home.send(run % 3 ? 'work' : 'next'); assert(!o.arrived && !o.unwrapped && !o.home && !o.friend && o.level === 0 && o.opened === run);
}
// A visit leaves the stage as it was.
home.send('press', 0); home.send('press', 4); home.send('press', 1);
const left = JSON.stringify(o.state), acts = o.acts.length;
home.send('home'); assert(o.home && o.held < 0);
for (const c of ['undo', 'throwOut', 'send', 'hint', 'auto', 'restart', 'stock', 'cancel']) home.send(c);
heard.length = 0; for (const c of ['press', 'push', 'listen']) home.send(c, 0);
assert.deepEqual(heard, ['jam', 'jam', 'jam']);
assert(!reload().home && reload().acts.length === acts);
home.send('next'); assert(!o.home && o.acts.length === acts && JSON.stringify(o.state) === left);
home.send('home'); home.send('home'); assert(!o.home);
for (const n of [0, 1]) { home.send('room', n); home.send('work'); assert(!o.home && !o.friend && o.acts.length === acts && JSON.stringify(o.state) === left, 'back to work, and the stage waited'); }
heard.length = 0; home.send('work'); assert.deepEqual(heard, [], 'at work already');
home.send('reset'); assert.equal(o.opened, 0);
// Playing in the studio: notes only with an instrument in hand, and none of them stays on.
{
  const x = createGame(levels), p = x.state, log = [];
  x.on(e => log.push(e.type + (e.key ?? '')));
  const does = (want, ...cmd) => { log.length = 0; x.send(...cmd); assert.deepEqual(log, want, cmd.join()); };
  does([], 'keyDown', 0); does([], 'band'); does([], 'swap', 1);
  // Without an instrument the door leads to the friend, who has them all and lends every scale.
  const loud = []; x.on(e => { if (e.type === 'jam') loud.push(e.heard); });
  x.send('home'); assert(p.friend && p.mine === 0 && x.kept() === globalThis.PT.collection.holds[0]);
  const money = p.state.money;
  does(['scale'], 'scale', 6); assert(x.scale() === 6 && p.scale === 0 && p.state.money === money && !p.owned[6]);
  does(['jam'], 'swap', -1); assert.equal(p.mine, 6); does(['jam'], 'swap', 1); assert.equal(p.mine, 0);
  does(['mode'], 'mode', 0); does([], 'mode', 0); does([], 'mode', 3); does(['riff'], 'keyDown', 4, 127); assert.equal(p.mine, 4); does(['riff'], 'keyDown', 6); does([], 'keyDown', 7); does([], 'hold');
  x.send('press', 1); x.send('mode', 1); x.send('press', 0); x.send('hear'); x.send('press', 1); assert(x.save().hear); x.send('hear');
  assert.deepEqual(loud, [false, false, true, false, true], 'choosing is silent, except in Room or when asked for');
  does(['mode'], 'mode', 2); const set = () => p.arp.set.flatMap((on, i) => on ? [i] : []);
  x.send('keyDown', 1); x.send('keyDown', 3); assert.deepEqual(set(), [1, 3]); x.send('keyUp', 1); assert.deepEqual(set(), [3]);
  x.send('hold'); x.send('keyUp', 3); assert.deepEqual(set(), [3], 'hold keeps the notes'); x.send('swap', 1); x.send('octave', 0); assert.deepEqual(set(), [3]);
  x.send('keyDown', 5); assert.deepEqual(set(), [5], 'a new finger starts over'); x.send('hold'); x.send('keyUp', 5); assert.deepEqual(set(), []);
  x.send('octave', 1); does(['knob'], 'knob', 'grit', 2); assert.equal(p.knobs.grit, 1); does([], 'knob', 'nothing', 1);
  does(['home'], 'friend'); assert(p.home && !p.friend && p.mine === -1 && x.scale() === 0, 'your own, still empty'); does([], 'room', 0);
  does(['home'], 'room', 1); assert(p.friend && p.mine === 0); does([], 'room', 1); does(['home'], 'room', 0); does(['home'], 'home'); assert(!p.home); does([], 'mode', 2); does([], 'knob', 'grit', 0);
  assert(!JSON.stringify(x.save()).includes('friend'));
  x.load({ ...JSON.parse(JSON.stringify(x.save())), opened: 3 });
  assert.equal(p.mine, -1); assert(p.band);
  x.send('home'); assert.equal(p.mine, 2, 'the newest one is in hand');
  x.send('friend'); assert(p.home && p.friend); x.send('mode', 2); x.send('friend'); assert(p.home && !p.friend && p.mine === 2 && p.mode === 1, 'and back to your own');
  does(['keyDown0'], 'keyDown', 0, 50); does(['keyUp0', 'keyDown0'], 'keyDown', 0); does(['keyDown6'], 'keyDown', 6);
  does([], 'keyDown', 7); does([], 'keyUp', 3); does(['band'], 'band'); assert(!p.band && !x.save().band);
  does(['keyUp0', 'keyUp6', 'jam'], 'swap', 1); assert.equal(p.mine, 0); assert.deepEqual(x.others(), [1, 2]);
  does(['octave'], 'octave', 2); does([], 'octave', 3); does([], 'octave', 2);
  x.send('keyDown', 1); does(['keyUp1', 'home'], 'home'); assert.equal(p.mine, -1); does([], 'keyDown', 1);
  // The band stays on the keys that there are, in every scale.
  for (const size of [5, 6, 7]) for (let bar = 0; bar < 128; bar++) for (const n of globalThis.PT.bandBar([0, 1, 2, 3, 4, 5, 6], bar, size))
    assert(n.step >= 0 && n.step < 16 && n.key >= 0 && n.key < 7 && n.octave < 3 && n.length <= 127);
  assert.deepEqual(globalThis.PT.bandBar([], 1, 5), []);
}
console.log('ok  notes and the band in the studio');
// No two instruments in the same place, and a pile never floats.
const { places, kinds, holds, HALF, SIDE } = globalThis.PT.collection;
const box = p => ({ l: p.x, r: p.x + kinds[p.kind].w, t: p.y - kinds[p.kind].h, b: p.y });
places.map(box).forEach((p, i, all) => {
  assert(p.t >= 14 && Math.max(-p.l, p.r) <= HALF + SIDE * holds.findIndex(n => i < n), `instrument ${i} leaves the room`);
  all.slice(0, i).forEach((q, j) => assert(p.r <= q.l || p.l >= q.r || p.b <= q.t || p.t >= q.b, `instruments ${j} and ${i} overlap`));
  assert([98, 72, 52].includes(p.b) || all.slice(0, i).some(q => q.t === p.b), `instrument ${i} floats`);
});
console.log('ok  the studio keeps one more instrument each run');

// A packed box closes its rack. Two of them fit together, which frees a rack. Older saves and orders still play as they did.
{
  const s = R.create({ match: 'kind', height: 2, racks: ['d1b1', 't1', 't1', 'p1', 'p1', ''] }), sizes = x => x.slots.map(y => y.boxes.length ? 'x'.repeat(y.boxes.length) : y.items.length).join('');
  R.move(s, 2, 1);
  assert.equal(sizes(s), '2x01100'); assert(!R.canMove(s, 0, 1) && R.whyNot(s, 0, 1) === 'packed', 'a box closes its rack');
  assert(R.canPick(s, 1) && !R.canMove(s, 1, 2) && !R.canMove(s, 1, 6) && !R.canThrow(s, 1) && !R.canPush(s, 1), 'a box only goes onto a box');
  const one = R.clone(s), two = R.clone(s), three = R.clone(s);
  R.push(one, 0); assert.equal(sizes(one), '0x12100', 'the first version skips the rack that was packed');
  R.push(two, 0, 1); assert.equal(sizes(two), '0111100', 'then it was free again');
  R.push(three, 0, 2); assert.equal(sizes(three), sizes(one));
  assert(R.canDo(s, ['move', 0, 1]), 'an old move onto a rack that was free again'); R.move(one, 3, 1); assert(!one.slots[1].boxes.length);
  R.move(s, 4, 3); assert.equal(sizes(s), '2x0x000');
  R.move(s, 1, 3); assert.equal(sizes(s), '200xx000', 'two boxes on one rack'); assert(!R.canPick(s, 3) && R.canMove(s, 0, 1));
  // The same through the game: new pushes are marked, a box can be put back with undo, and a save plays it all again.
  const x = createGame(levels), y = createGame(levels), f = x.state, same = () => { y.load(JSON.parse(JSON.stringify(x.save()))); assert.deepEqual(y.state.state, f.state); };
  const singles = () => f.state.slots.flatMap((z, i) => z.boxes.length === 1 ? [i] : []);
  x.send('push', 0); assert.deepEqual(f.acts, [['push', 0, 2]]); same(); x.send('restart');
  while (singles().length < 2) { const [, a, b] = solve(f.state)[0]; x.send('press', a); x.send('press', b); }
  const [a, b] = singles(), before = JSON.stringify(f.state);
  x.send('press', a); assert.equal(f.held, a); x.send('throwOut'); assert.equal(f.held, a, 'a box cannot be thrown out');
  x.send('press', b); assert(!f.state.slots[a].boxes.length && f.state.slots[b].boxes.length === 2); same();
  x.send('press', b); assert(f.held < 0, 'two boxes stay');
  x.send('undo'); assert.equal(JSON.stringify(f.state), before); same();
}
console.log('ok  two packed boxes share a rack, and older saves and orders play as before');

// Every order has its own layout, which can be finished cleanly, and which stays the same until the next order.
{
  const { deal, layout, random } = globalThis.PT, sorted = t => t.match(/../g).sort().join(), next = random(7);
  const spread = levels.map(l => {
    const goal = solve(R.create(l)).length, seen = new Set(), found = [];
    let slowest = 0, same = 0;
    for (let i = 0; i < 100; i++) {
      const t = Date.now(), n = deal(l, next), x = layout(l, n), s = R.create(x), path = solve(s);
      slowest = Math.max(slowest, Date.now() - t);
      if (!n) same++;
      assert(path, `${l.name}: layout ${n} cannot be finished cleanly`);
      for (const a of path) R.move(s, a[1], a[2]);
      assert(R.isWon(s) && s.done.every(d => d.clean));
      assert.equal(sorted(x.racks.join('')), sorted(l.racks.join('')), 'other parcels');
      assert.deepEqual(x.racks.map(r => r.length), l.racks.map(r => r.length));
      if (l.route) assert.equal(sorted(x.route), sorted(l.route));
      const start = R.create(x);
      if (start.packs) for (const r of start.slots) assert(r.type !== 'rack' || r.items.length < r.cap || r.items.some(p => l.match === 'kind' ? R.kindOf(p) !== R.kindOf(r.items[0]) : R.labelOf(p) !== R.labelOf(r.items[0])), 'a rack starts sorted');
      seen.add(x.racks.join() + x.route); found.push(path.length);
    }
    assert(same === 0 && seen.size > 95, `${l.name}: ${seen.size} layouts in 100, ${same} times the written one`);
    return `${Math.min(...found)}-${Math.max(...found)} (${goal}), ${slowest} ms`;
  });
  console.log(`ok  500 shuffled layouts, moves and slowest per stage: ${spread.join('; ')}`);

  // Later orders are harder: a player who does not plan ahead gets stuck more often.
  const { easeOf } = globalThis.PT, ease = (l, far) => { const n = random(3); let t = 0; for (let i = 0; i < 12; i++) t += easeOf(l, deal(l, n, far), 40); return t / 12; };
  console.log('ok  first and fifth order, careless games that end well: ' + levels.map(l => {
    const [a, b] = [ease(l, 0), ease(l, 1)];
    assert(a > b + 0.1, `${l.name}: the fifth order is not harder than the first, ${b} and ${a}`);
    assert(b > 0.02, `${l.name}: the fifth order leaves no room for luck`);
    return `${Math.round(a * 100)}-${Math.round(b * 100)} %`;
  }).join(', '));

  // The loading dock as it was before it had docks: a saved game finishes it, and the order still counts.
  {
    const dock = levels.findIndex(l => l.was), x = createGame(levels, 8), was = x.state, first = [0, 12345];
    for (const n of first) {
      x.load({ v: 2, level: dock, acts: [], starts: levels.slice(0, dock + 1).map(() => ({ money: 15, delay: 1 })), deals: [0, 0, n] });
      assert(was.stage.vans.length === 4 && !was.stage.caps && was.state.slots.length === 9 && was.state.slots.every(y => !y.line));
      const [, a, b] = solve(was.state)[0]; x.send('press', a); x.send('press', b);
      const y = createGame(levels); y.load(JSON.parse(JSON.stringify(x.save()))); assert.deepEqual(y.state.state, was.state);
      x.send('auto'); while (was.auto) x.send('autoStep'); assert(was.won && was.state.done.length === 6);
    }
    // A new one: each vehicle takes only its own load
    const s = R.create(layout(levels[dock], globalThis.PT.written(levels[dock]))), at = s.slots.findIndex(z => z.line), p = s.slots[at].line[0].parcel;
    s.slots[0].items.push(p ^ 8); assert.equal(R.whyNot(s, 0, at), 'dock', 'another label');
    s.slots[0].items.push(p); assert.equal(R.whyNot(s, 0, at), '');
  }

  const orders = createGame(levels, 11), v = orders.state, start = () => JSON.stringify(R.create(layout(levels[v.level], v.deals[v.level])).slots);
  const finish = () => { orders.send('auto'); while (v.auto) orders.send('autoStep'); assert(v.won); };
  const copy = () => { const x = createGame(levels, 99); x.load(JSON.parse(JSON.stringify(orders.save()))); return x.state; };
  const first = start();
  assert.notEqual(first, JSON.stringify(R.create(levels[0]).slots));
  const [, from, to] = solve(v.state)[0];
  orders.send('press', from); orders.send('press', to);
  assert.deepEqual(copy().state, v.state, 'a save keeps the layout');
  orders.send('undo'); assert.equal(JSON.stringify(v.state.slots), first);
  orders.send('press', from); orders.send('press', to); orders.send('restart'); assert.equal(JSON.stringify(v.state.slots), first);
  finish(); on(orders); orders.send('level', 0); assert.equal(JSON.stringify(v.state.slots), first, 'going back keeps the layout');
  for (let n = 1; n < levels.length; n++) { orders.send('level', n); finish(); assert.deepEqual(copy().state, v.state); }
  for (let i = 0; i < 3; i++) orders.send('next');
  assert(v.level === 0 && v.deals.length === 1 && start() !== first, 'a new order is a new layout');
  const second = start(); orders.send('reset'); assert.notEqual(start(), second);

  // A game saved before there were layouts goes on as it was. The stages it had not opened yet are shuffled.
  const plan = solve(R.create(levels[1])).slice(0, 5), old = createGame(levels, 5);
  old.load({ v: 2, level: 1, acts: plan, starts: [null, { money: 18, delay: 1 }] });
  assert(old.state.acts.length === 5 && old.state.deals[0] === 0 && old.state.deals[1] === 0);
  old.send('auto'); while (old.state.auto) old.send('autoStep');
  on(old); assert(old.state.level === 2 && old.state.deals[2] > 0);
}
console.log('ok  a layout stays through undo, restart and saves, and older saves go on');

take.send('scale', 1); startAt(take, 3); take.send('reset');
assert.deepEqual([k.level, k.scale, k.owned.filter(Boolean).length, k.best, k.state.money, k.state.delay, k.acts.length, k.starts.length], [0, 0, 1, null, R.COST.startMoney, R.COST.startDelay, 0, 0]);
console.log('ok  reset erases the whole run');

for (const bad of [null, {}, { v: 1, level: 0, moves: [] }, { v: 2, level: 9, acts: [], starts: [] }, { v: 2, level: 0, acts: [['constructor', 0], 7], starts: [null, 3] }, { v: 2, level: 0, acts: [['move', 0, 99]], starts: [] }]) {
  const x = createGame(levels); x.load(bad); assert.equal(x.state.acts.length, 0); x.send('press', 0);
}
console.log('ok  bankruptcy, no refunds, broken saves ignored');

// Every pad of the drawn Simple Touch can be found where its label stands.
const { board } = globalThis.PT;
board.middle.forEach(([x, y], n) => assert.equal(board.padAt(x, y), n, `pad ${n} is not where its label is`));
console.log('ok  12 pads on the drawn Simple Touch');

// How far you are: the minutes count sorting, so they only go down, and the moves behind them are those of the layouts.
{
  const { progress, minutes, FILES, deal, layout, random } = globalThis.PT;
  levels.forEach((l, n) => {
    const next = random(n + 1), all = Array.from({ length: 9 }, () => solve(R.create(layout(l, deal(l, next, 0.5)))).length).sort((a, b) => a - b);
    assert(Math.abs(all[4] - l.moves) <= l.moves * 0.2, `${l.name}: takes about ${all[4]} moves, js/levels.js says ${l.moves}`);
  });
  const x = createGame(levels, 3), s = x.state;
  let left = progress(x).minutes;
  const start = left;
  x.on(() => { const now = progress(x).minutes; assert(now <= left + 1e-9, 'the minutes went up'); left = now; });
  assert.equal(progress(x).stages[0].now, true);
  // The track: nine steps, always forward, and at a number only when that stage begins.
  let step = 0, place = 0;
  x.on(() => { const p = progress(x); assert(p.steps.length === 9 && p.here >= step && p.at >= place, 'the owl went back'); step = p.here; place = p.at; });
  while (!s.arrived) { x.send('auto'); while (s.auto) x.send('autoStep'); x.send('next'); }
  assert.equal(left, 0);
  assert.equal(progress(x).studio.have, 0);
  x.send('next');
  const p = progress(x, 7);
  assert.deepEqual([p.studio.have, Math.round(p.studio.minutes / start), p.hunt.merged, p.hunt.release, p.hunt.files], [1, 6, 2, 2, FILES.length]);
  assert.deepEqual([minutes(0.2), minutes(7.1), minutes(11), minutes(80), minutes(100)], ['1 min', '8 min', '15 min', '80 min', '2 hours']);
}
console.log('ok  how far you are');

// The playground: every stage is open, starts fresh, comes back with other parcels, and has no studio.
{
  const free = createGame(levels, 11, true), f = free.state;
  levels.forEach((l, n) => {
    free.send('level', n);
    assert.equal(f.level, n);
    const deal = f.deals[n];
    for (const [, a, b] of solve(f.state)) { free.send('press', a); free.send('press', b); }
    assert(f.won && f.starts.length === 0 && f.best === null, `${l.name}: nothing may carry over`);
    free.send('next');
    assert(f.level === n && !f.won && f.deals[n] !== deal && f.state.money === R.COST.startMoney);
  });
  for (const c of ['home', 'friend', 'hire', 'reset']) free.send(c);
  free.send('room', 1);
  assert(!f.home && !f.friend && f.level === levels.length - 1);
  free.send('scale', 1);
  assert(f.scale === 1 && f.state.money === R.COST.startMoney);
  console.log('ok  the playground opens every stage and keeps nothing');
}

// Endless autoplay: an order pays for three or four rounds of the bug hunt, and the cones that are left go to the next order.
{
  const t = createGame(levels, 77, true, true), g = t.state, seen = [], deals = new Set(), rounds = [];
  let money = R.COST.startMoney;
  for (let n = 0; n < 60; n++) {
    seen.push(g.level); deals.add(g.deals[0]);
    assert(g.state.money === money && !g.won);
    t.send('auto');
    for (let i = 0; g.auto && i < 600; i++) t.send('autoStep');
    assert(g.won && !g.bankrupt);
    if (g.level === levels.length - 1) {
      let paid = 0;
      while (t.earned() >= globalThis.PT.HIRE) { t.send('hire'); paid++; }
      rounds.push(paid);
      assert(g.state.money >= R.COST.startMoney, 'the depot keeps its cones');
    }
    money = g.state.money;
    t.send('next');
    assert(!g.ducks && !g.arrived);
    if (!g.level) assert.equal(g.state.delay, R.COST.startDelay);
  }
  assert.deepEqual(seen, Array.from({ length: 60 }, (_, n) => n % levels.length));
  assert.equal(deals.size, 12, 'every order has other parcels');
  assert(rounds.every(n => n === 3 || n === 4), `rounds per order: ${rounds}`);
  const small = createGame(levels, 7, true); small.send('hire'); assert.equal(small.state.acts.length, 0, 'no developer in the playground');
  console.log(`ok  endless autoplay pays for ${rounds.join(', ')} rounds`);
}

// Every page loads what the leaderboard needs before it. Without it, a page also loses the online copy of the game.
{
  const fs = require('node:fs'), root = path.join(__dirname, '..');
  for (const page of fs.readdirSync(root).filter(f => f.endsWith('.html'))) {
    const all = [...fs.readFileSync(path.join(root, page), 'utf8').matchAll(/<script src="js\/([\w-]+)\.js"/g)].map(m => m[1]), at = all.indexOf('ranks');
    if (at >= 0) for (const f of ['score', 'best', 'art']) assert(all.slice(0, at).includes(f), `${page} needs js/${f}.js before js/ranks.js`);
  }
}
console.log('ok  the pages load what the leaderboard needs');
