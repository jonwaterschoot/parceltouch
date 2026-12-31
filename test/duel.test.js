/* Plays the warehouse duel without a browser. Run: npm test */
const assert = require('node:assert');
const path = require('node:path');
for (const f of ['deal', 'duel']) require(path.join(__dirname, '..', 'js', f + '.js'));
const { createDuel, random, DUEL } = globalThis.PT;
const count = stacks => stacks.flatMap(s => s.rows.flat()).filter(Boolean).length, text = x => JSON.stringify(x);

let throws = 0, hits = 0, falls = 0, own = 0;
let took = 0, stuck = 0, lamps = 0;
const why = { hits: 0, delay: 0 }, winners = [0, 0], MATCHES = 16;
for (let seed = 1; seed <= MATCHES; seed++) {
  const duel = createDuel(seed), g = duel.state, wild = random(seed);
  let e = null;
  duel.on(x => { if (x.type === 'throw') e = x; });
  for (let n = 0; g.phase !== 'done'; n++) {
    assert(n < 400, 'a duel comes to an end');
    for (let i = n * 53 % 240, had = count(g.stacks), picked = g.picked; i >= 0; i--) { duel.send('pass'); assert(had - count(g.stacks) === (g.picked && !picked ? 1 : 0), 'the crane takes one parcel per turn'); }
    const who = g.turn, round = g.round, before = text(g), had = count(g.stacks), late = g.delay[who], points = [...g.points];
    const [a, f] = n % 4 ? duel.think() : [wild() % 128, wild() % 128];
    assert.equal(text(duel.fly(a, f)), text(duel.fly(a, f)));
    assert.equal(text(g), before, 'trying a throw changes nothing');
    duel.send('throw', a, f);
    throws++;
    assert(e.path.length && e.path.every(([x, y]) => x >= 0 && x <= DUEL.W && y <= DUEL.FLOOR), 'a duck stays in the warehouse');
    const gone = e.events.flatMap(x => x.type === 'knock' || x.type === 'fall' ? x.gone : []);
    const lying = e.events.filter(x => x.type === 'fall').reduce((n, x) => n + Math.min(x.rack.w, x.gone.length - x.loose.length), 0); // of a fallen rack, one row stays
    const away = e.events.filter(x => x.type === 'take').length, dropped = e.events.filter(x => x.type === 'claw' && x.kind).length;
    assert.equal(e.scene.length, e.path.length);
    took += away; stuck += e.stuck; lamps += e.events.filter(x => x.type === 'lamp').length;
    if (e.stuck) assert(e.hit < 0 && e.path.at(-1)[1] < DUEL.ROOF + 5);
    for (const x of e.events) if (x.type === 'knock') assert(x.gone.length, 'a hard hit always takes a parcel');
    assert.equal(count(g.stacks), had - gone.length + lying - away);
    assert.equal(g.delay[who] - late, e.hours);
    assert.equal(!!e.hours, gone.length + dropped > 0, 'only parcels that go cause delay');
    for (const s of g.stacks) if (s.type === 'pallet') for (let i = 0; i < s.w; i++) { const c = s.rows.map(r => +!!r[i]).join(''); assert(!c.includes('01'), 'nothing floats above a pallet'); }
    if (e.hit >= 0) { points[1 - e.hit]++; hits++; own += e.hit === who; }
    assert.deepEqual(g.points, points);
    falls += e.events.filter(x => x.type === 'fall').length;
    duel.send('throw', a, f);
    assert.equal(g.phase, 'fly', 'the next one waits until this one has settled');
    duel.send('settle');
    if (g.phase === 'done') break;
    assert.equal(g.turn, e.hit >= 0 ? e.hit : 1 - who);
    assert.equal(g.round, round + (e.hit >= 0));
    if (e.hit >= 0 && g.ducks[0] && g.ducks[1]) { const same = duel.fly(...g.aims[g.turn]); assert(same.hit !== 1 - g.turn || same.events.length > 1, 'the last aim does not hit right away in the next round'); }
  }
  assert(g.why === 'hits' ? g.points[g.winner] === DUEL.WINS : g.delay[1 - g.winner] >= DUEL.LIMIT);
  why[g.why]++; winners[g.winner]++;
}
assert(hits && falls && took && stuck && lamps && winners[0] && winners[1] && why.hits > why.delay);
const duel = createDuel(3), g = duel.state;
for (const t of [[-1, 5], [5, 128], [1.5, 5], [NaN, 5], ['5', 5], []]) duel.send('throw', ...t);
duel.send('settle');
assert(g.phase === 'aim' && g.ducks[0] === 0, 'only whole numbers from 0 to 127, and no turn is skipped');
console.log(`Warehouse duel: ${MATCHES} duels, ${Math.round(throws / MATCHES)} throws each on average. ${why.hits} won by hits, ${why.delay} by delay, ${falls} racks fell, ${own} of ${hits} hits were on the thrower. ${stuck} ducks got stuck.`);
