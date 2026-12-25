/* Keeps time for the creatures: one pick or place on every beat, until the game says they are done. */
(function (root) {
  const PT = root.PT = root.PT || {};
  // untilBeat gives the ms to the next beat, so the creatures move with the loops.
  PT.createAutoplay = function (game, untilBeat) {
    let timer = 0;
    function wait() {
      clearTimeout(timer);
      if (game.state.auto) timer = setTimeout(step, untilBeat());
    }
    function step() {
      if (!document.hidden) game.send('autoStep');
      wait();
    }
    game.on(e => { if (e.type === 'auto' || e.type === 'tempo') wait(); });
  };
})(globalThis);
