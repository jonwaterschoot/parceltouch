/* The leaderboard, a Cloudflare Worker with a D1 database. See README.md in this folder.
   GET  /board   the lists
   GET  /numbers how much is played, from the scores that players sent: all time and per week, without names
   POST /count   { visitor, first, stage, round }: adds 1 for each that is true, from somebody who ticked Count my visits. Never says who
   POST /order   { key, name, deals, log, hints, survey }: plays the order again and adds it up. Sending it twice counts once.
                 survey: whether the player asked the customer. The answer follows from deals
   POST /hunt    { key, name, prs, gifts }: pull requests of the bug hunt, played again too, and donated rounds
   POST /run     { key, name, game, run, survey }: a run of any other game in js/best.js, played again by play() there
   POST /login   { key, code, verifier }: signs this browser in with Discord. Answers the nickname and the online copy of the game
   POST /open    { key, was }: the online copy, when it is not the one from was
   POST /save    { key, save, was }: a new online copy. Refused when another browser saved after was
   POST /leave   { key }: signs this browser out
   POST /forget  { key }: removes a player, everything they sent, the online copy and the link with Discord
   POST /duel    { key, what }: the day and night shift between two players who signed in, see duels.mjs
   GET  /duels   the duels that anyone may join, see duels.mjs
   POST /test    { webhook }: posts a test of the titles now, and answers the id of the message, for whoever knows the address in DISCORD_WEBHOOK
   On Monday it posts the titles of the week to Discord, in one message, when the secret DISCORD_WEBHOOK is set.
   key is a random text that the game makes. Whoever has it owns the nickname. Only its hash is stored.
   With Discord, several browsers with a key of their own are one player. PT.DISCORD in js/score.js is the application, the secret DISCORD_SECRET its password. */
import '../js/rules.js';
import '../js/deal.js';
import '../js/levels.js';
import '../js/score.js';
import '../js/bugs.js';
import '../js/throw.js';
import '../js/hop.js';
import '../js/pinball.js';
import '../js/best.js';
import '../js/card.js';
import { duel, DUEL_TABLES, forgetDuels, mergeDuels, openDuels } from './duels.mjs';

const PT = globalThis.PT;
// Where the game may be, and the page there that Discord sends players back to. Both are in the settings of the Discord application.
const HOMES = { 'https://jonwaterschoot.github.io': 'https://jonwaterschoot.github.io/parceltouch/', 'http://localhost:8080': 'http://localhost:8080/' };
const ORIGINS = Object.keys(HOMES);
const DAY = 864e5, ROWS = 20, ORDERS_A_DAY = 40, MOST_BYTES = 200000;
const MOST_SAVE = 500000; // characters of an online copy. In a post it can be more than twice as long
const MOST_HITS = 300; // hits and ducks in one round
const MOST_PRS = 10, HIRE = 4; // pull requests in one post, and the cones for one donated round: PT.HIRE in js/game.js
const ALL = 0; // the week number of the all-time totals

