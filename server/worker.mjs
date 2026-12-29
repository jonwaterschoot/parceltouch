/* The leaderboard, a Cloudflare Worker with a D1 database. See README.md in this folder.
   GET  /board   the lists
   POST /order   { key, name, deals, log }: plays the order again and adds it up. Sending it twice counts once.
   POST /hunt    { key, name, prs, gifts }: pull requests of the bug hunt, played again too, and donated rounds
   POST /forget  { key }: removes a player and everything they sent
   POST /test    { webhook, title }: posts a test card now, for whoever knows the address in DISCORD_WEBHOOK
   On Monday it posts the titles of the week to Discord, when the secret DISCORD_WEBHOOK is set.
   key is a random text that the game makes. Whoever has it owns the nickname. Only its hash is stored. */
import '../js/rules.js';
import '../js/deal.js';
import '../js/levels.js';
import '../js/score.js';
import '../js/bugs.js';
import '../js/throw.js';
import '../js/card.js';

const PT = globalThis.PT;
const ORIGINS = ['https://jonwaterschoot.github.io', 'http://localhost:8080'];
const DAY = 864e5, ROWS = 20, ORDERS_A_DAY = 40, MOST_BYTES = 200000;
const MOST_THROWS = 300; // ducks in one round
const MOST_PRS = 10, HIRE = 4; // pull requests in one post, and the cones for one donated round: PT.HIRE in js/game.js
const ALL = 0; // the week number of the all-time totals

const TABLES = [
  // orders also has the seeds of the bug hunt, as pr:SEED and gift:SEED, so that nothing counts twice.
  // plain: the name without capitals and separators, so that nobody can take one that looks the same.
  'CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, name TEXT NOT NULL, plain TEXT NOT NULL UNIQUE, hidden INTEGER NOT NULL DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS orders (player TEXT NOT NULL, deals TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (player, deals))',
  'CREATE TABLE IF NOT EXISTS totals (week INTEGER NOT NULL, player TEXT NOT NULL, orders INTEGER NOT NULL, parcels INTEGER NOT NULL, profit REAL NOT NULL, days INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (week, player))',
  'CREATE TABLE IF NOT EXISTS pulls (week INTEGER NOT NULL, player TEXT NOT NULL, prs INTEGER NOT NULL, points INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (week, player))',
  'CREATE TABLE IF NOT EXISTS gifts (week INTEGER NOT NULL, player TEXT NOT NULL, gifts INTEGER NOT NULL, cones INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (week, player))',
  'CREATE INDEX IF NOT EXISTS best ON totals (week, parcels DESC)',
];

// Weeks start on Monday, 00:00 UTC. Day 0 of the clock was a Thursday.
export const weekOf = ms => Math.floor((ms / DAY + 3) / 7);

