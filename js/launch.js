/* The window that asks first when something in the studio leads somewhere else: the computer to the bug hunt, the pinball table to its own page, the steel door to the parcels.
   js/view.js marks those buttons with data-launch. Its text is made when it opens, from where the game is. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const $ = id => document.getElementById(id);
  const HTML = `<dialog id="launch" aria-labelledby="launchTitle" aria-describedby="launchText"><div class="sheet">
    <div class="what"><canvas aria-hidden="true"></canvas><div><h2 id="launchTitle"></h2><p id="launchText"></p></div></div>
    <div class="pair"><button id="launchStay">Stay here</button><button id="launchGo"></button></div>
  </div></dialog>`;

  PT.createLaunch = function (game, ranks) {
    const g = game.state, hunt = PT.pages.find(p => p.file === 'bugs.html');
    document.body.insertAdjacentHTML('beforeend', HTML);
    const box = $('launch'), room = document.querySelector('#studio canvas');
    let go = null;
    function work() {
      const stage = `Stage ${g.level + 1}, ${game.levels[g.level].name},`;
      if (g.unwrapped) return `A new order starts at stage 1. Your instruments stay here.${ranks.unsent() ? ' Your last score is not on the leaderboard yet: submit it first if you want it there.' : ''}`;
      return g.bankrupt ? 'The owl bought the depot. You can start over there.' : g.won ? `${stage} is sorted. Go on from there.` : `${stage} waits as you left it.`;
    }
    const PLACES = {
      hunt: () => ({ spot: PT.studio.COMPUTER, title: 'Start the bug hunt?', text: 'Your studio and your order stay as they are.', yes: hunt.play, go: () => { location.href = hunt.file; } }),
      pinball: () => ({ spot: PT.studio.PINBALL, title: 'Play pinball?', text: g.friend ? 'Your friend holds the record. Or says so.' : 'It is yours, so no coins needed. Your order waits as it is.', yes: 'Play pinball', go: () => { location.href = 'pinball.html'; } }),
      work: () => ({ spot: PT.studio.WORK, title: 'Go to work?', text: work(), yes: g.unwrapped ? 'Start a new order' : 'Go to work', go: () => game.send('work') }),
    };
    function open(name) {
      const { spot, title, text, yes, go: then } = PLACES[name](), c = box.querySelector('canvas');
      go = then;
      $('launchTitle').textContent = title;
      $('launchText').textContent = text;
      $('launchGo').textContent = yes;
      c.width = spot.w; c.height = spot.h; // the thing itself, as it stands in the room now
      c.getContext('2d').drawImage(room, room.width / 2 + spot.x, spot.y, spot.w, spot.h, 0, 0, spot.w, spot.h);
      box.showModal();
      $('launchGo').focus();
    }
    $('stands').addEventListener('click', e => { const el = e.target.closest('[data-launch]'); if (el) open(el.dataset.launch); });
    box.addEventListener('click', e => {
      if (e.target === box || e.target.closest('#launchStay')) return box.close(); // the backdrop too
      if (e.target.closest('#launchGo')) { box.close(); go(); }
    });
    // A pad of the Simple Touch can leave the room while this is open.
    game.on(e => { if (box.open && ['home', 'level'].includes(e.type)) box.close(); });
  };
})(globalThis);