const TABLES = [
  // orders also has the seeds of the bug hunt, as pr:SEED and gift:SEED, and runs of other games as run:GAME:ID, so that nothing counts twice.
  // plain: the name without capitals and separators, so that nobody can take one that looks the same.
  'CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, name TEXT NOT NULL, plain TEXT NOT NULL UNIQUE, hidden INTEGER NOT NULL DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS orders (player TEXT NOT NULL, deals TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (player, deals))',
  'CREATE TABLE IF NOT EXISTS totals (week INTEGER NOT NULL, player TEXT NOT NULL, orders INTEGER NOT NULL, parcels INTEGER NOT NULL, profit REAL NOT NULL, days INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (week, player))',
  'CREATE TABLE IF NOT EXISTS pulls (week INTEGER NOT NULL, player TEXT NOT NULL, prs INTEGER NOT NULL, points INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (week, player))',
  'CREATE TABLE IF NOT EXISTS gifts (week INTEGER NOT NULL, player TEXT NOT NULL, gifts INTEGER NOT NULL, cones INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (week, player))',
  // The best run of each player in each game of js/best.js. survey: what the answer added to its score, or nothing when nobody asked.
  'CREATE TABLE IF NOT EXISTS tops (week INTEGER NOT NULL, game TEXT NOT NULL, player TEXT NOT NULL, score INTEGER NOT NULL, survey INTEGER, note INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (week, game, player))',
  // Only totals: visits of one browser cannot be told apart or put together. js/count.js knows which week it was counted in.
  'CREATE TABLE IF NOT EXISTS visits (week INTEGER PRIMARY KEY, visitors INTEGER NOT NULL, stages INTEGER NOT NULL, rounds INTEGER NOT NULL)',
  // discord: the number of a Discord account. save: the online copy of the game, as text that only the game reads. at: when, and never twice the same.
  'CREATE TABLE IF NOT EXISTS accounts (discord TEXT PRIMARY KEY, player TEXT NOT NULL UNIQUE, save TEXT, at INTEGER NOT NULL DEFAULT 0)',
  // id: the hash of a key that belongs to another player than the one with that id.
  'CREATE TABLE IF NOT EXISTS devices (id TEXT PRIMARY KEY, player TEXT NOT NULL)',
  'CREATE INDEX IF NOT EXISTS best ON totals (week, parcels DESC)',
  ...DUEL_TABLES,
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

// The best runs. The names of the games come from js/best.js, never from a post.
for (const game of Object.keys(PT.GAMES)) LISTS[game] = `SELECT p.name, t.score, t.survey, t.note FROM tops t JOIN players p ON p.id = t.player WHERE t.week = ? AND t.game = '${game}' AND p.hidden = 0 ORDER BY t.score DESC, t.note, t.at LIMIT ?`;

async function board(db, now) {
  const week = weekOf(now), names = Object.keys(LISTS);
  const rows = (await db.batch(names.flatMap(id => [[week, ROWS], [ALL, ROWS], [week - 1, 1]].map(x => db.prepare(LISTS[id]).bind(...x))))).map(r => r.results);
  return Object.fromEntries(names.map((id, i) => [id, { week: rows[i * 3], all: rows[i * 3 + 1], last: rows[i * 3 + 2][0] || null }]));
}

// How much is played, newest week first: what players sent for the lists, and the visits of who ticked Count my visits.
// from: the Monday of that week. players: everybody with an order, pull request or donation in it, once.
async function numbers(db) {
  const { results } = await db.prepare(`SELECT week, count(DISTINCT player) AS players, sum(orders) AS orders, sum(parcels) AS parcels, sum(prs) AS prs, sum(gifts) AS donated, sum(visitors) AS visitors, sum(stages) AS stages, sum(rounds) AS rounds FROM (
    SELECT week, player, orders, parcels, 0 AS prs, 0 AS gifts, 0 AS visitors, 0 AS stages, 0 AS rounds FROM totals UNION ALL SELECT week, player, 0, 0, prs, 0, 0, 0, 0 FROM pulls UNION ALL SELECT week, player, 0, 0, 0, gifts, 0, 0, 0 FROM gifts UNION ALL SELECT week, player, 0, 0, 0, 0, 0, 0, 0 FROM tops UNION ALL SELECT week, NULL, 0, 0, 0, 0, visitors, stages, rounds FROM visits
  ) GROUP BY week ORDER BY week DESC`).all();
  const rows = results.map(({ week, ...n }) => ({ week, n }));
  return {
    all: rows.find(r => r.week === ALL)?.n || { players: 0, orders: 0, parcels: 0, prs: 0, donated: 0, visitors: 0, stages: 0, rounds: 0 },
    weeks: rows.filter(r => r.week !== ALL).map(({ week, n }) => ({ from: new Date((week * 7 - 3) * DAY).toISOString().slice(0, 10), ...n })),
  };
}

// first: this browser was never counted before, so it counts for all time too.
async function addVisit(db, now, { visitor, first, stage, round }) {
  const one = x => x === true ? 1 : 0, add = [one(visitor), one(stage), one(round)];
  if (!add.some(Boolean)) throw new Refused(400, 'count');
  const row = (week, v) => db.prepare('INSERT INTO visits (week, visitors, stages, rounds) VALUES (?, ?, ?, ?) ON CONFLICT (week) DO UPDATE SET visitors = visitors + excluded.visitors, stages = stages + excluded.stages, rounds = rounds + excluded.rounds').bind(week, v, add[1], add[2]);
  await db.batch([row(weekOf(now), add[0]), row(ALL, add[0] * one(first))]);
  return {};
}

// The id of whoever has this key: its hash, or the player it was linked to with Discord.
async function owner(db, key) {
  if (!isKey(key)) throw new Refused(400, 'key');
  const id = await hash(key);
  return (await db.prepare('SELECT player FROM devices WHERE id = ?').bind(id).first())?.player || id;
}
// The same, for a post with a nickname. Throws when the nickname cannot be theirs.
async function player(db, key, name) {
  if (!isKey(key)) throw new Refused(400, 'key');
  if (!PT.isName(name) || isRude(plain(name))) throw new Refused(400, 'name');
  const id = await owner(db, key);
  if (await db.prepare('SELECT id FROM players WHERE plain = ? AND id <> ?').bind(plain(name), id).first()) throw new Refused(409, 'taken');
  return id;
}
const saveName = (db, id, name) => db.prepare('INSERT INTO players (id, name, plain) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name, plain = excluded.plain').bind(id, name, plain(name));
const trim = name => typeof name === 'string' ? name.trim() : name;
// How many of these a player sent in the last day. like: what they are called in the table orders.
const today = async (db, id, now, like) => (await db.prepare(`SELECT count(*) AS n FROM orders WHERE player = ? AND at > ? AND deals ${like}`).bind(id, now - DAY).first()).n;

const BETTER = 'ON CONFLICT (week, game, player) DO UPDATE SET score = excluded.score, survey = excluded.survey, note = excluded.note, at = excluded.at WHERE excluded.score > score OR (excluded.score = score AND excluded.note < note)';
// Puts a run on the lists of its game, for this week and all time, when it is the player's best. luck: the numbers for the answer, or null when nobody asked.
function best(db, now, id, game, { score, note }, luck) {
  const survey = luck && PT.GAMES[game].answers ? PT.answer(game, luck).points : null;
  return [weekOf(now), ALL].map(w => db.prepare(`INSERT INTO tops (week, game, player, score, survey, note, at) VALUES (?, ?, ?, ?, ?, ?, ?) ${BETTER}`).bind(w, game, id, score + survey, survey, note, now));
}
async function addOrder(db, now, { key, name, deals, log, hints, survey }) {
  name = trim(name);
  const id = await player(db, key, name), score = PT.scoreOrder(PT.levels, deals, log, Array.isArray(hints) ? hints : []);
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
    ...best(db, now, id, 'order', { score: score.score, note: score.days }, survey === true ? deals : null),
  ]);
  return { score };
}

