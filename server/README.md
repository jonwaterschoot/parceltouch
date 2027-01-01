# Leaderboard server

A Cloudflare Worker with a D1 database. The game on GitHub Pages sends it finished orders and rounds of the bug hunt, and it keeps the lists. The free plan of Cloudflare is enough.

## Put it online

Needs Node.js and a Cloudflare account. Run these in the main folder of the repository:

1. `npx wrangler@4 login` opens the browser to sign in to Cloudflare.
2. `npm run board:deploy` makes the database, puts the server online and prints its address, such as `https://parceltouch.NAME.workers.dev`. The first time it may ask you to choose NAME. It also writes the id of the database to `wrangler.toml`. That id is no secret, so commit it.
3. Put the address in `PT.BOARD` in `js/places.js`, without a slash at the end. An empty address hides the leaderboard and **Count my visits** in the game.

Deploy again after a change in `server/`, `js/rules.js`, `js/deal.js`, `js/levels.js`, `js/score.js`, `js/best.js`, `js/card.js`, `js/bugs.js`, `js/throw.js`, `js/duel.js`, `js/shifts.js` or `wrangler.toml`. Until then the server plays orders by the old rules and refuses new ones.

## Post the titles to Discord

1. In Discord, open the settings of the channel, then **Integrations** › **Webhooks** › **New Webhook** › **Copy Webhook URL**.
2. Run `npx wrangler@4 secret put DISCORD_WEBHOOK` and paste the address when it asks.

3. Run `npm run board:test` and paste the address again. The server posts the titles right away, marked as a test, with an example for a title that nobody has. It only does that when both addresses are the same. After that the command can delete the test post.

Every Monday at 00:05 UTC the titles appear there, in one message with one picture. A title that nobody earned that week is left out. Anyone with the address can post in the channel, so never put it in a file here. To stop: `npx wrangler@4 secret delete DISCORD_WEBHOOK`.

To delete posts, such as old tests, run `npm run board:clean`. It asks for the address and for the links of the posts, shows what they say, and deletes them after you confirm. It can only delete posts of this webhook, and it needs no rights in the channel.

## Sign in with Discord

