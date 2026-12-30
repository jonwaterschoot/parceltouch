/* How far the player is, and about how long the rest takes. No browser calls and no clock:
   the minutes come from the moves that are left, so they only go down when a load is done. js/far.js shows them. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const MOVES = [14, 33, 37, 41, 31]; // per stage, the middle of what js/deal.js gives. The test checks them.
  const MOVE = 0.1; // minutes per move, with time to look. A guess.
  const DUCKS = 0.5; // minutes for the ducks between two stages
  const HUNT = 2; // minutes for one pull request in the bug hunt, at its first tempo
  const BUGS = 3; // between two stages, as in js/game.js
  const FILES = 5; // pull requests in a release, as in js/bugs.js

  // Packed racks, vehicle loads or stops in a whole stage.
  PT.loads = function (level) {
    const R = PT.rules, s = R.create(level), all = s.slots.flatMap(x => x.items);
    if (level.route) return s.route.length;
    if (level.caps) return s.slots.reduce((n, x) => n + (x.line?.length || 0), 0);
    return level.vans ? s.slots.reduce((n, x) => n + (x.type === 'van' ? all.filter(p => R.kindOf(p) === x.only).length / x.cap : 0), 0) : all.length / level.height;
  };
  // Rounded up, and coarser when it is longer: a guess should look like one.
  PT.minutes = function (m) {
    if (m > 90) return `${Math.ceil(m / 30) / 2} hours`;
    const n = m > 10 ? Math.ceil(m / 5) * 5 : Math.max(1, Math.ceil(m - 1e-9));
    return `${n} min`;
  };

  // merged: pull requests in the bug hunt so far.
  PT.progress = function (game, merged = 0) {
    const g = game.state, kinds = PT.collection.kinds.length, last = game.levels.length - 1, whole = MOVES.reduce((a, b) => a + b) * MOVE + last * DUCKS;
    const stages = game.levels.map((l, i) => {
      const total = PT.loads(PT.layout(l, g.deals[i] ?? PT.written(l))), done = i < g.level || (i === g.level && g.won) ? total : i === g.level ? Math.min(total, g.state.done.length) : 0;
      return { name: l.name, unit: l.route ? 'stop' : l.vans ? 'load' : 'rack', total, done, now: i === g.level && done < total, minutes: MOVES[i] * MOVE * (1 - done / total) };
    });
    const caught = g.ducks?.state.phase === 'ready' ? 1 : 0; // they come once the stage is done
    // The whole order: every stage, and the ducks after it. here: the step the player is at. Ducks can be skipped, and then count as done.
    const steps = stages.flatMap((s, i) => {
      if (game.free || i === last) return [s];
      const now = i === g.level ? g.ducks?.state : null, total = now ? now.need.reduce((a, b) => a + b) : BUGS, done = i < g.level || (now && caught) ? total : now ? now.caught : 0;
      return [s, { ducks: true, name: 'Ducks', unit: 'bug', total, done, minutes: done === total ? 0 : DUCKS }];
    });
    const here = game.free ? g.level : g.level * 2 + (g.won && g.level < last ? 1 : 0), part = steps[here].done / steps[here].total;
    // Where that is on the way to the door, 0 to 1. The ducks stand halfway to the next stage, and only the next stage itself is at its number.
    const at = (g.level + (game.free || g.level === last ? part : steps[here].ducks ? 0.5 + part * 0.3 : part / 2)) / game.levels.length;
    const minutes = stages.reduce((n, s) => n + s.minutes, 0) + (last - g.level - caught) * DUCKS, have = Math.min(g.opened, kinds);
    const rest = g.unwrapped ? kinds - have : kinds - have - 1; // orders after this one, until every instrument is there
    return {
      stages, steps, here, at, minutes,
      studio: { have, kinds, opened: g.opened, places: PT.collection.places.length, minutes: have === kinds ? 0 : (g.unwrapped ? 0 : minutes) + rest * whole },
      hunt: { merged: merged % FILES, files: FILES, release: Math.floor(merged / FILES) + 1, minutes: HUNT },
    };
  };
  PT.STAGE_MOVES = MOVES;
})(globalThis);
