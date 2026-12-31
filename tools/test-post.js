/* Lets the leaderboard server post a test card of each title to Discord. Run: npm run board:test
   Asks for the webhook address, so that it is not kept in a file or in the history of the terminal. */
const fs = require('node:fs'), path = require('node:path'), readline = require('node:readline');
for (const f of ['bugs', 'score', 'best']) require(`../js/${f}.js`); // the titles
const board = process.env.BOARD || /PT\.BOARD = '(https:[^']+)'/.exec(fs.readFileSync(path.join(__dirname, '../js/places.js'), 'utf8'))?.[1];
const why = {
  webhook: 'The server has another address. Paste the full webhook address, or set it again: npx wrangler@4 secret put DISCORD_WEBHOOK',
  'no secret': 'The server has no address yet. Run: npx wrangler@4 secret put DISCORD_WEBHOOK',
  path: 'The server is older than this command. Run: npm run board:deploy',
  busy: 'Too many tries. Wait a minute, then run this again.',
};
const stop = text => { console.error(text); process.exitCode = 1; };
const ask = readline.createInterface({ input: process.stdin, output: process.stdout });
ask.question('Webhook address: ', async webhook => {
  ask.close();
  for (const { id: title } of globalThis.PT.TITLES) {
    try {
      const res = await fetch(board + '/test', { method: 'POST', headers: { Origin: 'http://localhost:8080' }, body: JSON.stringify({ webhook: webhook.trim(), title }) });
      if (!res.ok) { const { error } = await res.json(); return stop(why[error] || error); }
    } catch { return stop(`No answer from ${board}. Check your connection and try again.`); }
  }
  console.log('Posted a card for each title. Look in the Discord channel.');
});