// A run of a game that only has a list of best runs.
async function addRun(db, now, { key, name, game, run, survey }) {
  name = trim(name);
  const play = Object.hasOwn(PT.GAMES, game) && PT.GAMES[game].play, id = await player(db, key, name), done = play && play(run);
  if (!done) throw new Refused(400, 'order');
  const ref = `run:${game}:${done.id}`;
  if (await db.prepare('SELECT 1 FROM orders WHERE player = ? AND deals = ?').bind(id, ref).first()) return { again: true };
  if (await today(db, id, now, `LIKE 'run:${game}:%'`) >= ORDERS_A_DAY) throw new Refused(429, 'busy');
  await db.batch([
    db.prepare('INSERT INTO orders (player, deals, at) VALUES (?, ?, ?)').bind(id, ref, now),
    saveName(db, id, name),
    ...best(db, now, id, game, done, survey === true ? done.luck : null),
  ]);
  return {};
}

// What a pull request is worth, or null when its hits do not fill it. points: for Nerd of the week. The tempo and the real Simple Touch are what the browser says.
// run: for the list of best rounds, which has neither. Not for pull requests by the older times.
function worthOf(pr) {
  const whole = (n, from, to) => Number.isInteger(n) && n >= from && n <= to;
  if (!pr || !whole(pr.seed, 1, 0xffffffff) || !whole(pr.merged, 0, 1e6)) return null;
  if (!whole(pr.tempo, 40, 200)) return null;
  if (!Array.isArray(pr.hits) || pr.hits.length > MOST_HITS || !pr.hits.every(Array.isArray)) return null;
  const done = PT.replayHunt(pr.seed, pr.merged, pr.hits, pr.timed === true);
  return done && { points: PT.huntPoints(pr.tempo, pr.real === true, done.broken, done.firsts), run: pr.timed === true && PT.scoreHunt(done), luck: pr.review === true ? [pr.seed, pr.merged] : null };
}

