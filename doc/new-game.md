# Add a game to the leaderboard

A game gets a list of best runs, a title of the week with a Discord post, a share card and an answer that adds or takes points. Most of that comes from one entry in [`js/best.js`](../js/best.js).

## Before you start

- [ ] A run is a seed plus the list of what the player did. The rules make no browser calls, so the server can play the run again.
- [ ] Score only what that replay shows. Played time, tempo and hints are what the browser says: leave them out, or give them little weight.
- [ ] The replay takes less than about 5 ms. The free plan of Cloudflare gives about 10 ms per request. Pinball needs more for a long game.
- [ ] Rules with movement in them use no `Math.sin`, `Math.cos` or `Math.hypot`: browsers round those differently, and the server would find another score.
- [ ] Rounds that play by themselves do not count.

## Steps

1. Add an entry to `PT.GAMES` in `js/best.js`. The top of that file says what each field is. The `parts` add up to 1000, and the points of all `answers` together to 0. A plain high score has `high` instead, and skips steps with answers.
2. Give it `play(run)`: it plays the run again and returns `{ id, score, note, luck }`, or `null` when the run is not right. A run may hold anything, so check every value.
3. Import the rules of the game at the top of `server/worker.mjs`. The path `/run`, the lists, the limit per day and removing a player work by themselves.
4. On the page of the game, load `js/score.js`, `js/best.js`, `js/card.js`, `js/art.js` and `js/ranks.js`, and make the window with `PT.createRanks('ID')`. The page needs a button with the id `openRanks`.
5. When a run is done, call `ranks.addRun('ID', run, asked)`. It is sent when the player has a nickname, and waits for one otherwise. `asked` is true when the player asked for the answer.
6. Call `PT.counted('round')` when a round is finished, for **Count my visits**. It sends nothing without a yes. To count the game apart, add a column to `visits` in `server/worker.mjs`.
7. Show the answer with `PT.answer('ID', luck)` and `PT.answerLine()`. The player asks before the run is sent, once, and there is no way back.
8. Add a run and a made-up run to `test/server.test.mjs`. Update the leaderboard part of the README, `privacy.html` and the changelog.
9. After the merge, run `npm run board:deploy`. Runs sent before that are refused, or do not get on the new list.

Orders and rounds of the bug hunt have paths of their own, `/order` and `/hunt`, because they also count for Employee, Nerd and Patron of the week.

## Weights that work

Try the points on simulated players before you choose them: a careful one, a quick one and one that guesses. Guessing should end far below careful play.

## Discord

On Monday the server posts all titles to Discord in one message with one picture. A title that nobody earned is left out. The name without "of the week" and the line have room for 28 letters each.
