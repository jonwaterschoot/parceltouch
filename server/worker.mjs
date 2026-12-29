/* The leaderboard, a Cloudflare Worker with a D1 database. See README.md in this folder.
   GET  /board   the lists
   POST /order   { key, name, deals, log }: plays the order again and adds it up. Sending it twice counts once.
   POST /forget  { key }: removes a player and everything they sent
   POST /test    { webhook }: posts a test card now, for whoever knows the address in DISCORD_WEBHOOK
   On Monday it posts the Employee of the week to Discord, when the secret DISCORD_WEBHOOK is set.
   key is a random text that the game makes. Whoever has it owns the nickname. Only its hash is stored. */
import '../js/rules.js';
import '../js/deal.js';
import '../js/levels.js';
import '../js/score.js';
import '../js/card.js';

const PT = globalThis.PT;
const ORIGINS = ['https://jonwaterschoot.github.io', 'http://localhost:8080'];
const DAY = 864e5, ROWS = 20, ORDERS_A_DAY = 40, MOST_BYTES = 200000;
const ALL = 0; // the week number of the all-time totals

const TABLES = [
  // plain: the name without capitals and separators, so that nobody can take one that looks the same.
  'CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, name TEXT NOT NULL, plain TEXT NOT NULL UNIQUE, hidden INTEGER NOT NULL DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS orders (player TEXT NOT NULL, deals TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (player, deals))',
  'CREATE TABLE IF NOT EXISTS totals (week INTEGER NOT NULL, player TEXT NOT NULL, orders INTEGER NOT NULL, parcels INTEGER NOT NULL, profit REAL NOT NULL, days INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (week, player))',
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

const LIST = `SELECT p.name, t.orders, t.parcels, t.profit, t.days FROM totals t JOIN players p ON p.id = t.player
  WHERE t.week = ? AND p.hidden = 0 ORDER BY t.parcels DESC, t.profit DESC, t.days, t.at LIMIT ?`;

async function board(db, now) {
  const week = weekOf(now);
  const [these, all, last] = (await db.batch([[week, ROWS], [ALL, ROWS], [week - 1, 1]].map(x => db.prepare(LIST).bind(...x)))).map(r => r.results);
  // Every title gets its own entry here.
  return { employee: { week: these, all, last: last[0] || null } };
}

async function addOrder(db, now, { key, name, deals, log }) {
  if (!isKey(key)) throw new Refused(400, 'key');
  name = typeof name === 'string' ? name.trim() : name;
  if (!PT.isName(name) || isRude(plain(name))) throw new Refused(400, 'name');
  const score = PT.scoreOrder(PT.levels, deals, log);
  if (!score) throw new Refused(400, 'order');
  if (!PT.counts(score)) throw new Refused(400, 'profit');

  const id = await hash(key), week = weekOf(now), order = deals.join();
  const taken = await db.prepare('SELECT id FROM players WHERE plain = ? AND id <> ?').bind(plain(name), id).first();
  if (taken) throw new Refused(409, 'taken');
  if (await db.prepare('SELECT 1 FROM orders WHERE player = ? AND deals = ?').bind(id, order).first()) return { score, again: true };
  const today = await db.prepare('SELECT count(*) AS n FROM orders WHERE player = ? AND at > ?').bind(id, now - DAY).first();
  if (today.n >= ORDERS_A_DAY) throw new Refused(429, 'busy');

  // One transaction. The order goes first: when it is there already, nothing is added up.
  const add = `INSERT INTO totals (week, player, orders, parcels, profit, days, at) VALUES (?, ?, 1, ?, ?, ?, ?)
    ON CONFLICT (week, player) DO UPDATE SET orders = orders + 1, parcels = parcels + excluded.parcels, profit = profit + excluded.profit, days = days + excluded.days, at = excluded.at`;
  await db.batch([
    db.prepare('INSERT INTO orders (player, deals, at) VALUES (?, ?, ?)').bind(id, order, now),
    db.prepare('INSERT INTO players (id, name, plain) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name, plain = excluded.plain').bind(id, name, plain(name)),
    ...[week, ALL].map(w => db.prepare(add).bind(w, id, score.parcels, score.profit, score.days, now)),
  ]);
  return { score };
}

async function forget(db, { key }) {
  if (!isKey(key)) throw new Refused(400, 'key');
  const id = await hash(key);
  await db.batch([['totals', 'player'], ['orders', 'player'], ['players', 'id']].map(([t, c]) => db.prepare(`DELETE FROM ${t} WHERE ${c} = ?`).bind(id)));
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
  if (req.method !== 'POST' || !['/order', '/forget', '/test'].includes(path)) throw new Refused(404, 'path');
  if (!ORIGINS.includes(req.headers.get('Origin'))) throw new Refused(403, 'origin');
  // The address is only used to count, for a minute. It is not stored.
  if (env.LIMIT && !(await env.LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') || '' })).success) throw new Refused(429, 'busy');
  const x = await body(req);
  if (path === '/test') { await test(env, now, x); return {}; }
  if (path === '/forget') await forget(db, x);
  const done = path === '/order' ? await addOrder(db, now, x) : {};
  return { ...done, ...await board(db, now) };
}

// The one with the title, as a message with the share card. note: text in front, for a test.
async function post(env, last, note = '') {
  const parcels = `${last.parcels} parcels sorted`;
  const png = await PT.cardPng(PT.card({ title: 'Employee of the week', name: last.name, line: parcels }));
  const form = new FormData();
  form.append('payload_json', JSON.stringify({
    username: 'ParcelTouch depot', allowed_mentions: { parse: [] },
    content: `${note}**${last.name.replace(/_/g, '\\_')}** is Employee of the week: ${parcels}, in ${last.orders} ${last.orders === 1 ? 'order' : 'orders'}. A new week at the depot starts today: <https://jonwaterschoot.github.io/parceltouch/>\n-# A community game by jonwtr, not an official Synthux product.`, // -# is small text in Discord
    attachments: [{ id: 0, description: `Share card. Employee of the week: ${last.name}, ${parcels}` }],
  }));
  form.append('files[0]', new Blob([png], { type: 'image/png' }), 'employee-of-the-week.png');
  const res = await fetch(env.DISCORD_WEBHOOK.trim(), { method: 'POST', body: form });
  // Without the address: it is a secret, and logs are not.
  if (!res.ok) throw new Error(`Discord answered ${res.status}. Check the DISCORD_WEBHOOK secret.`);
}

async function announce(env, now) {
  if (!env.DISCORD_WEBHOOK) return console.log('No DISCORD_WEBHOOK, nothing posted.');
  const { employee: { last } } = await board(env.DB, now);
  if (!last) return console.log('No orders last week, nothing posted.');
  await post(env, last);
}
// The same post right away: the last winner, or else who leads this week, or else an example.
async function test(env, now, { webhook }) {
  if (!env.DISCORD_WEBHOOK) throw new Refused(400, 'no secret');
  if (typeof webhook !== 'string' || await hash(webhook) !== await hash(env.DISCORD_WEBHOOK.trim())) throw new Refused(403, 'webhook');
  const { employee: { last, week } } = await board(env.DB, now);
  try { await post(env, last || week[0] || { name: 'Moss Owl', orders: 1, parcels: 95 }, 'Test, not a real result. '); }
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
