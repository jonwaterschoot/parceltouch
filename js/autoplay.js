/* Keeps time for the creatures: one pick or place on every beat, until the game says they are done.
   When the page plays by itself (game.tour, see js/music.js) they also go on to the next stage, for as long as nobody takes over. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const TUNE = 16, LOOK = 6; // beats that a finished stage plays its tune, and before the creatures start on the next one
  // untilBeat gives the ms to the next beat, so the creatures move with the loops.
  // bugs(): opens the bug hunt after an order, js/music.js, and says whether it did.
  PT.createAutoplay = function (game, untilBeat, bugs = () => false) {
    let timer = 0, on = false; // on: they go from stage to stage
    const after = (beats, fn) => { clearTimeout(timer); timer = setTimeout(fn, beats * 60000 / game.state.tempo); };
    const work = () => game.send('auto'), onward = () => { if (!bugs()) game.send('next'); };
    function wait() {
      clearTimeout(timer);
      if (game.state.auto) timer = setTimeout(step, untilBeat());
    }
    function step() {
      if (!document.hidden || game.tour) game.send('autoStep');
      if (game.state.auto) wait(); // or the timer of the next stage would stop here
    }
    game.on(e => {
      if (e.type === 'auto') on = game.tour && e.on;
      if (e.type === 'auto' || (e.type === 'tempo' && game.state.auto)) wait();
      if (on && e.type === 'won') after(TUNE, onward);
      if (on && e.type === 'level') after(LOOK, work);
    });
    return { start() { on = true; after(LOOK, work); } };
  };
})(globalThis);
