/* Endless autoplay, as music: index.html?play=music. PT.music, from js/places.js, says that it is on.
   The creatures sort an order, js/autoplay.js. The cones they earned then hire a developer for rounds of the bug hunt, js/hunt.js,
   until too few are left, and they sort a new order. The cones are those of this loop: the player's own game is never read for them
   and nothing is kept. The bug hunt runs in a frame, so the sound needs no new tap. js/sound.js also plays on behind other tabs. */
(function (root) {
  const PT = root.PT = root.PT || {};
  PT.createLoop = function (game, sound, midi, say, turned) {
    const g = game.state, $ = id => document.getElementById(id);
    // The owl plays along, js/desk.js. Its desk in the bug hunt goes on with the same knobs and instruments.
    let most = 1; // loose parcels when the stage began
    const loose = () => g.state.slots.reduce((n, s) => n + s.items.length, 0), begun = () => { most = Math.max(1, loose()); };
    const kept = {}, desk = PT.createDesk($('owlDesk'), {
      sound: sound.desk, untilBeat: sound.untilBeat, tempo: () => g.tempo, say, turned,
      share: () => g.won ? 1 : Math.max(0, 1 - loose() / most),
      calm: () => g.won || g.bankrupt,
      away: () => !$('crew').lastElementChild.hidden, // it helps with the racks
      keys: () => g.auto || g.won, // otherwise they are the racks
    }, kept);
    game.on(e => { if (e.type === 'level') { begun(); desk.next(); } });
    begun();
    $('owlDesk').hidden = false;
    desk.run(true);
    let frame = null, wired = false; // wired: a Simple Touch was connected. Only one page at a time can have it
    // For the page in the frame: how it starts, and what it does with the cones.
    const loop = PT.loop = {
      desk: kept, play: desk, merged: 0, tempo: 0, scale: '', muted: false,
      from: new URLSearchParams(location.search).get('from'),
      cones: () => g.state.money,
      pays: () => game.earned() >= PT.HIRE,
      hire() { const can = loop.pays(); if (can) game.send('hire'); return can; },
      // After the last stage. Says whether there are bugs to pay for.
      open() {
        if (frame || g.level < game.levels.length - 1 || !loop.pays()) return false;
        Object.assign(loop, { tempo: g.tempo, scale: PT.SCALES[game.scale()].id, muted: sound.muted });
        wired = midi.on;
        if (wired) midi.close();
        desk.run(false);
        sound.rest(true);
        frame = Object.assign(document.createElement('iframe'), { id: 'bugs', title: 'Bug hunt', allow: 'autoplay; fullscreen; midi; screen-wake-lock', src: 'bugs.html?play=music' });
        document.querySelector('.desk').inert = true;
        document.body.append(frame);
        frame.focus();
        return true;
      },
      close() {
        if (!frame) return;
        const old = frame;
        frame = null;
        setTimeout(() => { // after the code in it that called this
          old.remove(); // it lets go of the Simple Touch
          document.querySelector('.desk').inert = false;
          if (wired) midi.connect();
          sound.rest(false);
          desk.run(true);
          game.send('tempo', loop.tempo);
          game.send('next');
        });
      },
    };
    return loop;
  };
  // Keeps the screen on, because a phone stops the page with it. say: shows a line, for when the browser waits for a tap.
  PT.stayAwake = function (sound, say) {
    const ask = () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); }; // the browser lets go of it when the page is hidden
    ask();
    document.addEventListener('visibilitychange', ask);
    setTimeout(() => { if (!sound.muted && sound.delay() === null) say('Tap this line to start the sound.'); }, 1500);
  };
})(globalThis);