1. In the [Discord Developer Portal](https://discord.com/developers/applications), make an application. Under **OAuth2**, add these **Redirects**: `https://jonwaterschoot.github.io/parceltouch/` and `http://localhost:8080/`. They are the addresses in `HOMES` in `worker.mjs`.
2. Under **General Information**, set the **Privacy Policy URL** to `https://jonwaterschoot.github.io/parceltouch/privacy.html`.
3. Put the **Client ID** in `PT.DISCORD` in `js/score.js`. It is public. While it is empty, the game has no sign-in button.
4. Under **OAuth2**, press **Reset Secret** and copy the **Client Secret**. Run `npx wrangler@4 secret put DISCORD_SECRET` and paste it when it asks. Never put it in a file here.
5. Run `npm run board:deploy`.

To try it with `npm run board`, put `DISCORD_SECRET=...` in a file `.dev.vars`. Git ignores that file.

Discord sends the player back to the game with a code. The server trades the code for the account number and name, and hands the access back right away. When a sign-in fails, `npx wrangler@4 tail` shows what Discord answered.

## The day and night shift between two players

`duels.mjs` keeps the matches of players who signed in with Discord. It plays every duck again, and a duck counts as soon as it is thrown, so nobody can try again after a reload. A program could still work out the best throw: the rules cannot tell.

- When a visit ends, the server posts in the channel of `DISCORD_WEBHOOK` and tags who is next. Only players who ticked **Others may challenge me** are tagged, and only they can be challenged by nickname. Without the secret there are no tags, and the matches work.
- A match started with **Anyone may join** is in `GET /duels`, which everybody can read: its id and the nickname of who began, until somebody joins. Every other match only goes to its two players.
- Discord only alerts players who can see that channel.
- At most 10 matches at the same time and 10 new ones a day per player. A match that nobody plays for 30 days is deleted.
- After a change to a flight in `js/duel.js` or to `js/shifts.js`, raise `VERSION` in `js/shifts.js`. Matches by the older rules then disappear from the lists.

## What counts

- The game sends the layouts and actions of an order. The server plays it again with the same rules, and adds up the result itself.
- Parcels in clean loads count, from before the creatures took over. The order must end with a profit: cones earned minus cones thrown out. Scales do not count as a loss.
- Best order and Best round of the week have the most points for one order or one round of the bug hunt. The server counts them itself. For an order, the hints and the help of the creatures are what the browser says. The answer of the customer or the developer follows from the order or round. Orders and rounds from before these lists are not on them, because the server did not keep their moves.
- Pinball score of the week is the highest score on the pinball table. The server plays the game again from what the player pressed, which takes about 6 ms for each 100 seconds of play. It refuses games of more than 20 minutes. Cloudflare allows a Worker to pass its 10 ms now and then.
- Employee of the week has the most parcels of the past week. A tie goes to more profit, then to fewer days late.
- Nerd of the week has the most points in the bug hunt. The server plays each pull request again, and counts the features hit by mistake and the bugs hit with the first duck itself. The tempo and playing on a real Simple Touch are what the browser says: a replay cannot prove them.
- Patron of the week donated the most cones, 4 for each round by a hired developer. A round that plays itself cannot be checked, so donations only count up to the profit of the orders that this player submitted. The rest waits in the browser.
- An order or pull request counts once, and at most 40 of each a day per player.
- Someone who writes a program to solve orders can still get on the list. The rules cannot tell a program from a person.

## What it keeps

Totals of visits, without who. And from who submits a score: the nickname, the totals per week, the points of the best order, round and pinball game per week, the layout numbers and time of each of them, and a hash of a random key that the game made. With Discord: the number of the Discord account, a copy of the game without its key, the hash of the key of each browser that signed in, the matches of the day and night shift and which of them anyone may join, and whether others may challenge and tag this player. The name on Discord only goes to the browser. No email address, and no IP address: Cloudflare sees it, and uses it for a minute to limit how often one address can post. **Remove me from the leaderboard** and **Delete my online data** in the game delete all of it. After a change here, update `privacy.html`.

The key also travels in the file of **Save my game**. Whoever has that file can submit under the nickname, or remove it. When the player signed in with Discord, the key also opens the online copy.

## See how much is played

Open the address of the server with `/numbers` behind it, such as https://parceltouch.jonwtr.workers.dev/numbers. It shows the players, orders, parcels, pull requests and donated rounds, for all time and per week. `from` is the Monday that a week starts. The game shows this week and all time at the bottom of the leaderboard.

The first five only add up the scores that players submitted. Somebody who plays without the leaderboard is not in them, and somebody who removes themselves drops out of them. Everybody can open the address, and it has no names.

`visitors`, `stages` and `rounds` are different: they come from everybody who ticked **Count my visits**, also without a score. The real numbers are higher.

- The Belgian Data Protection Authority wants permission before a site counts its visitors, [also for its own statistics](https://www.autoriteprotectiondonnees.be/professionnel/themes/internet/cookies). So the box is never ticked by itself, and before that nothing is stored or sent.
- A visitor is one browser. It counts once per week, and once for all time. Somebody with a phone and a computer counts twice, and so does somebody who ticks the box again after half a year or after unticking it.
- `stages` are finished stages of the parcel game, `rounds` finished rounds of the bug hunt. The playground and endless autoplay do not count.
- The table `visits` only has totals. The browser remembers which week it was counted in, not the server.
- Somebody can send made-up visits. The server only limits how many come from one address per minute.

## Add a game

The steps are in [doc/new-game.md](../doc/new-game.md).

## Look after the names

A few rude words are refused in `server/worker.mjs`. To hide a nickname that got through:

```
npx wrangler@4 d1 execute DB --remote --command "UPDATE players SET hidden = 1 WHERE name = 'the name'"
```

`hidden = 0` brings it back.

## Try it on your computer

`npm run board` starts the server with its own local database, and `npm run dev` the game. At http://localhost:8080 the game uses that one. `npm test` checks the server without Cloudflare.
