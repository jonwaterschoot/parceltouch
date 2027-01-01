/* The day and night shift between two players with Discord: the list of your matches, challenging somebody, and the box for tags.
   It fills the card on the page of the warehouse duel. js/play-shifts.js plays a visit, server/duels.mjs keeps the match. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const WANT = 'parceltouch-duel'; // the match of a link, or list, only in this tab, while somebody signs in
  const safe = text => String(text).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  const why = {
    taken: 'That nickname is taken. Choose another one.', name: 'That nickname is not possible. Use 2 to 16 letters or numbers.',
    busy: 'Too much at once. Wait a minute, then try again.', many: 'You have many matches already. Finish one first, or wait until tomorrow.',
    who: 'They no longer take challenges.', already: 'You two already have a match. Finish that one first.', gone: 'That match is not there any more.',
    full: 'Two others already play that match.', newer: 'This match went on in another window. It is up to date now.', path: 'Playing online is not switched on yet.',
  };
  // o.card: the card on the page. o.play(game): plays a match. o.practise(): the same against the bot. o.back(): to the first card.
  PT.createOnline = function (o) {
    let info = null, busy = false, note = '', sure = '', want = '';
    const problem = x => why[x.error] || 'The server does not answer. Check your connection and try again.';
    async function ask(what, more) {
      try {
        const res = await fetch(PT.BOARD + '/duel', { method: 'POST', body: JSON.stringify({ key: PT.rank.read().key, what, ...more }), signal: AbortSignal.timeout(15000) });
        const x = await res.json();
        if (x.error === 'out') PT.signedOut();
        return x;
      } catch { return { error: 'away' }; }
    }
    const address = id => `${location.href.split('#')[0]}#duel=${id}`;
    const TRY = '<button data-net="practise" class="plain">Try it against the bot</button>';
    const turn = g => !g.over && g.visits.length % 2 === g.side;
    function row(g) {
      const them = safe(g.names[1 - g.side]), text = g.over ? `Played against ${them}` : !them ? g.visits.length ? g.open ? 'In the playground, for anyone' : 'Waits for whoever opens the link' : 'Stack your side first' : turn(g) ? `Your turn against ${them}` : `Waiting for ${them}`;
      return `<li><span>${text}</span><span class="do">${!them && g.visits.length ? `<button data-net="copy" data-id="${g.id}">Copy link</button>` : ''}${turn(g) || g.over ? `<button data-net="play" data-id="${g.id}">${g.over ? 'Result' : 'Play'}</button>` : ''}${g.over ? '' : `<button data-net="stop" data-id="${g.id}">${sure === g.id ? 'Sure?' : 'Stop'}</button>`}</span></li>`;
    }
    function draw() {
      const signed = PT.signedIn();
      o.card.hidden = false;
      o.card.innerHTML = `<div class="slip net"><h2>${want ? 'You are challenged' : 'Challenge a player'}</h2>${signed ? `<p class="as">Signed in as ${safe(PT.online().who)}${info?.name ? `. Others see ${safe(info.name)}` : ''}</p>` : ''}<p role="status">${note}</p>${!signed
        ? `<p>Stack your own warehouse and throw five ducks at theirs, each when you have time. The server keeps the match, so you both sign in with Discord.</p><p>You are not signed in.</p><button data-net="sign">Sign in with Discord</button>${TRY}`
        : !info ? '<p>Looking for your matches.</p>'
        : !info.name ? `<p>Choose a nickname. Other players see it, here and on the leaderboard.</p><div class="link"><input id="netName" maxlength="16" autocomplete="off" aria-label="Nickname"><button data-net="name">Save</button></div>`
        : want ? `<p><b>${safe(want.from)}</b> challenges you. You are Pink, on the night shift, and start with five ducks.</p><button data-net="join">Play</button>`
        : `${info.games.length ? `<ul>${info.games.map(row).join('')}</ul>` : `<p>No matches yet. Stack your own warehouse and throw five ducks at theirs, each when you have time.</p>${TRY}`}
          <div class="link"><select id="netWho" aria-label="Who to challenge"><option value="">Anyone with the link</option><option value="*">Anyone may join</option>${info.others.map(n => `<option>${safe(n)}</option>`).join('')}</select><button data-net="start">Challenge</button></div><p id="netOpen" hidden>Everybody can see this duel and your nickname in the playground, until somebody joins.</p>
          <label><input type="checkbox" id="netTag" ${info.tag ? 'checked' : ''}><span>Others may challenge me, and a message in the Discord channel tags me when it is my turn. <a href="privacy.html">What is kept</a></span></label>`}
        <button data-net="back" class="plain">Back</button></div>`;
      o.drawn();
    }
    const say = text => { note = text; draw(); };
    async function refresh(text = '') {
      note = text;
      if (!PT.signedIn()) { info = null; return draw(); }
      if (!info) draw();
      const x = await ask('list');
      if (o.card.hidden || !o.card.querySelector('.net')) return; // something else is on the card by now
      if (x.error) { if (x.error !== 'out') note = problem(x); info = null; draw(); if (x.error !== 'out') o.card.querySelector('.net p + p')?.remove(); return; }
      info = x;
      PT.turns.keep(x.games);
      if (typeof want === 'string' && want) {
        const y = await ask('look', { id: want });
        if (y.game && turn(y.game)) { want = ''; return o.play(y.game); } // your own match, from the playground
        if (y.from) want = { id: want, from: y.from };
        else { if (y.error) note = problem(y); want = ''; }
      }
      draw();
    }
    // Does something on the server, and then shows how things are.
    async function act(what, more, done) {
      if (busy) return;
      busy = true;
      const x = await ask(what, more);
      busy = false;
      if (x.error === 'out') { info = null; return draw(); }
      if (x.error) return refresh(problem(x));
      return done ? done(x) : refresh();
    }
    o.card.addEventListener('click', async e => {
      const b = e.target.closest('[data-net]'), id = b?.dataset.id, what = b?.dataset.net;
      if (!what) return;
      if (what !== 'stop') sure = '';
      if (what === 'back') { want = ''; note = ''; o.back(); }
      if (what === 'sign') { try { sessionStorage.setItem(WANT, want.id || want || 'list'); } catch {} PT.openLogin?.(); }
      if (what === 'practise') o.practise();
      if (what === 'name') act('name', { name: document.getElementById('netName').value }, x => { PT.rank.write({ name: x.name }); refresh(); });
      if (what === 'join') { const { id } = want; want = ''; act('join', { id }, x => o.play(x.game)); }
      if (what === 'start') { const who = document.getElementById('netWho').value; act('start', who === '*' ? { open: true } : { with: who }, x => o.play(x.game)); } // no nickname has a *
      if (what === 'play') o.play(info.games.find(g => g.id === id));
      if (what === 'stop') { if (sure !== id) { sure = id; return draw(); } sure = ''; act('stop', { id }); }
      if (what === 'copy') { try { await navigator.clipboard.writeText(address(id)); b.textContent = 'Copied'; } catch { say(`Copy this link: ${address(id)}`); } }
    });
    o.card.addEventListener('change', e => { if (e.target.id === 'netWho') document.getElementById('netOpen').hidden = e.target.value !== '*'; if (e.target.id === 'netTag') act('tag', { on: e.target.checked }); });
    o.card.addEventListener('keydown', e => { if (e.target.id === 'netName' && e.key === 'Enter') o.card.querySelector('[data-net=name]').click(); });
    return {
      ask, problem, address,
      show: text => { sure = ''; info = null; refresh(text); },
      // From a link, also after signing in on the way. Returns true when there is one.
      open() {
        want = location.hash.match(/^#duel=([\w-]{36})$/)?.[1] || '';
        let back = location.hash === '#online';
        try { want = want || sessionStorage.getItem(WANT) || ''; sessionStorage.removeItem(WANT); } catch {}
        if (want === 'list') { want = ''; back = true; }
        if (!want && !back) return false;
        history.replaceState(null, '', location.pathname + location.search);
        refresh();
        return true;
      },
    };
  };
})(globalThis);