// prs: how many are on the list now, also from before. bad: refused for good. gifts: how many of the gifts are on the list, from the first.
// Donated cones only count up to the profit in the orders of this player.
async function addHunt(db, now, { key, name, prs = [], gifts = [] }) {
  name = trim(name);
  if (!Array.isArray(prs) || !Array.isArray(gifts) || prs.length > MOST_PRS || gifts.length > 100 || !gifts.every(n => Number.isInteger(n) && n > 0 && n <= 0xffffffff)) throw new Refused(400, 'order');
  const id = await player(db, key, name), week = weekOf(now);
  const good = new Map(prs.map(pr => ['pr:' + pr?.seed, worthOf(pr)]).filter(x => x[1])), asked = [...new Set(gifts)].map(n => 'gift:' + n);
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
    const points = fresh.reduce((n, x) => n + x[1].points, 0), work = [saveName(db, id, name)];
    for (const [, { run, luck }] of fresh) if (run) work.push(...best(db, now, id, 'hunt', run, luck));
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
  const id = await owner(db, key);
  await db.batch([...drop(db, id), ...forgetDuels(db, id), ...['accounts', 'devices'].map(t => db.prepare(`DELETE FROM ${t} WHERE player = ?`).bind(id))]);
  return {};
}
const drop = (db, id) => [['totals', 'player'], ['tops', 'player'], ['pulls', 'player'], ['gifts', 'player'], ['orders', 'player'], ['players', 'id']].map(([t, c]) => db.prepare(`DELETE FROM ${t} WHERE ${c} = ?`).bind(id));

// Who signed in, from the code that Discord gave the browser. The pass that comes with it is handed back at once.
async function discordUser(env, code, verifier, home) {
  const api = 'https://discord.com/api/v10', app = { client_id: PT.DISCORD, client_secret: env.DISCORD_SECRET.trim() };
  const form = x => ({ method: 'POST', body: new URLSearchParams(x), signal: AbortSignal.timeout(8000) });
  try {
    const res = await fetch(`${api}/oauth2/token`, form({ ...app, grant_type: 'authorization_code', code, redirect_uri: home, code_verifier: verifier }));
    if (!res.ok) throw new Error(`Discord answered ${res.status} to the code.`);
    const { access_token: token } = await res.json();
    const me = await fetch(`${api}/users/@me`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) });
    if (!me.ok) throw new Error(`Discord answered ${me.status} to who it is.`);
    const { id, username, global_name } = await me.json();
    await fetch(`${api}/oauth2/token/revoke`, form({ ...app, token })).catch(() => {});
    if (!/^\d{5,25}$/.test(id)) throw new Error('Discord sent no account.');
    return { id, name: global_name || username };
  } catch (e) { console.error(e.message); throw new Refused(502, 'discord'); }
}

// The scores of one player go to another. The nickname of to stays, when there is one.
async function merge(db, from, to) {
  const tables = ['totals', 'tops', 'pulls', 'gifts', 'orders'];
  if (!await db.prepare('SELECT 1 FROM players WHERE id = ?').bind(to).first()) return [db.prepare('UPDATE players SET id = ? WHERE id = ?').bind(to, from), ...tables.map(t => db.prepare(`UPDATE ${t} SET player = ? WHERE player = ?`).bind(to, from))];
  // The same order twice means the same game in two browsers: adding that up would count it double.
  if (await db.prepare('SELECT 1 FROM orders WHERE player = ? AND deals IN (SELECT deals FROM orders WHERE player = ?)').bind(from, to).first()) return drop(db, from);
  const add = (t, columns) => db.prepare(`INSERT INTO ${t} (week, player, ${columns.join()}, at) SELECT week, ?, ${columns.join()}, at FROM ${t} WHERE player = ? ON CONFLICT (week, player) DO UPDATE SET ${columns.map(c => `${c} = ${c} + excluded.${c}`).join()}, at = max(at, excluded.at)`).bind(to, from);
  return [add('totals', ['orders', 'parcels', 'profit', 'days']), add('pulls', ['prs', 'points']), add('gifts', ['gifts', 'cones']), db.prepare(`INSERT INTO tops (week, game, player, score, survey, note, at) SELECT week, game, ?, score, survey, note, at FROM tops WHERE player = ? ${BETTER}`).bind(to, from), db.prepare('UPDATE orders SET player = ? WHERE player = ?').bind(to, from), ...drop(db, from)];
}

