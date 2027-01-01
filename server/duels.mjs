/* The day and night shift between two players who signed in with Discord. js/shifts.js has the rules, js/online.js the page.
   POST /duel { key, what, ... } on the server in worker.mjs. what:
     list                     your nickname, if others may challenge you, who can be challenged, and your matches
     name   { name }          sets your nickname
     tag    { on }            on: others may challenge you, and Discord tags you when it is your turn
     start  { with, open }    a new match against a nickname, or without one: then whoever opens the link first plays. open: everybody can see it until then
     look, join { id }        what is behind such a link, and playing it
     throw  { id, n, i, t }   duck i of visit n. It counts at once, so nobody can try again after a reload
     stack  { id, n, stack }  your side for the other, which ends visit n
     stop   { id }            ends a match for both
   GET /duels: the matches that were started with open and still wait for somebody, for everybody, also without signing in.
   Every throw is played again here. A tag goes out when a visit ends, and only to somebody who asked for it. */
import '../js/deal.js';
import '../js/duel.js';
import '../js/shifts.js';

const S = globalThis.PT.SHIFTS, DAY = 864e5;
const OLD = 30 * DAY, MOST = 10, A_DAY = 10; // when a match that nobody plays goes away, matches at the same time, and new ones a day
const HOME = 'https://jonwaterschoot.github.io/parceltouch/duel.html#online';

export const DUEL_TABLES = [
  // tags: who may be challenged and tagged. a: Green, who began. b: Pink, or nothing while a link waits for somebody.
  // turn: how many visits are done. visits: those, as in js/shifts.js. throws: the ducks of the visit that is going on.
  // sums: points and delay after the visits that are done. rules: the version of js/shifts.js. over: 0 going on, 1 played, 2 stopped.
  'CREATE TABLE IF NOT EXISTS tags (player TEXT PRIMARY KEY)',
  "CREATE TABLE IF NOT EXISTS duels (id TEXT PRIMARY KEY, a TEXT NOT NULL, b TEXT, seed INTEGER NOT NULL, turn INTEGER NOT NULL DEFAULT 0, visits TEXT NOT NULL DEFAULT '[]', throws TEXT NOT NULL DEFAULT '[]', sums TEXT NOT NULL DEFAULT '{}', rules INTEGER NOT NULL, over INTEGER NOT NULL DEFAULT 0, made INTEGER NOT NULL, at INTEGER NOT NULL)",
  // The matches that anyone may join, from the player who chose that. A table of its own, because a database that is there keeps its columns.
  'CREATE TABLE IF NOT EXISTS opens (id TEXT PRIMARY KEY)',
];
export const forgetDuels = (db, id) => [db.prepare('DELETE FROM opens WHERE id IN (SELECT id FROM duels WHERE a = ?)').bind(id), db.prepare('DELETE FROM duels WHERE a = ?1 OR b = ?1').bind(id), db.prepare('DELETE FROM tags WHERE player = ?').bind(id)];
// When two browsers turn out to be one player. Nobody plays against themselves.
export const mergeDuels = (db, from, to) => [
  db.prepare('UPDATE duels SET a = ? WHERE a = ?').bind(to, from), db.prepare('UPDATE duels SET b = ? WHERE b = ?').bind(to, from), db.prepare('DELETE FROM duels WHERE a = b'),
  db.prepare('INSERT OR IGNORE INTO tags (player) SELECT ? FROM tags WHERE player = ?').bind(to, from), db.prepare('DELETE FROM tags WHERE player = ?').bind(from),
];

// Everybody may see these: only the nickname of who began, and the id, which is also in the link.
export const openDuels = async (db, now) => ({ open: (await db.prepare('SELECT d.id, p.name FROM opens o JOIN duels d ON d.id = o.id JOIN players p ON p.id = d.a WHERE d.b IS NULL AND d.over = 0 AND d.turn = 1 AND d.rules = ? AND d.at > ? AND p.hidden = 0 ORDER BY d.at DESC LIMIT 20').bind(S.VERSION, now - OLD).all()).results });

const GAME = 'SELECT d.*, EXISTS (SELECT 1 FROM opens o WHERE o.id = d.id) AS open, p.name AS green, q.name AS pink FROM duels d JOIN players p ON p.id = d.a LEFT JOIN players q ON q.id = d.b';
const view = (g, me) => ({ id: g.id, side: g.a === me ? 0 : 1, names: [g.green, g.pink || ''], seed: g.seed, visits: JSON.parse(g.visits), throws: JSON.parse(g.throws), over: g.over === 1, open: !g.pink && g.open === 1, at: g.at });

