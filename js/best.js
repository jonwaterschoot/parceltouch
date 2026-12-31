/* Every game with a list of best runs: its points, its list and what somebody says about the run. No browser calls:
   js/ranks.js shows it, and server/worker.mjs uses it to check. How to add a game: doc/new-game.md
   A best run is at most 1000 points, plus or minus LUCK for the answer, except in a game with high. Only a player's best run is on the list.

   name, tab, card   the title of the week, the button of the list, and the share card of whoever is on it without the title
   line              what a card says about a row from the server: { name, score, survey, note }
   note, column      one whole number that stands beside the points, and its name. Fewer is better: it decides a tie
   parts             what the points are made of: their name and the most they can give, together 1000
   none, rule        the list while it is empty, and what counts
   ask, says         the button, and how the answer begins
   answers           rate: out of 10, points: up to LUCK either way. All of a game together make 0, so asking is a fair gamble
   high              a plain high score: no most, so no parts, ask, says or answers
   play              only for a game that sends its runs to /run: plays the run again. null, or { id, score, note, luck }.
                     The run may hold anything. id: a text that is the same for the same run. luck: whole numbers from the run, for the answer
   The order and the round of the bug hunt have a path of their own on the server, because they also count for other lists. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const days = n => `${n} day${n === 1 ? '' : 's'} late`, hits = n => `${n} feature${n === 1 ? '' : 's'} hit`;
  PT.LUCK = 50;
  PT.GAMES = {
    order: {
      name: 'Best order of the week', tab: 'Best order', card: 'Sorting with care', line: r => `${r.score} points, ${days(r.note)}`,
      column: 'Late', parts: { days: ['On time', 500], moves: ['Moves', 300], loads: ['Clean loads', 200] },
      none: 'No scores yet. Finish an order and yours is the first.',
      rule: 'Your best order counts, so playing more does not add up. At most 1000 points: 500 for being on time, 300 for few moves and 200 for clean loads. The customer can add or take 50.',
      ask: 'Ask the customer', says: 'The customer gives',
      answers: [
        { rate: 2, points: -40, text: 'The customer needed it for a gig, had to use their guitar skills instead, and got booed off the stage.' },
        { rate: 0, points: -50, text: 'The customer hates all these surveys. He even sent his parcel back out of anger.' },
        { rate: 9, points: 40, text: 'This chilled customer even forgot about the order, and was totally surprised.' },
        { rate: 11, points: 50, text: 'This musician made the person doing the survey listen to a noise punk drone set, and was so satisfied that she gave an 11. It broke the survey database.' },
        { rate: 8, points: 30, text: 'The customer finally tidied the studio while waiting. The parcel is now the only thing on the floor.' },
        { rate: 3, points: -30, text: 'The cat moved into the box. Nobody has dared to look for the instrument.' },
        { rate: 10, points: 50, text: 'The neighbour took the parcel in and could not resist. They are a duo now.' },
        { rate: 4, points: -20, text: 'The customer read the whole manual while waiting. Now nothing is a surprise.' },
        { rate: 7, points: 20, text: 'The customer loves the box. They have not looked inside yet.' },
        { rate: 1, points: -50, text: 'The customer held one drone so long that they missed the doorbell. Twice.' },
        { rate: 6, points: 10, text: 'The customer answered every question with a slow filter sweep. We wrote it down as satisfied.' },
        { rate: 5, points: -10, text: 'The customer rates everything a 5. Also their own wedding.' },
        { rate: 9, points: 40, text: 'The customer says the parcel hums in the right key. We did not know that it hums.' },
        { rate: 2, points: -40, text: 'The customer had bought a second one by then. And a third one, to be sure.' },
      ],
    },
    hunt: {
      name: 'Best round of the week', tab: 'Best round', card: 'Hunting with care', line: r => `${r.score} points, ${hits(r.note)}`,
      column: 'Hit', parts: { clean: ['Features left alone', 400], away: ['No bugs got away', 200], quick: ['Quick hits', 200], ducks: ['First ducks', 200] },
      none: 'No rounds yet. Do a bug hunt and yours is the first.',
      rule: 'Your best round of the bug hunt counts. At most 1000 points: 400 for leaving features alone, 200 when no bug gets away, 200 for quick hits, and 200 for bugs hit with the first duck. A developer can add or take 50. The tempo does not count here.',
      ask: 'Ask for a review', says: 'The developer gives',
      answers: [
        { rate: 4, points: -20, text: 'The dev was just about to close their computer when this one came through. They really wanted to go home.' },
        { rate: 10, points: 50, text: 'You solved the problem the dev had been struggling with all week.' },
        { rate: 0, points: -50, text: 'The dev was too busy playing the instruments instead of testing them, and accidentally pushed a zero star rating.' },
        { rate: 9, points: 40, text: 'The dev printed your code and hung it above the synth.' },
        { rate: 2, points: -40, text: 'The dev prefers tabs.' },
        { rate: 8, points: 30, text: 'The dev did not understand any of it, but all the lights are green.' },
        { rate: 3, points: -30, text: 'The dev reviewed it on a phone, on a train, in a tunnel.' },
        { rate: 11, points: 50, text: 'The rubber duck had approved it already. The dev never argues with the duck.' },
        { rate: 1, points: -50, text: 'Your fix broke the coffee machine. Nobody knows how the two were connected.' },
        { rate: 7, points: 20, text: 'Looks good to me, wrote the dev, four seconds after it came in.' },
        { rate: 5, points: -10, text: 'The dev had another pull request open, and gave you its stars.' },
        { rate: 6, points: 10, text: 'The dev wants one more comment in the code, but forgot to say where.' },
      ],
    },
    pinball: {
      name: 'Pinball score of the week', tab: 'Pinball', card: 'Keeping the balls rolling', line: r => `${r.score.toLocaleString('en')} points`,
      column: 'Extra', high: true,
      none: 'No games yet. Play the pinball table in the playground and yours is the first.',
      rule: 'Your highest score on the pinball table counts. Extra is how many extra balls you played: at the same score, fewer is better.',
      play(run) {
        const { seed, log } = run || {}, g = PT.replayPinball(seed, log);
        return g && { id: `${seed}`, score: g.score, note: g.earned - g.extra };
      },
    },
  };
  // luck: whole numbers that belong to the run. The same run gets the same answer, so asking again changes nothing, and the server finds it too.
  PT.answer = function (game, luck) {
    const { answers } = PT.GAMES[game];
    return answers[PT.random(luck.reduce((h, n) => Math.imul(h ^ n % 2 ** 32, 0x01000193), 0x811c9dc5))() % answers.length];
  };
  PT.answerLine = (game, a) => `${PT.GAMES[game].says} ${a.rate} out of 10, ${a.points < 0 ? '-' : '+'}${Math.abs(a.points)} points. ${a.text}`;

  // The points of a round of the bug hunt, from PT.replayHunt() or from the state of a hunt. They need no trust in the browser.
  const FEATURE = 50, AWAY = 20, SLOW = 7; // off for each, and the beats after which a hit is no longer quick
  PT.scoreHunt = function ({ broken, firsts, away, took }) {
    const most = PT.GAMES.hunt.parts, quick = took.reduce((n, t) => n + Math.max(0, Math.min(1, (SLOW - t) / (SLOW - 1))), 0) / (took.length + broken || 1);
    const parts = {
      clean: Math.max(0, most.clean[1] - FEATURE * broken), away: Math.max(0, most.away[1] - AWAY * away),
      quick: Math.round(most.quick[1] * quick), ducks: Math.round(most.ducks[1] * Math.min(1, firsts / PT.BUGS[1])),
    };
    return { score: Object.values(parts).reduce((a, b) => a + b), parts, note: broken };
  };

  for (const [id, { name, line }] of Object.entries(PT.GAMES)) PT.TITLES.push({ id, name, line });
})(globalThis);