async function login(db, env, { key, code, verifier }, home) {
  if (!PT.DISCORD || !env.DISCORD_SECRET) throw new Refused(400, 'no login');
  if (typeof code !== 'string' || typeof verifier !== 'string') throw new Refused(400, 'discord');
  const mine = await owner(db, key); // before Discord: a code works once, and a new database starts this request again
  await db.prepare('SELECT 1 FROM opens LIMIT 1').first(); // the newest table, for the same reason
  const who = await discordUser(env, code, verifier, home);
  const has = await db.prepare('SELECT player, save, at FROM accounts WHERE discord = ?').bind(who.id).first();
  // This key may be of somebody else's account, out of a file. Then nothing moves, and this browser changes player.
  const other = await db.prepare('SELECT 1 FROM accounts WHERE player = ? AND discord <> ?').bind(mine, who.id).first();
  const id = has?.player || (other ? await hash(crypto.randomUUID()) : mine);
  await db.batch([
    db.prepare('INSERT OR IGNORE INTO accounts (discord, player) VALUES (?, ?)').bind(who.id, id),
    db.prepare('INSERT INTO devices (id, player) VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET player = excluded.player').bind(await hash(key), id),
    ...(mine !== id && !other ? [...await merge(db, mine, id), ...mergeDuels(db, mine, id)] : []),
  ]);
  return { who: who.name, name: await nameOf(db, id), save: has?.save || null, at: has?.at || 0 };
}
const nameOf = async (db, id) => (await db.prepare('SELECT name FROM players WHERE id = ?').bind(id).first())?.name || '';

async function openCopy(db, { key, was }) {
  const id = await owner(db, key), x = await db.prepare('SELECT save, at FROM accounts WHERE player = ?').bind(id).first();
  if (!x) throw new Refused(401, 'out');
  return { name: await nameOf(db, id), at: x.at, ...(x.at !== was && { save: x.save }) };
}
async function saveCopy(db, now, { key, save, was }) {
  if (typeof save !== 'string' || save.length > MOST_SAVE || !Number.isInteger(was)) throw new Refused(400, 'save');
  const id = await owner(db, key);
  const x = await db.prepare('UPDATE accounts SET save = ?, at = max(?, at + 1) WHERE player = ? AND at = ? RETURNING at').bind(save, now, id, was).first();
  if (x) return { at: x.at };
  throw await db.prepare('SELECT 1 FROM accounts WHERE player = ?').bind(id).first() ? new Refused(409, 'newer') : new Refused(401, 'out');
}
async function leave(db, { key }) {
  if (!isKey(key)) throw new Refused(400, 'key');
  await db.prepare('DELETE FROM devices WHERE id = ?').bind(await hash(key)).first();
  return {};
}

async function body(req, most) {
  const text = await req.text();
  if (text.length > most) throw new Refused(413, 'order');
  let x;
  try { x = JSON.parse(text); } catch {}
  if (!x || typeof x !== 'object') throw new Refused(400, 'order');
  return x;
}