// tools: what worker.mjs lends: owner, player, saveName and Refused.
export async function duel(db, env, now, x, { owner, player, saveName, Refused }) {
  const me = await owner(db, x.key);
  if (!await db.prepare('SELECT 1 FROM accounts WHERE player = ?').bind(me).first()) throw new Refused(401, 'out');
  const mine = async () => (await db.prepare('SELECT name, hidden FROM players WHERE id = ?').bind(me).first()) || { name: '' };
  const load = async () => (typeof x.id === 'string' && await db.prepare(`${GAME} WHERE d.id = ? AND d.rules = ? AND d.over < 2`).bind(x.id, S.VERSION).first()) || null;
  async function room() {
    const n = await db.prepare('SELECT sum(over = 0) AS busy, sum(a = ?1 AND made > ?2) AS made FROM duels WHERE a = ?1 OR b = ?1').bind(me, now - DAY).first();
    if (n.busy >= MOST || n.made >= A_DAY) throw new Refused(429, 'many');
  }
  async function named() { const m = await mine(); if (!m.name || m.hidden) throw new Refused(400, 'name'); return m.name; }

  if (x.what === 'name') {
    const name = typeof x.name === 'string' ? x.name.trim() : x.name, id = await player(db, x.key, name);
    await db.batch([saveName(db, id, name)]);
    return { name };
  }
  if (x.what === 'tag') {
    if (x.on === true) { await named(); await db.prepare('INSERT OR IGNORE INTO tags (player) VALUES (?)').bind(me).first(); } else await db.prepare('DELETE FROM tags WHERE player = ?').bind(me).first();
    return { tag: x.on === true };
  }
  if (x.what === 'list') {
    await db.batch([db.prepare('DELETE FROM duels WHERE at < ?').bind(now - OLD), db.prepare('DELETE FROM opens WHERE id NOT IN (SELECT id FROM duels WHERE b IS NULL AND over = 0)')]);
    const games = (await db.prepare(`${GAME} WHERE (d.a = ?1 OR d.b = ?1) AND d.rules = ?2 AND d.over < 2 ORDER BY d.over, d.at DESC LIMIT 30`).bind(me, S.VERSION).all()).results;
    const others = (await db.prepare('SELECT p.name FROM tags t JOIN accounts a ON a.player = t.player JOIN players p ON p.id = t.player WHERE p.hidden = 0 AND p.id <> ? ORDER BY p.name LIMIT 200').bind(me).all()).results;
    return { name: (await mine()).name, tag: !!await db.prepare('SELECT 1 FROM tags WHERE player = ?').bind(me).first(), others: others.map(o => o.name), games: games.map(g => view(g, me)) };
  }
  if (x.what === 'start') {
    await named(); await room();
    let b = null;
    if (x.with) {
      b = (await db.prepare('SELECT p.id FROM players p JOIN tags t ON t.player = p.id JOIN accounts a ON a.player = p.id WHERE p.name = ? AND p.hidden = 0 AND p.id <> ?').bind(String(x.with), me).first())?.id;
      if (!b) throw new Refused(404, 'who');
      if (await db.prepare('SELECT 1 FROM duels WHERE over = 0 AND rules = ?3 AND ((a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1))').bind(me, b, S.VERSION).first()) throw new Refused(409, 'already');
    }
    x.id = crypto.randomUUID();
    await db.batch([
      db.prepare('INSERT INTO duels (id, a, b, seed, rules, made, at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(x.id, me, b, crypto.getRandomValues(new Uint32Array(1))[0], S.VERSION, now, now),
      ...(!b && x.open === true ? [db.prepare('INSERT INTO opens (id) VALUES (?)').bind(x.id)] : []),
    ]);
    return { game: view(await load(), me) };
  }

  const g = await load();
  if (!g) throw new Refused(404, 'gone');
  const part = g.a === me || g.b === me;
  if (x.what === 'look' || x.what === 'join') {
    if (part) return { game: view(g, me) };
    if (g.b || g.over || !g.turn) throw new Refused(403, 'full');
    if (x.what === 'look') return { from: g.green };
    await named(); await room();
    if (!await db.prepare('UPDATE duels SET b = ?, at = ? WHERE id = ? AND b IS NULL RETURNING id').bind(me, now, g.id).first()) throw new Refused(403, 'full');
    return { game: view(await load(), me) };
  }
  if (!part) throw new Refused(403, 'full');
  if (x.what === 'stop') {
    if (!g.over) await db.prepare('UPDATE duels SET over = 2, at = ? WHERE id = ? AND over = 0').bind(now, g.id).first();
    return {};
  }

  const n = g.turn, visits = JSON.parse(g.visits), throws = JSON.parse(g.throws), last = n === S.VISITS - 1, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  // The answer to an earlier try may have got lost. Then the same throw or stack is fine.
  if (x.what === 'throw' && same((x.n === n ? throws : visits[x.n]?.throws)?.[x.i], x.t) && S.who(x.n) === (g.a === me ? 0 : 1)) return { over: !!g.over };
  if (x.what === 'stack' && x.n === n - 1 && same(visits[x.n].stack, x.stack) && S.who(x.n) === (g.a === me ? 0 : 1)) return { over: false, tagged: false };
  if (g.over || x.n !== n || (S.who(n) ? g.b : g.a) !== me) throw new Refused(409, 'newer');
  const p = n ? S.play({ seed: g.seed }, n, visits[n - 1].stack, JSON.parse(g.sums)) : null;
  for (const t of throws) S.again(p, t);
  // Only when nothing changed since it was read.
  const save = async (turn, over, sums) => {
    if (!await db.prepare('UPDATE duels SET turn = ?, visits = ?, throws = ?, sums = ?, over = ?, at = ? WHERE id = ? AND turn = ? AND throws = ? AND over = 0 RETURNING id').bind(turn, JSON.stringify(visits), JSON.stringify(turn > n ? [] : throws), sums, over, now, g.id, n, g.throws).first()) throw new Refused(409, 'newer');
  };
  const sums = () => JSON.stringify(p ? { points: p.state.points, delay: p.state.delay } : {});
  const them = S.who(n) ? g.a : g.b, bold = name => `**${(name || '').replace(/_/g, '\\_')}**`;

  if (x.what === 'throw') {
    if (!p || p.state.phase !== 'aim' || x.i !== throws.length) throw new Refused(409, 'newer');
    if (!S.goodThrow(x.t)) throw new Refused(400, 'order');
    S.again(p, x.t);
    throws.push(x.t);
    if (!last || p.state.phase !== 'done') { await save(n, 0, g.sums); return { over: false }; }
    visits.push({ throws });
    await save(n + 1, 1, sums());
    return { over: true, tagged: await tag(db, env, them, `The last shift is over. ${bold(g.green)} ${p.state.points[0]}, ${bold(g.pink)} ${p.state.points[1]}. See what happened:`) };
  }
  if (x.what === 'stack') {
    if (last || (p && p.state.phase !== 'done')) throw new Refused(409, 'newer');
    if (!S.goodStack(x.stack)) throw new Refused(400, 'order');
    visits.push({ throws, stack: { x: x.stack.x, at: x.stack.at } });
    await save(n + 1, 0, sums());
    return { over: false, tagged: !!them && await tag(db, env, them, n ? `${bold(S.who(n) ? g.pink : g.green)} is done for ${S.who(n) ? 'the night' : 'the day'}. Your shift starts:` : `${bold(g.green)} challenges you to the day and night shift. Five ducks are waiting:`) };
  }
  throw new Refused(400, 'order');
}

// One message that tags one player, when they ticked the box. A turn never fails because of it.
async function tag(db, env, id, text) {
  const who = env.DISCORD_WEBHOOK && await db.prepare('SELECT a.discord FROM tags t JOIN accounts a ON a.player = t.player WHERE t.player = ?').bind(id).first();
  if (!who) return false;
  try {
    const res = await fetch(env.DISCORD_WEBHOOK.trim(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(5000), body: JSON.stringify({
      username: 'ParcelTouch depot', allowed_mentions: { users: [who.discord] }, // nobody else, whatever is in a nickname
      content: `<@${who.discord}> ${text} <${HOME}>\n-# You ticked the box for these tags in the game. Untick it there to stop them.`,
    }) });
    if (!res.ok) console.error(`Discord answered ${res.status} to a tag.`); // without the address: it is a secret, and logs are not
    return res.ok;
  } catch (e) { console.error(`No tag: ${e.name}`); return false; }
}