// Not complete, and it cannot be. README.md says how to hide a name.
const BLOCKED = /fuck|shit|cunt|bitch|nigg|fagg|whore|hitler|nazi|porn|kanker|neuk|synthux/;
const plain = name => name.normalize('NFKC').toLowerCase().replace(/[ ._-]/g, '');
const isRude = name => BLOCKED.test(name) || BLOCKED.test(name.replace(/[013457$@!]/g, c => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' })[c]));

const hash = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');
const isKey = key => typeof key === 'string' && key.length >= 32 && key.length <= 64;
class Refused extends Error { constructor(status, reason) { super(reason); this.status = status; } }

// Every list of js/score.js, best first. A tie goes to whoever got there first.
const LISTS = {
  employee: 'SELECT p.name, t.orders, t.parcels, t.profit, t.days FROM totals t JOIN players p ON p.id = t.player WHERE t.week = ? AND p.hidden = 0 ORDER BY t.parcels DESC, t.profit DESC, t.days, t.at LIMIT ?',
  nerd: 'SELECT p.name, t.prs, t.points FROM pulls t JOIN players p ON p.id = t.player WHERE t.week = ? AND p.hidden = 0 ORDER BY t.points DESC, t.prs, t.at LIMIT ?',
  patron: 'SELECT p.name, t.gifts, t.cones FROM gifts t JOIN players p ON p.id = t.player WHERE t.week = ? AND p.hidden = 0 ORDER BY t.cones DESC, t.at LIMIT ?',
};

async function board(db, now) {
  const week = weekOf(now), names = Object.keys(LISTS);
  const rows = (await db.batch(names.flatMap(id => [[week, ROWS], [ALL, ROWS], [week - 1, 1]].map(x => db.prepare(LISTS[id]).bind(...x))))).map(r => r.results);
  return Object.fromEntries(names.map((id, i) => [id, { week: rows[i * 3], all: rows[i * 3 + 1], last: rows[i * 3 + 2][0] || null }]));
}

// The id of whoever has this key. Throws when the nickname cannot be theirs.
async function player(db, key, name) {
  if (!isKey(key)) throw new Refused(400, 'key');
  if (!PT.isName(name) || isRude(plain(name))) throw new Refused(400, 'name');
  const id = await hash(key);
  if (await db.prepare('SELECT id FROM players WHERE plain = ? AND id <> ?').bind(plain(name), id).first()) throw new Refused(409, 'taken');
  return id;
}
const saveName = (db, id, name) => db.prepare('INSERT INTO players (id, name, plain) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name, plain = excluded.plain').bind(id, name, plain(name));
const trim = name => typeof name === 'string' ? name.trim() : name;
// How many of these a player sent in the last day. like: what they are called in the table orders.
const today = async (db, id, now, like) => (await db.prepare(`SELECT count(*) AS n FROM orders WHERE player = ? AND at > ? AND deals ${like}`).bind(id, now - DAY).first()).n;

async function addOrder(db, now, { key, name, deals, log }) {
  name = trim(name);
  const id = await player(db, key, name), score = PT.scoreOrder(PT.levels, deals, log);
  if (!score) throw new Refused(400, 'order');
  if (!PT.counts(score)) throw new Refused(400, 'profit');
  const week = weekOf(now), order = deals.join();
  if (await db.prepare('SELECT 1 FROM orders WHERE player = ? AND deals = ?').bind(id, order).first()) return { score, again: true };
  if (await today(db, id, now, "NOT LIKE '%:%'") >= ORDERS_A_DAY) throw new Refused(429, 'busy');

  // One transaction. The order goes first: when it is there already, nothing is added up.
  const add = `INSERT INTO totals (week, player, orders, parcels, profit, days, at) VALUES (?, ?, 1, ?, ?, ?, ?)
    ON CONFLICT (week, player) DO UPDATE SET orders = orders + 1, parcels = parcels + excluded.parcels, profit = profit + excluded.profit, days = days + excluded.days, at = excluded.at`;
  await db.batch([
    db.prepare('INSERT INTO orders (player, deals, at) VALUES (?, ?, ?)').bind(id, order, now),
    saveName(db, id, name),
    ...[week, ALL].map(w => db.prepare(add).bind(w, id, score.parcels, score.profit, score.days, now)),
  ]);
  return { score };
}

// Points for a pull request, or 0 when its hits or throws do not fill it. The tempo and the real Simple Touch are what the browser says.
function pointsOf(pr) {
  const whole = (n, from, to) => Number.isInteger(n) && n >= from && n <= to;
  if (!pr || !whole(pr.seed, 1, 0xffffffff) || !whole(pr.merged, 0, 1e6)) return 0;
  if (pr.level) { // the duck throw
    if (!whole(pr.level, 2, 3) || !Array.isArray(pr.throws) || pr.throws.length > MOST_THROWS || !pr.throws.every(Array.isArray)) return 0;
    const done = PT.replayThrow(pr.seed, pr.merged, pr.throws, pr.level);
    return done ? PT.throwPoints(done.firsts, pr.real === true, done.broken) : 0;
  }
  if (!whole(pr.tempo, 40, 200)) return 0;
  if (!Array.isArray(pr.hits) || pr.hits.length > 100 || !pr.hits.every(Array.isArray)) return 0;
  const done = PT.replayHunt(pr.seed, pr.merged, pr.hits);
  return done ? PT.huntPoints(pr.tempo, pr.real === true, done.broken) : 0;
}

// prs: how many are on the list now, also from before. bad: refused for good. gifts: how many of the gifts are on the list, from the first.
// Donated cones only count up to the profit in the orders of this player.
async function addHunt(db, now, { key, name, prs = [], gifts = [] }) {
  name = trim(name);
  if (!Array.isArray(prs) || !Array.isArray(gifts) || prs.length > MOST_PRS || gifts.length > 100 || !gifts.every(n => Number.isInteger(n) && n > 0 && n <= 0xffffffff)) throw new Refused(400, 'order');
  const id = await player(db, key, name), week = weekOf(now);
  const good = new Map(prs.map(pr => ['pr:' + pr?.seed, pointsOf(pr)]).filter(x => x[1])), asked = [...new Set(gifts)].map(n => 'gift:' + n);
  const had = new Set((await db.prepare('SELECT deals FROM orders WHERE player = ? AND deals IN (SELECT value FROM json_each(?))').bind(id, JSON.stringify([...good.keys(), ...asked])).all()).results.map(r => r.deals));
  const fresh = [...good].filter(([ref]) => !had.has(ref));
  if (fresh.length && await today(db, id, now, "LIKE 'pr:%'") + fresh.length > ORDERS_A_DAY) throw new Refused(429, 'busy');
  let left = 0;
  if (asked.some(ref => !had.has(ref))) {
    const money = await db.prepare('SELECT (SELECT profit FROM totals WHERE week = ?1 AND player = ?2) AS profit, (SELECT cones FROM gifts WHERE week = ?1 AND player = ?2) AS cones').bind(ALL, id).first();
    left = Math.max(0, Math.floor(((money.profit || 0) - (money.cones || 0)) / HIRE));
  }
  const given = [];
  let taken = 0;
  for (const ref of asked) { if (!had.has(ref)) { if (!left) break; left--; given.push(ref); } taken++; }

  if (fresh.length || given.length) {
    const points = fresh.reduce((n, x) => n + x[1], 0), work = [saveName(db, id, name)];
    for (const ref of [...fresh.map(x => x[0]), ...given]) work.push(db.prepare('INSERT INTO orders (player, deals, at) VALUES (?, ?, ?)').bind(id, ref, now));
    for (const w of [week, ALL]) {
      if (fresh.length) work.push(db.prepare('INSERT INTO pulls (week, player, prs, points, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (week, player) DO UPDATE SET prs = prs + excluded.prs, points = points + excluded.points, at = excluded.at').bind(w, id, fresh.length, points, now));
      if (given.length) work.push(db.prepare('INSERT INTO gifts (week, player, gifts, cones, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (week, player) DO UPDATE SET gifts = gifts + excluded.gifts, cones = cones + excluded.cones, at = excluded.at').bind(w, id, given.length, given.length * HIRE, now));
    }
    await db.batch(work);
  }
  return { prs: good.size, bad: prs.length - good.size, gifts: taken };
}

async function forget(db, { key }) {
  if (!isKey(key)) throw new Refused(400, 'key');
  const id = await hash(key);
  await db.batch([['totals', 'player'], ['pulls', 'player'], ['gifts', 'player'], ['orders', 'player'], ['players', 'id']].map(([t, c]) => db.prepare(`DELETE FROM ${t} WHERE ${c} = ?`).bind(id)));
  return {};
}

async function body(req) {
  const text = await req.text();
  if (text.length > MOST_BYTES) throw new Refused(413, 'order');
  let x;
  try { x = JSON.parse(text); } catch {}
  if (!x || typeof x !== 'object') throw new Refused(400, 'order');
  return x;
}

async function answer(req, env, now) {
  const path = new URL(req.url).pathname, db = env.DB;
  if (req.method === 'GET' && path === '/board') return board(db, now);
  if (req.method !== 'POST' || !['/order', '/hunt', '/forget', '/test'].includes(path)) throw new Refused(404, 'path');
  if (!ORIGINS.includes(req.headers.get('Origin'))) throw new Refused(403, 'origin');
  // The address is only used to count, for a minute. It is not stored.
  if (env.LIMIT && !(await env.LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') || '' })).success) throw new Refused(429, 'busy');
  const x = await body(req);
  if (path === '/test') { await test(env, now, x); return {}; }
  if (path === '/forget') await forget(db, x);
  const done = path === '/order' ? await addOrder(db, now, x) : path === '/hunt' ? await addHunt(db, now, x) : {};
  return { ...done, ...await board(db, now) };
}

// The one with the title, as a message with the share card. note: text in front, for a test.
async function post(env, title, last, note = '') {
  const png = await PT.cardPng(PT.card({ title: title.name, name: last.name, line: title.line(last) }));
  const form = new FormData();
  form.append('payload_json', JSON.stringify({
    username: 'ParcelTouch depot', allowed_mentions: { parse: [] },
    content: `${note}**${last.name.replace(/_/g, '\\_')}** is ${title.name}: ${title.line(last)}. A new week starts today: <https://jonwaterschoot.github.io/parceltouch/>\n-# A community game by jonwtr, not an official Synthux product.`, // -# is small text in Discord
    attachments: [{ id: 0, description: `Share card. ${title.name}: ${last.name}, ${title.line(last)}` }],
  }));
  form.append('files[0]', new Blob([png], { type: 'image/png' }), `${title.id}-of-the-week.png`);
  const res = await fetch(env.DISCORD_WEBHOOK.trim(), { method: 'POST', body: form });
  // Without the address: it is a secret, and logs are not.
  if (!res.ok) throw new Error(`Discord answered ${res.status}. Check the DISCORD_WEBHOOK secret.`);
}

// One title per run, because the free plan has little time for drawing: the cron in wrangler.toml runs at 00:05, 00:06 and 00:07.
async function announce(env, now) {
  const title = PT.TITLES[new Date(now).getUTCMinutes() - 5];
  if (!title) return;
  if (!env.DISCORD_WEBHOOK) return console.log('No DISCORD_WEBHOOK, nothing posted.');
  const { last } = (await board(env.DB, now))[title.id];
  if (!last) return console.log(`Nobody is ${title.name}, nothing posted.`);
  await post(env, title, last);
}
// The same post right away: the last winner, or else who leads this week, or else an example.
const EXAMPLE = { name: 'Moss Owl', parcels: 95, points: 12, prs: 3, cones: 8 };
async function test(env, now, { webhook, title = 'employee' }) {
  if (!env.DISCORD_WEBHOOK) throw new Refused(400, 'no secret');
  if (typeof webhook !== 'string' || await hash(webhook) !== await hash(env.DISCORD_WEBHOOK.trim())) throw new Refused(403, 'webhook');
  const t = PT.TITLES.find(t => t.id === title);
  if (!t) throw new Refused(400, 'title');
  const { last, week } = (await board(env.DB, now))[t.id];
  try { await post(env, t, last || week[0] || EXAMPLE, 'Test, not a real result. '); }
  catch (e) { throw new Refused(502, e.message); }
}

export default {
  async scheduled(event, env) { await announce(env, event.scheduledTime); },
  async fetch(req, env) {
    const origin = req.headers.get('Origin');
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin', ...(ORIGINS.includes(origin) && { 'Access-Control-Allow-Origin': origin }) };
    const send = (status, x) => new Response(JSON.stringify(x), { status, headers });
    const copy = req.clone(), now = env.NOW ?? Date.now(); // NOW is for the tests
    try {
      try { return send(200, await answer(req, env, now)); } catch (e) {
        // A new database is empty. The first request makes the tables.
        if (!/no such table/.test(e.message)) throw e;
        await env.DB.batch(TABLES.map(t => env.DB.prepare(t)));
        return send(200, await answer(copy, env, now));
      }
    } catch (e) {
      if (e instanceof Refused) return send(e.status, { error: e.message });
      console.error(e);
      return send(500, { error: 'server' });
    }
  },
};
