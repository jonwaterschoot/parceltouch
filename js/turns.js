/* The online duels that wait for you: a number on the Menu button, a line in the Menu, and a row at the top of the playground.
   Only asks the server when this browser is signed in, at most once a minute. js/online.js tells when something changed.
   Runs after places.js, on every page. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const KEEP = 'parceltouch-turns', MINUTE = 6e4; // the last answer, only in this tab
  const read = (store, key) => { try { return JSON.parse(store.getItem(key)); } catch { return null; } };
  const who = () => read(localStorage, 'parceltouch-login')?.who;
  const quiet = !PT.BOARD || PT.trial || PT.music; // those pages send nothing
  const button = document.getElementById('open-menu'), line = document.querySelector('#menu [data-go=duels]'), hello = document.getElementById('hello');
  const mine = g => !g.over && g.visits.length % 2 === g.side;
  let games = [];

  function show() {
    const now = games.filter(mine), n = now.length;
    button.querySelector('.waits')?.remove();
    if (n) button.insertAdjacentHTML('beforeend', `<b class="waits"><span class="hide">, duels where it is your turn: </span>${n}</b>`);
    line.textContent = n ? `Your turn in ${n} duel${n > 1 ? 's' : ''}` : games.length ? 'Your duels' : 'Challenge a player';
    line.classList.toggle('go-now', n > 0);
    if (!hello) return;
    document.getElementById('waiting')?.remove();
    const going = games.filter(g => !g.over);
    if (!going.length) return;
    const row = Object.assign(document.createElement('section'), { id: 'waiting' });
    row.setAttribute('aria-label', 'Your duels');
    row.append(Object.assign(document.createElement('b'), { textContent: 'Your duels' }));
    for (const g of now.slice(0, 3)) row.append(Object.assign(document.createElement('a'), { className: 'install go-now', href: `duel.html#duel=${g.id}`, textContent: g.names[1 - g.side] ? `Your turn against ${g.names[1 - g.side]}` : 'Your turn: stack your side' }));
    row.append(Object.assign(document.createElement('a'), { className: 'install', href: 'duel.html#online', textContent: n ? 'All duels' : `${going.length} waiting for the other` }));
    hello.after(row);
  }
  const keep = list => { games = list; try { sessionStorage.setItem(KEEP, JSON.stringify({ at: Date.now(), who: who(), games })); } catch {} show(); };
  async function ask(again) {
    if (quiet || !who()) { games = []; return show(); }
    const was = read(sessionStorage, KEEP);
    if (was?.who === who() && Array.isArray(was.games)) { games = was.games; show(); if (!again && Date.now() - was.at < MINUTE) return; }
    try {
      const res = await fetch(PT.BOARD + '/duel', { method: 'POST', body: JSON.stringify({ key: read(localStorage, 'parceltouch-rank')?.key, what: 'list' }), signal: AbortSignal.timeout(15000) }), x = await res.json();
      if (Array.isArray(x.games)) keep(x.games);
    } catch {} // without an answer everything stays as it was
  }
  PT.turns = { ask: () => ask(true), keep };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ask(); });
  addEventListener('storage', e => { if (e.key === 'parceltouch-login') ask(); });
  ask();
})(globalThis);
