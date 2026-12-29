# Leaderboard server

A Cloudflare Worker with a D1 database. The game on GitHub Pages sends it finished orders and rounds of the bug hunt, and it keeps the lists. The free plan of Cloudflare is enough.

## Put it online

Needs Node.js and a Cloudflare account. Run these in the main folder of the repository:

1. `npx wrangler@4 login` opens the browser to sign in to Cloudflare.
2. `npm run board:deploy` makes the database, puts the server online and prints its address, such as `https://parceltouch.NAME.workers.dev`. The first time it may ask you to choose NAME. It also writes the id of the database to `wrangler.toml`. That id is no secret, so commit it.
3. Put the address in `PT.BOARD` at the top of `js/ranks.js`, without a slash at the end. An empty address hides the leaderboard in the game.

Deploy again after a change in `server/`, `js/rules.js`, `js/deal.js`, `js/levels.js`, `js/score.js`, `js/card.js`, `js/bugs.js` or `wrangler.toml`. Until then the server plays orders by the old rules and refuses new ones.

## Post the title to Discord

1. In Discord, open the settings of the channel, then **Integrations** › **Webhooks** › **New Webhook** › **Copy Webhook URL**.
2. Run `npx wrangler@4 secret put DISCORD_WEBHOOK` and paste the address when it asks.

3. Run `npm run board:test` and paste the address again. The server posts a test card of each title right away, marked as a test. It only does that when both addresses are the same.

Every Monday from 00:05 to 00:07 UTC the three titles appear there, each with a share card. A title that nobody earned that week is left out. They come one per minute because drawing a card takes much of the time that the free plan gives a run. Anyone with the address can post in the channel, so never put it in a file here. To stop: `npx wrangler@4 secret delete DISCORD_WEBHOOK`.

## What counts

- The game sends the layouts and actions of an order. The server plays it again with the same rules, and adds up the result itself.
- Parcels in clean loads count, from before the creatures took over. The order must end with a profit: cones earned minus cones thrown out. Scales do not count as a loss.
- Employee of the week has the most parcels of the past week. A tie goes to more profit, then to fewer days late.
- Nerd of the week has the most points in the bug hunt. The server plays each pull request again, and counts the features hit by mistake and the bugs hit with the first duck itself. The tempo and playing on a real Simple Touch are what the browser says: a replay cannot prove them.
- Patron of the week donated the most cones, 4 for each round by a hired developer. A round that plays itself cannot be checked, so donations only count up to the profit of the orders that this player submitted. The rest waits in the browser.
- An order or pull request counts once, and at most 40 of each a day per player.
- Someone who writes a program to solve orders can still get on the list. The rules cannot tell a program from a person.

## What it keeps

The nickname, the totals per week, the layout numbers and time of each order or round, and a hash of a random key that the game made. No email address, and no IP address: Cloudflare sees it, and uses it for a minute to limit how often one address can post. **Remove me from the leaderboard** in the game deletes all of it.

The key also travels in the file of **Save my game**. Whoever has that file can submit under the nickname, or remove it.

## Look after the names

A few rude words are refused in `server/worker.mjs`. To hide a nickname that got through:

```
npx wrangler@4 d1 execute DB --remote --command "UPDATE players SET hidden = 1 WHERE name = 'the name'"
```

`hidden = 0` brings it back.

## Try it on your computer

`npm run board` starts the server with its own local database, and `npm run dev` the game. At http://localhost:8080 the game uses that one. `npm test` checks the server without Cloudflare.
