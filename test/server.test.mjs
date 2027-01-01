/* Run: node test/server.test.mjs
   Plays whole orders and sends them to the leaderboard server, with SQLite in memory instead of Cloudflare's database. */
import assert from 'node:assert';
import '../js/rules.js';
import '../js/solver.js';
import '../js/deal.js';
import '../js/levels.js';
import '../js/scales.js';
import '../js/collection.js';
import '../js/band.js';
import '../js/score.js';
import '../js/game.js';
import '../js/bugs.js';
import '../js/throw.js';
import '../js/best.js';
import '../js/transfer.js';
import { readFileSync } from 'node:fs';
import worker, { weekOf } from '../server/worker.mjs';
const { PT } = globalThis, { createGame, levels, solve, scoreOrder, rules: R, isName } = globalThis.PT;

// Plays an order on hints. before(game, stage) may make a mess first.
function play(seed, before = () => {}) {
  const game = createGame(levels, seed), g = game.state;
  levels.forEach((l, n) => {
    before(game, n);
    while (!g.won) for (const [act, a, b] of solve(g.state, { limit: 2000 }) || solve(g.state, { mixed: true, limit: 2000 })) {
      if (act === 'move') { game.send('press', a); game.send('press', b); } else game.send('send');
    }
    if (n < levels.length - 1) { game.send('next'); game.send('next'); } // past the ducks
  });
  return game;
}
const scoreOf = game => scoreOrder(levels, game.state.deals, game.state.log);

const clean = play(3), best = scoreOf(clean);
const most = levels.reduce((n, l) => n + l.racks.join('').length / 2, 0);
assert.deepEqual([best.parcels, best.profit, best.days], [most, clean.state.state.money - R.COST.startMoney, 1]);
assert.deepEqual([best.parts.days, best.parts.loads, best.score], [500, 200, 700 + best.parts.moves]); assert(best.parts.moves > 240 && best.parts.moves <= 300);
const copy = createGame(levels); copy.load(JSON.parse(JSON.stringify(clean.save())));
assert.deepEqual(scoreOf(copy), best, 'a reload keeps the score');
const shop = play(3, (game, n) => { if (n === 1) game.send('scale', 1); });
assert(shop.state.owned[1]); assert.deepEqual(scoreOf(shop), best, 'a scale does not cost profit');
const again = play(3, (game, n) => { if (n === 0) { game.send('press', 0); game.send('throwOut'); game.send('restart'); } });
assert.deepEqual(scoreOf(again), best, 'a restart starts over');
const thrown = play(3, (game, n) => { if (n === 0) { game.send('press', 0); game.send('throwOut'); } });
assert.equal(scoreOf(thrown).profit, best.profit - R.COST.throwOut); assert.equal(scoreOf(thrown).parts.days, 475);
const pushed = scoreOf(play(3, (game, n) => { if (n === 1) game.send('push', 0); }));
assert.deepEqual([pushed.days, pushed.parts.days], [2, 475], 'a day late costs 25');
// Hints count as moves, once for the same place, and stay after a restart and a reload.
const helped = play(3, (game, n) => { if (n === 0) for (let i = 0; i < 9; i++) { game.send('hint'); if (i === 5) game.send('restart'); if (i > 1) { const [m] = solve(game.state.state); game.send('press', m[1]); game.send('press', m[2]); } } });
assert(helped.state.hints[0] > 5); { const h = helped.state, s = scoreOrder(levels, h.deals, h.log, h.hints); assert(s.moves === scoreOf(helped).moves + h.hints[0] && s.parts.moves < scoreOf(helped).parts.moves); }
const twice = createGame(levels, 3); twice.send('hint'); twice.send('hint'); assert.deepEqual(twice.state.hints, [1]);
{ const c = createGame(levels); c.load(JSON.parse(JSON.stringify(helped.save()))); assert.equal(c.state.hints[0], helped.state.hints[0]); }
for (const odd of [null, 7, ['x', -4, 1e99, {}, 0.5]]) assert.equal(scoreOrder(levels, clean.state.deals, clean.state.log, odd).parts.days, 500);
const lazy = play(3, game => { game.send('auto'); while (game.state.auto) game.send('autoStep'); });
assert.equal(scoreOf(lazy).parcels, 0, 'parcels of the creatures do not count'); assert.equal(scoreOf(lazy).score, 0);
const half = play(3, (game, n) => { if (n === 4) { game.send('auto'); while (game.state.auto) game.send('autoStep'); } });
assert.equal(scoreOf(half).parcels, most - 16); assert.deepEqual([scoreOf(half).parts.days, scoreOf(half).parts.loads], [400, 160]);
clean.send('survey'); assert(!clean.state.surveyed, 'not before the parcel is open');
clean.send('next'); clean.send('next'); assert(scoreOf(clean));
clean.send('survey'); assert(clean.state.surveyed);
{ const c = createGame(levels); c.load(JSON.parse(JSON.stringify(clean.save()))); assert(c.state.surveyed, 'the answer stays'); c.send('next'); assert(!c.state.surveyed && !c.state.hints.length); }
// The customer: luck, but the same answer for the same order, and fair over many orders.
const { random, answer, GAMES } = globalThis.PT, ANSWERS = GAMES.order.answers, survey = deals => answer('order', deals), asked = new Map(), next = random(9);
for (const [id, x] of Object.entries(GAMES).filter(x => !x[1].high)) { assert.equal(x.answers.reduce((n, a) => n + a.points, 0), 0, id); assert(x.answers.every(a => Math.abs(a.points) <= PT.LUCK && a.text.length < 170), id); assert.equal(Object.values(x.parts).reduce((n, p) => n + p[1], 0), 1000, id); }
assert.equal(survey(clean.state.deals), survey([...clean.state.deals]));
for (let i = 0; i < 2800; i++) { const a = survey(levels.map(l => globalThis.PT.written(l) + next())); asked.set(a, (asked.get(a) || 0) + 1); }
assert.equal(asked.size, ANSWERS.length); assert([...asked.values()].every(n => n > 140 && n < 260));
 clean.send('next'); assert.equal(clean.state.log.length, 0); assert.equal(scoreOf(clean), null, 'a new order has no score yet');