async function answer(req, env, now) {
  const path = new URL(req.url).pathname, db = env.DB, origin = req.headers.get('Origin');
  if (req.method === 'GET' && path === '/board') return board(db, now);
  if (req.method === 'GET' && path === '/numbers') return numbers(db);
  if (req.method === 'GET' && path === '/duels') return openDuels(db, now);
  if (req.method !== 'POST' || !['/count', '/order', '/hunt', '/run', '/login', '/open', '/save', '/leave', '/forget', '/test', '/duel'].includes(path)) throw new Refused(404, 'path');
  if (!ORIGINS.includes(origin)) throw new Refused(403, 'origin');
  // The address is only used to count, for a minute. It is not stored.
  const limit = path === '/duel' && env.TURNS || env.LIMIT; // a duel sends every throw
  if (limit && !(await limit.limit({ key: req.headers.get('CF-Connecting-IP') || '' })).success) throw new Refused(429, 'busy');
  const x = await body(req, path === '/save' ? 3 * MOST_SAVE : MOST_BYTES);
  if (path === '/count') return addVisit(db, now, x);
  if (path === '/test') return test(env, now, x);
  if (path === '/login') return login(db, env, x, HOMES[origin]);
  if (path === '/open') return openCopy(db, x);
  if (path === '/save') return saveCopy(db, now, x);
  if (path === '/duel') return duel(db, env, now, x, { owner, player, saveName, Refused });
  if (path === '/leave') return leave(db, x);
  if (path === '/forget') await forget(db, x);
  const done = path === '/order' ? await addOrder(db, now, x) : path === '/hunt' ? await addHunt(db, now, x) : path === '/run' ? await addRun(db, now, x) : {};
  return { ...done, ...await board(db, now) };
}

// The titles of the week, as one message with one picture. won: [title, row] for each title that somebody has.
// note: text in front, for a test. Gives the id of the message.
async function post(env, won, note = '') {
  const short = title => title.name.replace(' of the week', ''), one = won.length === 1 && won[0];
  const png = await PT.cardPng(one ? PT.card({ title: one[0].name, name: one[1].name, line: one[0].line(one[1]) })
    : PT.cardOfAll('Titles of the week', won.map(([t, r]) => ({ title: short(t), name: r.name, line: t.line(r) }))));
  const bold = r => `**${r.name.replace(/_/g, '\\_')}**`;
  const form = new FormData();
  form.append('payload_json', JSON.stringify({
    username: 'ParcelTouch depot', allowed_mentions: { parse: [] },
    content: `${note}${one ? `${bold(one[1])} is ${one[0].name}: ${one[0].line(one[1])}.` : `**Titles of the week**\n${won.map(([t, r]) => `${short(t)}: ${bold(r)}, ${t.line(r)}`).join('\n')}\n`}${one ? ' ' : ''}A new week starts today: <https://jonwaterschoot.github.io/parceltouch/>\n-# A community game by jonwtr, not an official Synthux product.`, // -# is small text in Discord
    attachments: [{ id: 0, description: `Share card. ${won.map(([t, r]) => `${t.name}: ${r.name}, ${t.line(r)}`).join('. ')}`.slice(0, 1000) }],
  }));
  form.append('files[0]', new Blob([png], { type: 'image/png' }), 'titles-of-the-week.png');
  const url = new URL(env.DISCORD_WEBHOOK.trim());
  url.searchParams.set('wait', 'true'); // or Discord does not answer with the message
  const res = await fetch(url.href, { method: 'POST', body: form });
  // Without the address: it is a secret, and logs are not.
  if (!res.ok) throw new Error(`Discord answered ${res.status}. Check the DISCORD_WEBHOOK secret.`);
  return (await res.json()).id;
}

async function announce(env, now) {
  if (!env.DISCORD_WEBHOOK) return console.log('No DISCORD_WEBHOOK, nothing posted.');
  const lists = await board(env.DB, now), won = PT.TITLES.map(t => [t, lists[t.id].last]).filter(x => x[1]);
  if (!won.length) return console.log('Nobody has a title, nothing posted.');
  await post(env, won);
}
// The same post right away, with every title: the last winner, or else who leads this week, or else an example.
const EXAMPLE = { name: 'Moss Owl', score: 925, note: 2, parcels: 95, points: 12, prs: 3, cones: 8 };
async function test(env, now, { webhook }) {
  if (!env.DISCORD_WEBHOOK) throw new Refused(400, 'no secret');
  if (typeof webhook !== 'string' || await hash(webhook) !== await hash(env.DISCORD_WEBHOOK.trim())) throw new Refused(403, 'webhook');
  const lists = await board(env.DB, now);
  try { return { message: await post(env, PT.TITLES.map(t => [t, lists[t.id].last || lists[t.id].week[0] || EXAMPLE]), 'Test, not a real result.\n') }; }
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
