/* Lets the leaderboard server post a test of the titles of the week to Discord. Run: npm run board:test
   Or deletes posts of the webhook, such as old tests. Run: npm run board:clean
   Asks for the webhook address, so that it is not kept in a file or in the history of the terminal. */
const fs = require('node:fs'), path = require('node:path'), readline = require('node:readline');
const board = process.env.BOARD || /PT\.BOARD = '(https:[^']+)'/.exec(fs.readFileSync(path.join(__dirname, '../js/places.js'), 'utf8'))?.[1];
const why = {
  webhook: 'The server has another address. Paste the full webhook address, or set it again: npx wrangler@4 secret put DISCORD_WEBHOOK',
  'no secret': 'The server has no address yet. Run: npx wrangler@4 secret put DISCORD_WEBHOOK',
  path: 'The server is older than this command. Run: npm run board:deploy',
  busy: 'Too many tries. Wait a minute, then run this again.',
};
const lines = readline.createInterface({ input: process.stdin, output: process.stdout });
const typed = lines[Symbol.asyncIterator]();
const ask = async text => { process.stdout.write(text); return ((await typed.next()).value || '').trim(); };
const yes = async text => /^y(es)?$/i.test(await ask(`${text} Type y for yes: `));

// A webhook can read and delete its own messages, and no others.
function message(webhook, id, method) {
  const url = new URL(webhook);
  url.search = '';
  url.pathname += `/messages/${id}`;
  return fetch(url, { method });
}
async function remove(webhook, ids) {
  for (const id of ids) {
    const res = await message(webhook, id, 'DELETE');
    if (res.status === 429) throw new Error('Discord wants a pause. Wait a minute, then run this again for the posts that are left.');
    if (!res.ok) throw new Error(`Discord answered ${res.status} and kept a post. Run this again for the posts that are left.`);
  }
  console.log(`Deleted ${ids.length} post${ids.length === 1 ? '' : 's'}.`);
}

async function test(webhook) {
  const res = await fetch(board + '/test', { method: 'POST', headers: { Origin: 'http://localhost:8080' }, body: JSON.stringify({ webhook }) });
  const { error, message: id } = await res.json();
  if (!res.ok) throw new Error(why[error] || error);
  console.log('Posted the titles. Look in the Discord channel.');
  if (!id) throw new Error(why.path);
  if (await yes('Delete this test post again?')) await remove(webhook, [id]);
}

async function clean(webhook) {
  console.log('In Discord, hold the mouse over a post and choose More > Copy Message Link. Paste one link per line, then an empty line.');
  const found = [];
  for (let text; (text = await ask('Link: '));) {
    const id = /(?:^|\/)(\d{15,22})$/.exec(text)?.[1];
    if (!id) { console.log('That is not a message link. Copy it again with Copy Message Link.'); continue; }
    const res = await message(webhook, id, 'GET');
    if (res.status === 401) throw new Error('Discord does not know this webhook address. Copy it again from the settings of the channel.');
    if (!res.ok) { console.log(res.status === 404 ? 'This webhook has no such post. It can only delete its own.' : `Discord answered ${res.status}. Try this link again.`); continue; }
    const { content, timestamp } = await res.json();
    if (!found.includes(id)) found.push(id);
    console.log(`  ${String(timestamp).slice(0, 16).replace('T', ' ')} UTC  ${content.replace(/\s+/g, ' ').slice(0, 90)}`);
  }
  if (!found.length) return console.log('Nothing to delete.');
  if (await yes(`Delete ${found.length === 1 ? 'this post' : `these ${found.length} posts`}? This cannot be undone.`)) await remove(webhook, found); else console.log('Nothing deleted.');
}

(async () => {
  const webhook = await ask('Webhook address: ');
  if (!/^https?:\/\/\S+\/webhooks\/\d+\/\S+$/.test(webhook)) throw new Error('That is not a webhook address. Copy it from the settings of the channel: Integrations > Webhooks > Copy Webhook URL.');
  await (process.argv[2] === 'clean' ? clean : test)(webhook);
})().catch(e => {
  console.error(e.message === 'fetch failed' ? 'No answer. Check your connection and try again.' : e.message);
  process.exitCode = 1;
}).finally(() => lines.close());
