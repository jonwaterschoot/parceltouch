/* The online duels that wait for you: a number on the Menu button, a line in the Menu, and a row at the top of the playground.
   Below that, also without signing in, the duels that anyone may join. The playground asks for those once, and sends nothing about you.
   Asks for your own only when this browser is signed in, at most once a minute. js/online.js tells when something changed.
   Runs after places.js, on every page. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const KEEP = 'parceltouch-turns', MINUTE = 6e4; // the last answer, only in this tab
  const read = (store, key) => { try { return JSON.parse(store.getItem(key)); } catch { return null; } };
  const who = () => read(localStorage, 'parceltouch-login')?.who;
  const quiet = !PT.BOARD || PT.trial || PT.music; // those pages send nothing
  const button = document.getElementById('open-menu'), line = document.querySelector('#menu [data-go=duels]'), hello = document.getElementById('hello');
  const mine = g => !g.over && g.visits.length % 2 === g.side;
  const FEW = 4; // how many open duels show before the button for the rest
  let games = [], open = [], all = false;

  const row = (id, title) => {
    const box = Object.assign(document.createElement('section'), { id, className: 'duels' });
    box.setAttribute('aria-label', title);
    box.append(Object.assign(document.createElement('b'), { textContent: title }));
    return box;
  };
  const link = (box, href, text, go) => box.append(Object.assign(document.createElement('a'), { className: go ? 'install go-now' : 'install', href, textContent: text }));
  function showOpen() {
    document.getElementById('open-duels')?.remove();
    const others = open.filter(o => !games.some(g => g.id === o.id)); // not your own
    if (!others.length) return;
    const box = row('open-duels', 'Duels you can join');
    for (const o of all ? others : others.slice(0, FEW)) link(box, `duel.html#duel=${o.id}`, `Play against ${o.name}`);
    if (!all && others.length > FEW) {
      const more = Object.assign(document.createElement('button'), { className: 'install', textContent: `${others.length - FEW} more` });
      more.onclick = () => { all = true; showOpen(); document.querySelectorAll('#open-duels a')[FEW].focus(); };
      box.append(more);
    }
    (document.getElementById('waiting') || hello).after(box);
  }
  function show() {
    const now = games.filter(mine), n = now.length;
    button.querySelector('.waits')?.remove();
    if (n) button.insertAdjacentHTML('beforeend', `<b class="waits"><span class="hide">, duels where it is your turn: </span>${n}</b>`);
    line.textContent = n ? `Your turn in ${n} duel${n > 1 ? 's' : ''}` : games.length ? 'Your duels' : 'Challenge a player';
    line.classList.toggle('go-now', n > 0);
    if (!hello) return;
    document.getElementById('waiting')?.remove();
    const going = games.filter(g => !g.over);
    if (going.length) {
      const box = row('waiting', 'Your duels');
      for (const g of now.slice(0, 3)) link(box, `duel.html#duel=${g.id}`, g.names[1 - g.side] ? `Your turn against ${g.names[1 - g.side]}` : 'Your turn: stack your side', true);
      link(box, 'duel.html#online', n ? 'All duels' : `${going.length} waiting for the other`);
      hello.after(box);
    }
    showOpen();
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
  async function askOpen() {
    if (quiet || !hello) return;
    try {
      const x = await (await fetch(PT.BOARD + '/duels', { signal: AbortSignal.timeout(15000) })).json();
      if (Array.isArray(x.open)) { open = x.open; showOpen(); }
    } catch {}
  }
  PT.turns = { ask: () => ask(true), keep };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ask(); });
  addEventListener('storage', e => { if (e.key === 'parceltouch-login') ask(); });
  ask();
  askOpen();
})(globalThis);
