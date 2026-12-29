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
import '../js/transfer.js';
import { readFileSync } from 'node:fs';
import worker, { weekOf } from '../server/worker.mjs';
const { createGame, levels, solve, scoreOrder, rules: R, isName } = globalThis.PT;

// Plays an order on hints. before(game, stage) may make a mess first.
function play(seed, before = () => {}) {
  const game = createGame(levels, seed), g = game.state;
  levels.forEach((l, n) => {
    before(game, n);
    while (!g.won) for (const [act, a, b] of solve(g.state, { limit: 2000 }) || solve(g.state, { mixed: true, limit: 2000 })) {
      if (act === 'move') { game.send('press', a); game.send('press', b); } else game.send('send');
    }
    if (n < levels.length - 1) game.send('next');
  });
  return game;
}
const scoreOf = game => scoreOrder(levels, game.state.deals, game.state.log);

const clean = play(3), best = scoreOf(clean);
const most = levels.reduce((n, l) => n + l.racks.join('').length / 2, 0);
assert.deepEqual(best, { parcels: most, profit: clean.state.state.money - R.COST.startMoney, days: 1 });
const copy = createGame(levels); copy.load(JSON.parse(JSON.stringify(clean.save())));
assert.deepEqual(scoreOf(copy), best, 'a reload keeps the score');
const shop = play(3, (game, n) => { if (n === 1) game.send('scale', 1); });
assert(shop.state.owned[1]); assert.deepEqual(scoreOf(shop), best, 'a scale does not cost profit');
const again = play(3, (game, n) => { if (n === 0) { game.send('press', 0); game.send('throwOut'); game.send('restart'); } });
assert.deepEqual(scoreOf(again), best, 'a restart starts over');
const thrown = play(3, (game, n) => { if (n === 0) { game.send('press', 0); game.send('throwOut'); } });
assert.equal(scoreOf(thrown).profit, best.profit - R.COST.throwOut);
const lazy = play(3, game => { game.send('auto'); while (game.state.auto) game.send('autoStep'); });
assert.equal(scoreOf(lazy).parcels, 0, 'parcels of the creatures do not count');
const half = play(3, (game, n) => { if (n === 4) { game.send('auto'); while (game.state.auto) game.send('autoStep'); } });
assert.equal(scoreOf(half).parcels, most - 16);
clean.send('next'); clean.send('next'); assert(scoreOf(clean)); clean.send('next'); assert.equal(clean.state.log.length, 0); assert.equal(scoreOf(clean), null, 'a new order has no score yet');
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
assert.deepEqual((await ask('/board')).employee, { week: [], all: [], last: null }, 'makes its own tables');
let r = await ask('/order', { ...ann, ...good });
assert.equal(r.status, 200); assert.equal(r.allowed, home);
assert.deepEqual(r.employee.week, [{ name: 'Ann', orders: 1, ...best }]);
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
env.NOW += WEEK;
r = await ask('/board'); assert(!r.employee.week.length && r.employee.last.name === 'Bobby' && r.employee.all.length === 2, 'a new week, and last week has its winner');
sql.exec("UPDATE players SET hidden = 1 WHERE name = 'Bobby'"); r = await ask('/board'); assert(r.employee.last.name === 'Ann' && r.employee.all.length === 1, 'a hidden name is nowhere');
// Monday's post.
const posts = [], real = globalThis.fetch;
globalThis.fetch = async (url, init) => { posts.push([url, JSON.parse(init.body.get('payload_json')), new Uint8Array(await init.body.get('files[0]').arrayBuffer())]); return { ok: posts.length < 2, status: 404 }; };
await worker.scheduled({ scheduledTime: env.NOW }, env); assert.equal(posts.length, 0, 'no webhook, no post');
env.DISCORD_WEBHOOK = 'https://discord.example/secret';
await worker.scheduled({ scheduledTime: env.NOW + 5 * WEEK }, env); assert.equal(posts.length, 0, 'no winner, no post');
await worker.scheduled({ scheduledTime: env.NOW }, env);
assert(posts[0][1].content.startsWith(`**Ann** is Employee of the week: ${most} parcels sorted, in 1 order.`)); assert(posts[0][1].content.endsWith('\n-# A community game by jonwtr, not an official Synthux product.')); assert.deepEqual(posts[0][1].allowed_mentions, { parse: [] });
assert.deepEqual([...posts[0][2].slice(1, 4)], [80, 78, 71]);
await assert.rejects(worker.scheduled({ scheduledTime: env.NOW }, env), e => /404/.test(e.message) && !e.message.includes('example'));
posts.length = 0;
assert.equal((await ask('/test', { webhook: 'https://discord.example/other' })).error, 'webhook'); assert.equal((await ask('/test', {})).status, 403); assert.equal(posts.length, 0, 'only for who knows the address');
assert.equal((await ask('/test', { webhook: env.DISCORD_WEBHOOK })).status, 200); assert(posts[0][1].content.startsWith('Test, not a real result. **Ann**'));
globalThis.fetch = async () => ({ ok: false, status: 401 }); r = await ask('/test', { webhook: env.DISCORD_WEBHOOK }); assert(r.status === 502 && r.error.includes('401') && !r.error.includes('example'));
globalThis.fetch = real;
r = await ask('/forget', { key: ann.key }); assert(!r.employee.all.length && !r.employee.last);
assert.equal(sql.prepare('SELECT count(*) n FROM orders').get().n, 2, 'only the orders of the other one are left');
for (let i = 0; i < 40; i++) sql.prepare('INSERT INTO orders VALUES ((SELECT id FROM players), ?, ?)').run('x' + i, env.NOW);
assert.equal((await ask('/order', { ...bob, ...order(play(5)) })).status, 429);
env.LIMIT = { limit: async () => ({ success: false }) }; assert.equal((await ask('/forget', bob)).status, 429);
console.log('ok  the server adds up, ranks by week and all time, and forgets');