console.log(`ok  a clean order counts ${most} parcels and ${best.profit} cones`);

const order = game => ({ deals: game.state.deals, log: game.state.log });
const good = order(play(3));
for (const bad of [
  { ...good, deals: good.deals.map(n => n + 1) }, { ...good, deals: [] }, { ...good, deals: [1.5, 2, 3, 4, 5] }, { ...good, deals: ['1', 2, 3, 4, 5] },
  { ...good, log: good.log.slice(1) }, { ...good, log: good.log.map(a => a.slice(1)) }, { ...good, log: good.log.map(a => a.slice(0, -1)) },
  { ...good, log: good.log.map(() => [['move', 'length', 0]]) }, { ...good, log: good.log.map(() => [['constructor', 0]]) }, { ...good, log: [null, 1, 2, 3, 4] }, { ...good, log: good.log.map(() => [null]) },
]) assert.equal(scoreOrder(levels, bad.deals, bad.log), null);
for (const n of ['Jo', 'jonwtr', 'Moss Owl 42', 'Zoë', 'a.b-c_d']) assert(isName(n), n);
for (const n of ['', 'a', ' ab', 'ab ', '<b>x</b>', 'a\nb', 'x'.repeat(17), 7, null]) assert(!isName(n), String(n));
// A file of a saved game may hold anything.
const { readSave } = globalThis.PT, pack = (saves, more) => JSON.stringify({ app: 'parceltouch', v: 1, saves, ...more });
const mine = { parceltouch: { game: JSON.parse(JSON.stringify(half.save())), ranks: { key: 'k' } }, 'parceltouch-bugs': { points: 3 } };
assert.deepEqual(readSave(pack(mine)), mine);
assert.deepEqual(Object.keys(readSave(pack({ ...mine, other: {}, 'parceltouch-bugs': 7 }))), ['parceltouch'], 'only its own entries');
for (const bad of ['', '[]', 'null', '{}', pack(mine, { v: 2 }), pack(mine, { app: 'x' }), pack(null), pack({ parceltouch: [] }), pack({ parceltouch: { game: { v: 2, level: 'length', acts: [], starts: [] } } })]) assert.equal(readSave(bad), null, bad.slice(0, 60));
console.log('ok  a saved game travels in a file, and broken files are refused');

for (const t of globalThis.PT.TITLES) for (const n of [1, 1050]) assert(globalThis.PT.card({ title: t.name, name: 'Moss Owl', line: t.line({ parcels: n, points: n, prs: n, cones: n, score: n, days: n, note: n }) }).px.length, t.id);
const art = readFileSync(new URL('../js/art.js', import.meta.url), 'utf8');
for (const c of Object.entries(globalThis.PT.CARD_COLOURS)) assert(art.includes(`${c[0]}:'${c[1]}'`), 'the card has the colours of art.js');
assert(globalThis.PT.card({ title: 'x', name: 'Жук', line: '1' }).px.length, 'a name the font does not have is left out');
console.log('ok  made-up orders and names are refused');

const { DatabaseSync } = await import('node:sqlite').catch(() => ({}));
if (!DatabaseSync) { console.log('--  no node:sqlite in this Node.js, the server itself is not tested'); process.exit(); }

// The part of D1 that the server uses.
const sql = new DatabaseSync(':memory:');
const stmt = (text, args = []) => ({ bind: (...a) => stmt(text, a), all: () => ({ results: sql.prepare(text).all(...args).map(r => ({ ...r })) }), first: async () => sql.prepare(text).get(...args) ?? null });
const DB = { prepare: text => stmt(text), async batch(list) { sql.exec('BEGIN'); try { const r = list.map(s => s.all()); sql.exec('COMMIT'); return r; } catch (e) { sql.exec('ROLLBACK'); throw e; } } };
const MONDAY = Date.UTC(2026, 11, 28), WEEK = 7 * 864e5;
assert(weekOf(MONDAY) === weekOf(MONDAY + WEEK - 1) && weekOf(MONDAY - 1) === weekOf(MONDAY) - 1, 'weeks start on Monday');
const env = { DB, NOW: MONDAY }, home = 'https://jonwaterschoot.github.io';
async function ask(path, body, origin = home) {
  const res = await worker.fetch(new Request('https://x' + path, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: { Origin: origin } }), env);
  return { status: res.status, allowed: res.headers.get('Access-Control-Allow-Origin'), ...await res.json() };
}
const ann = { key: 'a'.repeat(36), name: 'Ann' }, bob = { key: 'b'.repeat(36), name: 'Bob' };
{ const { status, allowed, ...lists } = await ask('/board'); assert.deepEqual(Object.keys(lists), PT.TITLES.map(t => t.id)); for (const l of Object.values(lists)) assert.deepEqual(l, { week: [], all: [], last: null }, 'makes its own tables'); }
assert.deepEqual((({ all, weeks }) => ({ all, weeks }))(await ask('/numbers')), { all: { players: 0, orders: 0, parcels: 0, prs: 0, donated: 0, visitors: 0, stages: 0, rounds: 0 }, weeks: [] });
let r = await ask('/order', { ...ann, ...good });
assert.equal(r.status, 200); assert.equal(r.allowed, home);
assert.deepEqual(r.employee.week, [{ name: 'Ann', orders: 1, parcels: best.parcels, profit: best.profit, days: 1 }]);
r = await ask('/order', { ...ann, ...good }); assert(r.again && r.employee.week[0].orders === 1, 'the same order counts once');
for (const [status, error, x] of [[400, 'order', { ...bob, ...good, deals: [1, 2, 3, 4, 5] }], [400, 'profit', { ...bob, ...order(lazy) }], [409, 'taken', { ...bob, ...good, name: 'a.N n' }], [400, 'name', { ...bob, ...good, name: 'Synthux' }], [400, 'name', { ...bob, ...good, name: 'sh1t' }], [400, 'key', { ...good, name: 'Bob' }], [400, 'order', 7]]) {
  r = await ask('/order', x); assert.deepEqual([r.status, r.error], [status, error]);
}
assert.equal((await ask('/order', { ...bob, ...good }, 'https://elsewhere.example')).status, 403);
assert.equal((await ask('/nothing')).status, 404);
await ask('/order', { ...bob, ...order(thrown) }); r = await ask('/order', { ...bob, ...order(half), deals: half.state.deals });
assert(r.again, 'the same layouts are the same order');
r = await ask('/order', { ...bob, name: 'Bobby', ...order(play(4)) });
assert.deepEqual(r.employee.week.map(x => [x.name, x.orders, x.parcels]), [['Bobby', 2, 2 * most], ['Ann', 1, most]]);
// Best order: one row for each player, and only a better one changes it.
{
  const pt = game => scoreOf(game).score, said = game => survey(game.state.deals).points, two = Math.max(pt(thrown), pt(play(4)));
  assert.deepEqual(r.order.week.map(x => x.name).sort(), ['Ann', 'Bobby']); assert.equal(r.order.all.find(x => x.name === 'Bobby').score, two); assert.equal(r.order.week[0].survey, null);
  const cy = { key: 'c'.repeat(36), name: 'Cy' }, bad = play(8, (game, n) => { for (let i = 0; i < 2; i++) game.send('push', n + i); }), mine = async () => (await ask('/board')).order.week.find(x => x.name === 'Cy');
  await ask('/order', { ...cy, ...order(bad), survey: true }); assert.deepEqual(await mine(), { name: 'Cy', score: pt(bad) + said(bad), survey: said(bad), note: bad.state.state.delay });
  await ask('/order', { ...cy, ...order(play(9)) }); assert.equal((await mine()).score, pt(play(9)));
  await ask('/order', { ...cy, ...order(play(10, (game, n) => { for (let i = 0; i < 2; i++) game.send('push', n + i); })) }); assert.equal((await mine()).score, pt(play(9)), 'a worse one changes nothing');
  await ask('/forget', { key: cy.key }); assert.equal(await mine(), undefined);
  sql.exec('DROP TABLE tops'); assert.equal((await ask('/board')).status, 200, 'the database from before the best orders');
}
env.NOW += WEEK;
r = await ask('/board'); assert(!r.employee.week.length && r.employee.last.name === 'Bobby' && r.employee.all.length === 2, 'a new week, and last week has its winner');
sql.exec("UPDATE players SET hidden = 1 WHERE name = 'Bobby'"); r = await ask('/board'); assert(r.employee.last.name === 'Ann' && r.employee.all.length === 1, 'a hidden name is nowhere');
// Monday's post.
const posts = [], real = globalThis.fetch;
globalThis.fetch = async (url, init) => { posts.push([url, JSON.parse(init.body.get('payload_json')), new Uint8Array(await init.body.get('files[0]').arrayBuffer())]); return { ok: posts.length < 2, status: 404, json: async () => ({ id: '77' }) }; };
await worker.scheduled({ scheduledTime: env.NOW + 5 * 6e4 }, env); assert.equal(posts.length, 0, 'no webhook, no post');
env.DISCORD_WEBHOOK = 'https://discord.example/secret';
await worker.scheduled({ scheduledTime: env.NOW + 5 * WEEK + 5 * 6e4 }, env); assert.equal(posts.length, 0, 'no winner, no post');
await worker.scheduled({ scheduledTime: env.NOW + 5 * 6e4 }, env);
assert(posts[0][1].content.startsWith(`**Ann** is Employee of the week: ${most} parcels sorted. A new week`)); assert(posts[0][1].content.endsWith('\n-# A community game by jonwtr, not an official Synthux product.')); assert.deepEqual(posts[0][1].allowed_mentions, { parse: [] });
assert.deepEqual([...posts[0][2].slice(1, 4)], [80, 78, 71]); assert.equal(posts[0][0], 'https://discord.example/secret?wait=true');
await assert.rejects(worker.scheduled({ scheduledTime: env.NOW + 5 * 6e4 }, env), e => /404/.test(e.message) && !e.message.includes('example'));
posts.length = 0;
assert.equal((await ask('/test', { webhook: 'https://discord.example/other' })).error, 'webhook'); assert.equal((await ask('/test', {})).status, 403); assert.equal(posts.length, 0, 'only for who knows the address');
r = await ask('/test', { webhook: env.DISCORD_WEBHOOK }); assert.deepEqual([r.status, r.message, posts.length], [200, '77', 1], 'one post, and its id'); assert(posts[0][1].content.startsWith(`Test, not a real result.\n**Titles of the week**\nEmployee: **Ann**, ${most} parcels sorted\nNerd: **Moss Owl**, `));
for (const t of PT.TITLES) assert(t.name.replace(' of the week', '').length <= 28 && t.line({ parcels: 1095, points: 1050, prs: 40, cones: 1050, score: 1000, note: 99 }).length <= 28, `${t.id} fits on the picture`);
globalThis.fetch = async () => ({ ok: false, status: 401 }); r = await ask('/test', { webhook: env.DISCORD_WEBHOOK }); assert(r.status === 502 && r.error.includes('401') && !r.error.includes('example'));
globalThis.fetch = real;
// Pull requests of the bug hunt.
// last: each hit comes just before the creatures leave.
function hunt(seed, merged = 0, broken = 0, timed = true, last = false) {
  const h = PT.createHunt(seed, merged, -1, false, 0, timed), g = h.state;
  h.send('next');
  while (g.phase === 'hunt') { if (h.kind() === 'throw') { h.send('throw', ...h.best()); h.send('settle'); continue; } h.send('beat'); if (g.out.length && (!last || g.until - g.beat === 1)) h.send('hit', g.broken < broken ? g.out.find(c => c.place !== g.out.find(c => c.bug).place).place : g.out.find(c => c.bug).place); }
  return { seed, merged, hits: g.hits, tempo: 100, real: false, ...(timed && { timed }) };
}
sql.exec('UPDATE players SET hidden = 0');
r = await ask('/hunt', { ...ann, prs: [hunt(11), { ...hunt(12, 1), real: true }, hunt(13, 2, 3)], gifts: [] });
assert.deepEqual([r.prs, r.bad, r.nerd.week], [3, 0, [{ name: 'Ann', prs: 3, points: 7 + 8 + 4 }]], JSON.stringify(r));
r = await ask('/hunt', { ...ann, prs: [hunt(11), hunt(14), hunt(14)] }); assert.deepEqual([r.nerd.week[0].prs, r.nerd.week[0].points], [4, 26], 'a pull request counts once');
const pr = hunt(15);
// Pull requests from before the timer line have no mark, and keep the times of then.
const eve = { key: 'e'.repeat(36), name: 'Eve' };
const old = hunt(21, 0, 0, false, true);
r = await ask('/hunt', { ...eve, prs: [old, hunt(22, 0, 0, true, true)] }); assert.deepEqual([r.prs, r.bad], [2, 0]);
r = await ask('/hunt', { ...eve, prs: [{ ...old, timed: true }] }); assert.equal(r.bad, 1);
await ask('/forget', { key: eve.key });
// Best round: without the tempo, and only for rounds by the times of now.
{
  const fay = { key: 'f'.repeat(36), name: 'Fay' }, row = async () => (await ask('/board')).hunt.all.find(x => x.name === 'Fay');
  const worth = pr => PT.scoreHunt(PT.replayHunt(pr.seed, pr.merged, pr.hits)), good = hunt(41), hurt = hunt(42, 1, 3), said = answer('hunt', [42, 1]).points;
  await ask('/hunt', { ...fay, prs: [old] }); assert.equal(await row(), undefined);
  assert.deepEqual([worth(good).parts.clean, worth(good).parts.ducks, worth(good).score > 900, worth(hurt).parts.clean], [400, 200, true, 250]);
  await ask('/hunt', { ...fay, prs: [{ ...hurt, review: true }] }); assert.deepEqual(await row(), { name: 'Fay', score: worth(hurt).score + said, survey: said, note: 3 });
  await ask('/hunt', { ...fay, prs: [{ ...good, tempo: 200, real: true }] }); assert.deepEqual(await row(), { name: 'Fay', score: worth(good).score, survey: null, note: 0 });
  await ask('/forget', { key: fay.key }); assert.equal(await row(), undefined);
}
// A new game needs only an entry in js/best.js, with play().
{
  const gus = { key: 'g'.repeat(36), name: 'Gus', game: 'order' }, run = { id: 7, score: 600 };
  assert.equal((await ask('/run', { ...gus, run })).status, 400, 'orders have their own path'); assert.equal((await ask('/run', { ...gus, game: 'constructor', run })).status, 400);
  GAMES.order.play = r => Number.isInteger(r?.id) && r.score <= 1000 ? { id: r.id, score: r.score, note: 2, luck: [r.id] } : null;
  for (const bad of [null, 7, {}, { id: 1, score: 1001 }]) assert.equal((await ask('/run', { ...gus, run: bad })).error, 'order');
  let x = await ask('/run', { ...gus, run, survey: true }); assert.equal(x.order.all.find(y => y.name === 'Gus').score, 600 + answer('order', [7]).points);
  x = await ask('/run', { ...gus, run: { id: 7, score: 900 } }); assert(x.again); x = await ask('/run', { ...gus, run: { id: 8, score: 900 } }); assert.deepEqual(x.order.all.find(y => y.name === 'Gus'), { name: 'Gus', score: 900, survey: null, note: 2 });
  delete GAMES.order.play; await ask('/forget', { key: gus.key });
}
// Pinball: a plain high score, that the server finds by playing the game again.
{
  const pip = { key: 'p'.repeat(36), name: 'Pip', game: 'pinball' }, games = [3, 4].map(seed => {
    const game = PT.createPinball(seed); game.send('start');
    while (game.state.phase !== 'over') { game.think(); game.tick(); }
    return { run: { seed, log: game.log }, score: game.state.score };
  }).sort((a, b) => b.score - a.score);
  for (const run of [null, {}, { seed: 3 }, { seed: 3, log: [5], score: 1e9 }]) assert.equal((await ask('/run', { ...pip, run })).error, 'order');
  let x = await ask('/run', { ...pip, run: games[0].run, survey: true }), row = x.pinball.week.find(y => y.name === 'Pip');
  assert.deepEqual([row.score, row.survey], [games[0].score, null], 'nobody gives an answer for pinball');
  x = await ask('/run', { ...pip, run: games[1].run }); assert.equal(x.pinball.all.find(y => y.name === 'Pip').score, games[0].score, 'only the highest counts');
  await ask('/forget', { key: pip.key });
}
// The ducks in it are checked too, and pull requests of older versions are refused.
const at = pr.hits.findIndex(h => h.length === 3), other = (...h) => pr.hits.map((x, i) => i === at ? h : x), [when, aim, force] = pr.hits[at];
assert(at === 4 && pr.hits.filter(h => h.length === 3).length === 4);
for (const hits of [other(when, 127 - aim, 0), other(when + 1, aim, force), other(when, aim), other(when, aim, 128), other(when, 0), Array(301).fill([when, 1, 1]), 7]) {
  r = await ask('/hunt', { ...ann, prs: [{ ...pr, hits }] }); assert(r.status === 200 && r.bad === 1, JSON.stringify(hits).slice(0, 80));
}
r = await ask('/hunt', { ...ann, prs: [{ level: 2, seed: 31, merged: 6, throws: [[60, 60]], real: false }] }); assert.equal(r.bad, 1);
for (const bad of [null, 7, {}, { ...pr, seed: 16 }, { ...pr, hits: pr.hits.slice(1) }, { ...pr, hits: [1, 2] }, { ...pr, hits: [[1e9, 0]] }, { ...pr, tempo: 1e9 }, { ...pr, tempo: '100' }, { ...pr, merged: -1 }]) {
  r = await ask('/hunt', { ...ann, prs: [bad] }); assert(r.status === 200 && r.bad === 1 && r.nerd.week[0].prs === 4, JSON.stringify(bad).slice(0, 60));
}
assert.equal((await ask('/hunt', { ...ann, prs: Array(11).fill(pr) })).status, 400); assert.equal((await ask('/hunt', { ...bob, name: 'ann', prs: [pr] })).error, 'taken');
// Donations: as many as the profit in checked orders pays for. Ann has 25 cones, so six of 4.
assert.equal(PT.HIRE, 4, 'the server has the price of a developer');
r = await ask('/hunt', { ...ann, gifts: [1, 2, 3] }); assert.deepEqual([r.gifts, r.patron.week], [3, [{ name: 'Ann', gifts: 3, cones: 12 }]]);
r = await ask('/hunt', { ...ann, gifts: [3, 4, 5, 6, 7] }); assert.deepEqual([r.gifts, r.patron.all[0].cones], [4, 24], 'no more than the profit');
r = await ask('/hunt', { key: 'c'.repeat(36), name: 'Cy', gifts: [1] }); assert.equal(r.gifts, 0); assert.equal(sql.prepare("SELECT count(*) n FROM players WHERE name = 'Cy'").get().n, 0);
assert.equal((await ask('/hunt', { ...ann, gifts: ['x'] })).status, 400);
sql.exec("UPDATE players SET hidden = 1 WHERE name = 'Bobby'");
// How much is played. Ann did a bit of everything, and is one player.
r = await ask('/numbers');
assert.deepEqual(r.all, { players: 2, orders: 3, parcels: 3 * most, prs: 4, donated: 6, visitors: 0, stages: 0, rounds: 0 });
assert.deepEqual(r.weeks, [{ from: '2027-01-04', players: 1, orders: 0, parcels: 0, prs: 4, donated: 6, visitors: 0, stages: 0, rounds: 0 }, { from: '2026-12-28', players: 2, orders: 3, parcels: 3 * most, prs: 0, donated: 0, visitors: 0, stages: 0, rounds: 0 }]);
assert(!/Ann|Bob/.test(JSON.stringify(r)), 'no names');
// Visits: 1 more each time, and nothing about who. The database from before has no table for it.
sql.exec('DROP TABLE visits');
for (const x of [{ visitor: true, first: true }, { visitor: true, first: true }, { visitor: true, first: false }, { stage: true }, { stage: true }, { round: true }]) assert.equal((await ask('/count', x)).status, 200);
for (const x of [{}, { first: true }, { visitor: 1 }, { stage: 'x' }, { round: 99 }]) assert.equal((await ask('/count', x)).status, 400);
assert.equal((await ask('/count', { stage: true }, 'https://elsewhere.example')).status, 403);
{ const { all, weeks } = await ask('/numbers'), pick = ({ players, visitors, stages, rounds }) => [players, visitors, stages, rounds]; assert.deepEqual(pick(all), [2, 2, 2, 1]); assert.deepEqual(pick(weeks[0]), [1, 3, 2, 1]); }
assert.deepEqual(sql.prepare('SELECT * FROM visits WHERE week = 0').all().map(x => ({ ...x })), [{ week: 0, visitors: 2, stages: 2, rounds: 1 }]);
// All titles in one post.
posts.length = 0; globalThis.fetch = async (url, init) => { posts.push(JSON.parse(init.body.get('payload_json')).content); return { ok: true, json: async () => ({}) }; };
await worker.scheduled({ scheduledTime: env.NOW + WEEK + 5 * 6e4 }, env);
assert.equal(posts.length, 1); assert.deepEqual(posts[0].split('\n').slice(0, 4), ['**Titles of the week**', 'Nerd: **Ann**, 26 points for 4 PRs', 'Patron: **Ann**, 24 cones to open source', 'Best round: **Ann**, 1000 points, 0 features hit']);
globalThis.fetch = real;
r = await ask('/forget', { key: ann.key }); assert(PT.TITLES.every(t => !r[t.id].all.length && !r[t.id].last));
assert.equal(sql.prepare('SELECT count(*) n FROM orders').get().n, 2, 'only the orders of the other one are left');
for (let i = 0; i < 40; i++) sql.prepare('INSERT INTO orders VALUES ((SELECT id FROM players), ?, ?)').run('x' + i, env.NOW);
assert.equal((await ask('/order', { ...bob, ...order(play(5)) })).status, 429);
// Discord: several browsers become one player, with one copy of the game.
{
  const people = { ann: '11111111', eve: '22222222' }, calls = [], text = pack(mine);
  globalThis.fetch = async (url, init) => {
    calls.push([url, init]);
    const code = init.body?.get('code');
    if (url.endsWith('/token')) return code in people ? Response.json({ access_token: code }) : Response.json({ error: 'invalid_grant' }, { status: 400 });
    if (url.endsWith('/users/@me')) return Response.json({ id: people[init.headers.Authorization.slice(7)], username: 'someone', global_name: 'Some One' });
    return Response.json({});
  };
  const key = c => c.repeat(36), sign = (c, code) => ask('/login', { key: key(c), code, verifier: 'v' });
  const names = async () => (await ask('/board')).employee.all.map(x => [x.name, x.orders]);
  sql.exec('DELETE FROM orders; DELETE FROM players; DELETE FROM totals');
  const app = PT.DISCORD; PT.DISCORD = ''; assert.equal((await sign('1', 'ann')).error, 'no login'); PT.DISCORD = '42'; assert.equal((await sign('1', 'ann')).error, 'no login'); env.DISCORD_SECRET = 'hush\n';
  sql.exec('DROP TABLE devices; DROP TABLE accounts'); // the database from before the login
  await ask('/order', { key: key('1'), name: 'Ann', ...good }); calls.length = 0;
  sql.exec('DROP TABLE devices; DROP TABLE accounts');
  r = await sign('1', 'ann');
  assert.deepEqual([r.status, r.who, r.name, r.save, r.at], [200, 'Some One', 'Ann', null, 0]);
  assert.deepEqual(calls.map(c => c[0].split('/v10')[1]), ['/oauth2/token', '/users/@me', '/oauth2/token/revoke'], 'one code, used once');
  assert.deepEqual(Object.fromEntries(calls[0][1].body), { client_id: '42', client_secret: 'hush', grant_type: 'authorization_code', code: 'ann', redirect_uri: home + '/parceltouch/', code_verifier: 'v' });
  r = await sign('2', 'nobody'); assert.deepEqual([r.status, r.error], [502, 'discord']); assert.equal((await ask('/login', { key: key('2'), code: 'ann' })).status, 400); assert.equal((await ask('/login', { code: 'ann', verifier: 'v' })).error, 'key');
  // The copy.
  assert.equal((await ask('/save', { key: key('2'), save: text, was: 0 })).status, 401); assert.equal((await ask('/open', { key: key('2'), was: 0 })).error, 'out');
  for (const bad of [{ save: 7, was: 0 }, { save: text }, { save: 'x'.repeat(500001), was: 0 }]) assert.equal((await ask('/save', { key: key('1'), ...bad })).status, 400);
  const first = (await ask('/save', { key: key('1'), save: text, was: 0 })).at; assert(first > 0);
  assert.equal((await ask('/save', { key: key('1'), save: 'old', was: 0 })).error, 'newer');
  const second = (await ask('/save', { key: key('1'), save: text + ' ', was: first })).at; assert(second > first, 'two copies in one moment differ');
  // Another browser, with an order of its own.
  await ask('/order', { key: key('2'), name: 'Annie', ...order(play(4)) });
  sql.exec("UPDATE tops SET score = 990 WHERE score <> (SELECT min(score) FROM tops)");
  r = await sign('2', 'ann'); assert.deepEqual([r.name, r.save, r.at], ['Ann', text + ' ', second]);
  assert.deepEqual(await names(), [['Ann', 2]], 'the scores are added up, and the first nickname stays');
  assert.deepEqual((await ask('/board')).order.all.map(x => [x.name, x.score]), [['Ann', 990]], 'and the best order stays');
  r = await ask('/open', { key: key('2'), was: second }); assert(r.at === second && !('save' in r) && r.name === 'Ann'); assert.equal((await ask('/open', { key: key('2'), was: first })).save, text + ' ');
  assert.equal((await ask('/order', { key: key('2'), name: 'Ann', ...good })).again, true, 'an order counts once, from any browser');
  await ask('/order', { key: key('3'), name: 'Copy', ...good }); await sign('3', 'ann'); assert.deepEqual(await names(), [['Ann', 2]], 'the same order twice is not added up');
  // Signed in before the first score.
  await sign('4', 'eve'); await ask('/order', { key: key('5'), name: 'Eve', ...order(play(6)) }); r = await sign('5', 'eve'); assert.equal(r.name, 'Eve');
  assert.equal((await ask('/order', { key: key('4'), name: 'Eve', ...order(play(7)) })).employee.all.find(x => x.name === 'Eve').orders, 2);
  // Eve has a file with the key of Ann: signing in gives nothing of Ann away and takes nothing.
  r = await sign('1', 'eve'); assert.equal(r.name, 'Eve'); assert.deepEqual((await names()).sort(), [['Ann', 2], ['Eve', 2]]);
  assert.equal((await ask('/open', { key: key('2'), was: 0 })).save, text + ' ');
  await ask('/leave', { key: key('2') }); assert.equal((await ask('/open', { key: key('2'), was: 0 })).error, 'out');
  await ask('/forget', { key: key('3') }); assert.deepEqual(await names(), [['Eve', 2]]);
  assert.deepEqual(['accounts', 'devices', 'players'].map(t => sql.prepare(`SELECT count(*) n FROM ${t}`).get().n), [1, 3, 1], 'nothing is left of who left');
  // The day and night shift between two who signed in.
  {
    const S = PT.SHIFTS, luck = random(77), tags = [], shift = (c, what, more) => ask('/duel', { key: key(c), what, ...more });
    Object.assign(people, { gus: '700000001', hal: '700000002', ida: '700000003' });
    sql.exec('DROP TABLE duels; DROP TABLE tags; DROP TABLE opens'); // the database from before the duels
    for (const [c, who] of [['6', 'gus'], ['7', 'hal'], ['8', 'ida']]) await sign(c, who);
    const login = globalThis.fetch;
    let down = false;
    globalThis.fetch = async (url, init) => { if (url !== env.DISCORD_WEBHOOK) return login(url, init); tags.push(JSON.parse(init.body)); return { ok: !down, status: down ? 500 : 204 }; };
    assert.equal((await shift('9', 'list')).error, 'out', 'only with Discord');
    assert.equal((await shift('6', 'tag', { on: true })).error, 'name'); assert.equal((await shift('6', 'start')).error, 'name');
    await shift('6', 'name', { name: 'Gus' }); await shift('7', 'name', { name: 'Hal_9' }); await shift('8', 'name', { name: 'Ida' });
    assert.equal((await shift('8', 'name', { name: 'g.u.s' })).error, 'taken'); assert.equal((await shift('8', 'name', { name: 'synthux' })).error, 'name');
    assert.equal((await shift('6', 'start', { with: 'Hal_9' })).error, 'who', 'nobody is challenged who did not ask for it');
    await shift('7', 'tag', { on: true });
    r = await shift('6', 'list'); assert.deepEqual([r.name, r.tag, r.others, r.games], ['Gus', false, ['Hal_9'], []]);
    r = await shift('6', 'start', { with: 'Hal_9' }); const { id, seed } = r.game; assert(r.game.side === 0 && r.game.names.join() === 'Gus,Hal_9');
    assert.equal((await shift('6', 'start', { with: 'Hal_9' })).error, 'already'); assert.equal((await shift('8', 'look', { id })).error, 'full'); assert.equal((await shift('8', 'stop', { id })).error, 'full');
    const match = { seed, visits: [] };
    assert.equal((await shift('7', 'stack', { id, n: 0, stack: S.shuffle(luck) })).error, 'newer', 'not the turn of Hal');
    while (match.visits.length < S.VISITS) {
      const n = match.visits.length, c = S.who(n) ? '7' : '6', visit = S.visit(match, luck);
      if (n) assert.equal((await shift(c, 'stack', { id, n, stack: S.shuffle(luck) })).error, 'newer', 'first the ducks');
      for (const [i, t] of visit.throws.entries()) {
        if (!i) for (const bad of [[0, 128, 1], [901, 1, 1], [0, 1], 'x', null]) assert.equal((await shift(c, 'throw', { id, n, i, t: bad })).error, 'order');
        assert.equal((await shift(S.who(n) ? '6' : '7', 'throw', { id, n, i, t })).error, 'newer');
        r = await shift(c, 'throw', { id, n, i, t }); assert.equal(r.status, 200, r.error);
        assert.equal((await shift(c, 'throw', { id, n, i, t })).status, 200, 'the same one twice counts once');
        assert.equal((await shift(c, 'throw', { id, n, i, t: [t[0], t[1], (t[2] + 1) % 128] })).error, 'newer', 'no second try');
      }
      match.visits.push(visit);
      if (n === 2) down = true; // Discord is away: the turn still counts
      if (visit.stack) { assert.equal((await shift(c, 'stack', { id, n, stack: { x: [0, 0, 0, 0, 0, 0], at: [1, 2, 3] } })).error, 'order'); const y = await shift(c, 'stack', { id, n, stack: visit.stack }); assert.deepEqual([y.status, y.tagged], [200, n === 0 || n === 4]); }
      down = false;
    }
    assert(r.over && r.tagged);
    const end = S.result(match);
    r = await shift('7', 'list'); assert(r.games[0].over && r.games[0].side === 1); assert.equal(JSON.stringify(r.games[0].visits), JSON.stringify(match.visits.map(v => v.stack ? v : { throws: v.throws })));
    assert.equal(tags.length, 4, 'Gus did not ask for tags');
    assert(tags.every(t => t.content.startsWith('<@700000002> ') && JSON.stringify(t.allowed_mentions) === '{"users":["700000002"]}'));
    assert(tags[0].content.includes('**Gus** challenges you')); assert(tags[3].content.includes(`**Gus** ${end.points[0]}, **Hal\\_9** ${end.points[1]}`), tags[3].content);
    // By a link, for whoever is first.
    r = await shift('6', 'start'); const open = r.game.id;
    assert.equal((await shift('8', 'join', { id: open })).error, 'full', 'not before it is stacked');
    r = await shift('6', 'stack', { id: open, n: 0, stack: S.shuffle(luck) }); assert.equal(r.tagged, false);
    assert.equal((await shift('8', 'look', { id: open })).from, 'Gus'); r = await shift('8', 'join', { id: open }); assert.equal(r.game.side, 1); assert.equal((await shift('7', 'join', { id: open })).error, 'full');
    await shift('8', 'stop', { id: open }); assert.equal((await shift('6', 'look', { id: open })).error, 'gone');
    // For anyone, and everybody can see it. Only from whoever chose that, once it is stacked, and until somebody joins.
    const seen = async () => (await ask('/duels')).open;
    await shift('8', 'start', { with: 'Hal_9', open: true }); assert.equal(sql.prepare('SELECT count(*) n FROM opens').get().n, 0, 'not with a nickname'); await shift('8', 'stop', { id: (await shift('8', 'list')).games[0].id });
    r = await shift('8', 'start', { open: true }); const free = r.game.id; assert.equal(r.game.open, true); assert.deepEqual(await seen(), []);
    await shift('8', 'stack', { id: free, n: 0, stack: S.shuffle(luck) }); assert.deepEqual(await seen(), [{ id: free, name: 'Ida' }]);
    sql.exec("UPDATE players SET hidden = 1 WHERE name = 'Ida'"); assert.deepEqual(await seen(), []); sql.exec("UPDATE players SET hidden = 0 WHERE name = 'Ida'");
    assert.equal((await shift('9', 'join', { id: free })).error, 'out', 'joining needs Discord');
    r = await shift('7', 'join', { id: free }); assert.equal(r.game.open, false); assert.deepEqual(await seen(), []); await shift('7', 'stop', { id: free });
    r = await shift('7', 'start', { open: true }); await shift('7', 'stack', { id: r.game.id, n: 0, stack: S.shuffle(luck) }); assert.equal((await seen()).length, 1);
    await shift('7', 'stop', { id: r.game.id }); assert.deepEqual(await seen(), []); await shift('7', 'list'); assert.equal(sql.prepare('SELECT count(*) n FROM opens').get().n, 0);
    for (let i = 0; i < 8; i++) assert.equal((await shift('6', 'start', { open: true })).status, 200); assert.equal((await shift('6', 'start')).error, 'many');
    // Untick, delete, and what nobody plays.
    await shift('7', 'tag', { on: false }); assert.deepEqual((await shift('8', 'list')).others, []);
    await shift('8', 'start'); env.NOW += 31 * 864e5; assert.equal((await shift('6', 'list')).games.length, 0);
    await shift('8', 'start'); await shift('8', 'tag', { on: true }); for (const c of '678') await ask('/forget', { key: key(c) });
    assert.deepEqual(['duels', 'tags', 'opens'].map(t => sql.prepare(`SELECT count(*) n FROM ${t}`).get().n), [0, 0, 0]);
    console.log('ok  two players take turns by the visit, and only who asked is tagged');
  }
  globalThis.fetch = real; PT.DISCORD = app;
  console.log('ok  Discord joins browsers into one player, and keeps one copy of the game');
}
env.LIMIT = { limit: async () => ({ success: false }) }; assert.equal((await ask('/forget', bob)).status, 429);
console.log('ok  the server adds up, ranks by week and all time, and forgets');
