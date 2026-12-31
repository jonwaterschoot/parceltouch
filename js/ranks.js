/* The leaderboard window, on the page of the parcel game and of the bug hunt: the titles of the week with their lists,
   and sending in finished orders, pull requests and donations.
   The lists come from server/worker.mjs. PT.BOARD in js/places.js is its address. While that is empty, there is no leaderboard. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const $ = id => document.getElementById(id);
  const AT_ONCE = 4; // pull requests in one post. The server takes more, but has about 10 ms to check them

  // Who you are on the leaderboard. Its own entry in the browser, because both pages use it, also at the same time:
  // so it is read again before every use.
  // key proves that the nickname is yours. sent: the layouts of the last order that is on the list.
  // prs, gifts and runs wait to be sent: pull requests with their hits, the seeds of donated rounds, and runs of other games
  // as { game, run, survey }, see js/best.js.
  const KEY = 'parceltouch-rank';
  const me = {
    read() {
      let x;
      try { x = JSON.parse(localStorage.getItem(KEY)) || JSON.parse(localStorage.getItem('parceltouch'))?.ranks; } catch {} // it was part of the game's entry at first
      const text = k => typeof x?.[k] === 'string' ? x[k] : '', list = k => Array.isArray(x?.[k]) ? x[k].slice(-60) : [];
      return { key: text('key'), name: PT.isName(text('name')) ? x.name : '', sent: text('sent'), prs: list('prs').filter(p => p && typeof p === 'object'), gifts: list('gifts').filter(n => Number.isInteger(n) && n > 0), runs: list('runs').filter(r => r && PT.GAMES[r.game]) };
    },
    write(change) { const x = { ...me.read(), ...change }; try { localStorage.setItem(KEY, JSON.stringify(x)); } catch {} return x; },
  };

  PT.rank = me; // for js/login.js

  const LISTS = { // what js/score.js does not say about a title, because only this window shows it
    employee: { tab: 'Parcels', columns: ['Parcels', 'Profit'], row: r => [r.parcels, `¤${r.profit}`], none: 'No orders yet. Finish one and yours is the first.',
      rule: 'Parcels in clean loads count, from every order that ends with a profit. Loads by the creatures do not.' },
    nerd: { tab: 'Bugs', columns: ['PRs', 'Points'], row: r => [r.prs, r.points], none: 'No pull requests yet. Do a bug hunt and yours is the first.',
      rule: 'Points for the pull requests of the bug hunt that you do yourself. The pull requests are pretend.' },
    patron: { tab: 'Donated', columns: ['Rounds', 'Cones'], row: r => [r.gifts, `¤${r.cones}`], none: 'Nobody donated yet. Hire a developer in the bug hunt and be the first.',
      rule: 'Cones paid to developers in the bug hunt, for the open source cause. They count up to the profit of the orders you submitted.' },
  };
  for (const [id, { tab, column, none, rule }] of Object.entries(PT.GAMES)) LISTS[id] = { tab, columns: [column, 'Points'], row: r => [r.note, r.score.toLocaleString('en')], none, rule };
  const HTML = `<dialog id="ranks" aria-labelledby="ranksTitle"><div class="sheet">
    <div class="bar"><h2 id="ranksTitle">Leaderboard</h2><button id="ranksClose" aria-label="Close">Close</button></div>
    <div id="ranksWhich" role="group" aria-label="List">${Object.keys(PT.GAMES).concat(PT.TITLES.map(t => t.id).filter(id => !PT.GAMES[id])).map(id => ({ id })).map(t => `<button data-title="${t.id}">${LISTS[t.id].tab}</button>`).join('')}</div>
    <div id="ranksHolder"><span aria-hidden="true">${PT.art.courier}</span><p><small></small><b></b><small></small></p></div>
    <div id="ranksMine" hidden><div id="ranksRun"><p><b></b> <span></span></p><ul></ul><p id="ranksAnswer"></p><button id="ranksAsk">${PT.GAMES.order.ask}</button><small>How was it? The answer adds or takes up to 50 points. You can ask once, and it stays.</small></div><p id="ranksWorth"></p>
      <form id="ranksForm"><label for="ranksNick">Nickname</label><input id="ranksNick" maxlength="16" autocomplete="off" spellcheck="false"><button id="ranksSubmit">Submit</button><small>Everybody can see your nickname and totals. After this, pull requests, donations and pinball scores go on the list by themselves.</small></form></div>
    <p id="ranksSay" role="status"></p>
    <div id="ranksLogin" class="sheet-part" hidden><small>Keep your nickname, scores and game when you change to another phone or browser. You can play without it too.</small><button>Sign in with Discord</button></div>
    <div id="ranksSpan" class="pick" role="group" aria-label="Period"><button data-all="0">This week</button><button data-all="1">All time</button></div>
    <p id="ranksHead" aria-hidden="true"><span>Nickname</span><span></span><span></span></p>
    <ol id="ranksRows"></ol>
    <p id="ranksNone" hidden></p>
    <small id="ranksRule"></small>
    <div id="ranksTogether" class="sheet-part" hidden><h3>Everybody together</h3><dl></dl><small>From submitted scores, without names.</small><dl></dl><small>From browsers with <b>Count my visits</b> ticked. The real numbers are higher.</small></div>
    <button id="ranksCard" hidden>Share card</button>
    <button id="ranksLeave" hidden>Remove me from the leaderboard</button>
    <div id="ranksLeaving" role="group" aria-label="Remove me from the leaderboard" hidden><p></p><button id="ranksGone">Remove</button><button id="ranksStay">Keep them</button></div>
  </div></dialog>`;
  const several = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
  const why = {
    name: 'Use another nickname: 2 to 16 letters or digits. Spaces, dots and dashes may go in between.',
    taken: 'Somebody else has that nickname. Choose another one.' + (PT.DISCORD ? ' Is it yours? Sign in with Discord.' : ''),
    profit: 'This order made no profit, so it stays off the list. The next one can count.',
    order: 'The leaderboard could not play this again. Reload the page and submit it once more.',
    busy: 'Too much at once. Wait a while, then submit again.',
  };
  let failed = ''; // why the last post was refused
  const problem = x => why[failed = x.error] || 'The leaderboard does not answer. Check your connection and try again.';

  // first: the title that shows first. game: the parcel game, on its own page. led: shows the best scores in its studio.
  PT.createRanks = function (first, game, led) {
    const OFFER = 7500; // ms after unwrapping, when that scene in js/view.js is over
    const own = !!led && !game.free && !!PT.BOARD; // the player's own game, and not the playground or endless autoplay
    const button = $('openRanks'); // on the page of a game. The parcel game has it only in the Menu
    if (button) button.hidden = !PT.BOARD;
    document.querySelectorAll('.withRanks').forEach(el => { el.hidden = !PT.BOARD; });
    me.write({}); // takes over from the game's entry, before the game stores that without it
    document.body.insertAdjacentHTML('beforeend', HTML);
    const box = $('ranks'), g = game?.state;
    let lists = {}, title = first, all = false, busy = false, came = false, offered = false, login = false, trouble = '', changed = () => {};
    const order = () => g.deals.join();
    const say = text => PT.art.write($('ranksSay'), text);

    async function ask(path, body) {
      busy = true; render();
      try {
        const res = await fetch(PT.BOARD + path, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), signal: AbortSignal.timeout(10000) });
        const x = await res.json();
        if (x.employee) { lists = x; came = true; light(); if (box.open) count(); }
        return x;
      } catch { return { error: 'away' }; } finally { busy = false; render(); }
    }

    // How much everybody played. Without an answer the block stays away: the lists do not need it.
    let sums = null;
    async function count() {
      try {
        const x = await (await fetch(PT.BOARD + '/numbers', { signal: AbortSignal.timeout(10000) })).json();
        if (x.all && Array.isArray(x.weeks)) { sums = x; render(); }
      } catch {}
    }
    function together() {
      $('ranksTogether').hidden = !sums;
      if (!sums) return;
      const DAY = 864e5, monday = new Date((Math.floor((Date.now() / DAY + 3) / 7) * 7 - 3) * DAY).toISOString().slice(0, 10); // weekOf() of the server
      const n = all ? sums.all : sums.weeks.find(w => w.from === monday) || {};
      const [scores, , visits, note] = $('ranksTogether').querySelectorAll('dl, small');
      visits.hidden = note.hidden = sums.all.visitors === undefined; // a server from before
      const fill = (el, rows) => el.replaceChildren(...rows.map(([name, v]) => {
        const row = document.createElement('div');
        for (const [tag, text] of [['dt', name], ['dd', (v || 0).toLocaleString('en')]]) row.append(Object.assign(document.createElement(tag), { textContent: text }));
        return row;
      }));
      fill(scores, [['Players', n.players], ['Orders', n.orders], ['Parcels sorted', n.parcels], ['Pull requests', n.prs], ['Rounds donated', n.donated]]);
      fill(visits, [['Visitors', n.visitors], ['Stages finished', n.stages], ['Bug hunt rounds', n.rounds]]);
    }
    // The LED display in the studio: this week, or all time while the week is empty.
    function light(look) {
      if (!own) return;
      const { name } = me.read(), { week = [], all = [] } = lists.order || {};
      led((week.length ? week : all).slice(0, 3).map(r => ({ n: r.score, me: !!name && r.name === name })), look);
    }
    // The finished order that waits, or null. score: null when it began before there was a leaderboard.
    const waiting = () => g?.unwrapped && me.read().sent !== order() ? { score: PT.scoreOrder(game.levels, g.deals, g.log, g.hints) } : null;
    const list = () => lists[title] || { week: [], all: [], last: null };
    function render() {
      const x = me.read(), now = waiting(), extra = x.prs.length + x.gifts.length + x.runs.length;
      if (g) {
        $('score').hidden = !PT.BOARD || !g.unwrapped || g.home;
        $('score').textContent = now ? 'Submit score' : 'Leaderboard';
      }
      changed();
      if (!box.open) return;
      const { last, [all ? 'all' : 'week']: rows } = list(), about = LISTS[title], t = PT.TITLES.find(t => t.id === title);
      for (const el of $('ranksWhich').children) el.setAttribute('aria-pressed', el.dataset.title === title);
      for (const el of $('ranksSpan').children) el.setAttribute('aria-pressed', (el.dataset.all === '1') === all);
      const [what, who, how] = $('ranksHolder').lastElementChild.children;
      what.textContent = t.name;
      who.textContent = last ? last.name : 'Nobody yet';
      how.textContent = last ? `Last week: ${t.line(last)}` : 'The badge is still in its box';
      $('ranksRows').replaceChildren(...rows.map((r, i) => {
        const li = document.createElement('li'), cell = (tag, text) => { const el = document.createElement(tag); PT.art.write(el, text); li.append(el); };
        cell('b', `${i + 1}`);
        const name = document.createElement('span'); name.textContent = r.name; li.append(name);
        about.row(r).forEach(v => cell('span', `${v}`));
        li.classList.toggle('me', r.name === x.name);
        return li;
      }));
      about.columns.forEach((c, i) => {
        $('ranksHead').children[i + 1].textContent = c;
        box.style.setProperty(`--wide${i}`, `${Math.max(c.length, ...rows.map(r => `${about.row(r)[i]}`.length))}ch`); // a pinball score has no limit
      });
      $('ranksHead').hidden = !rows.length;
      $('ranksHolder').hidden = $('ranksSpan').hidden = !came;
      $('ranksNone').hidden = !came || rows.length > 0;
      $('ranksNone').textContent = about.none;
      together();
      $('ranksRule').textContent = about.rule + ' A new week starts on Monday.';

      const counts = now && PT.counts(now.score);
      $('ranksMine').hidden = !now && !extra;
      $('ranksForm').hidden = !counts && !extra;
      run(now?.score, counts);
      const lines = [];
      if (now) lines.push(!now.score ? 'This order began before there was a leaderboard. The next one can count.'
        : counts ? `Your order: ${several(now.score.parcels, 'parcel')}, ¤${now.score.profit} profit, ${several(now.score.days, 'day')} late.`
        : now.score.parcels ? why.profit : 'The creatures sorted this order, so it stays off the list. Parcels that you sort count.');
      if (x.prs.length) lines.push(`Ready to submit: ${several(x.prs.length, 'pull request')}.`);
      if (x.runs.length) lines.push(`Other games to submit: ${several(x.runs.length, 'run')}.`);
      if (x.gifts.length) lines.push(`Donated cones to submit: ¤${x.gifts.length * PT.HIRE}.`);
      PT.art.write($('ranksWorth'), lines.join(' '));
      $('ranksLogin').hidden = !login || !PT.openLogin || PT.signedIn();
      $('ranksSubmit').disabled = $('ranksLeave').disabled = $('ranksGone').disabled = busy;
      $('ranksCard').hidden = !mine();
      $('ranksLeave').hidden = !x.name || !$('ranksLeaving').hidden;
    }
    // The points of the order that waits, and what the customer says.
    const total = s => s.score + (g.surveyed ? PT.answer('order', g.deals).points : 0);
    function run(s, counts) {
      $('ranksRun').hidden = !s;
      if (!s) return;
      const [head, parts, , ask, small] = $('ranksRun').children, off = Math.round(100 * (s.moves / s.usual - 1)), days = s.days - PT.rules.COST.startDelay;
      const more = !s.usual ? {} : { days: days ? several(days, 'extra day') : 'no extra days', moves: `${s.moves}, ${off ? `${Math.abs(off)} % ${off > 0 ? 'more' : 'fewer'} than usual` : 'as usual'}` };
      head.firstElementChild.textContent = total(s);
      head.lastElementChild.textContent = 'points for this order';
      parts.replaceChildren(...Object.entries(PT.GAMES.order.parts).map(([id, [name, most]]) => {
        const li = document.createElement('li');
        for (const [tag, text] of [['span', name], ['small', more[id] || ''], ['b', `${s.parts[id]} of ${most}`]]) li.append(Object.assign(document.createElement(tag), { textContent: text }));
        return li;
      }));
      const a = g.surveyed && PT.answer('order', g.deals);
      $('ranksAnswer').hidden = !a;
      if (a) $('ranksAnswer').textContent = PT.answerLine('order', a);
      ask.hidden = small.hidden = g.surveyed || !counts;
    }
    // What your card says: the title when you have it, or else your own totals.
    function mine() {
      const { name } = me.read(), { last, week, all } = list(), t = PT.TITLES.find(t => t.id === title);
      if (!name) return null;
      if (last?.name === name) return { title: t.name, name, line: t.line(last) };
      const row = week.find(r => r.name === name) || all.find(r => r.name === name);
      return row && { title: PT.GAMES[title]?.card || { employee: 'Helping out at the depot', nerd: 'Hunting bugs', patron: 'Backing open source' }[title], name, line: t.line(row) };
    }
    // Phones share the picture, computers save it.
    async function share() {
      const file = new File([await PT.cardPng(PT.card(mine()))], 'parceltouch-card.png', { type: 'image/png' });
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      say('Saved the card as parceltouch-card.png.');
    }

    // Sends what waits. Only what the server answered about is taken off, so a lost connection loses nothing.
    async function sendOrder(name) {
      const sent = order(), points = total(waiting().score), x = await ask('/order', { key: me.read().key, name, deals: g.deals, log: g.log, hints: g.hints, survey: g.surveyed });
      if (x.error) return problem(x);
      me.write({ name, sent });
      light(true);
      return x.again ? 'This order was on the list already.' : `Your order is on the list with ${points} points. Thank you for sorting.`;
    }
    async function sendHunt(name) {
      trouble = '';
      const text = await sendRounds(name);
      render();
      return text;
    }
    async function sendRounds(name) {
      let text = '', bad = 0, done = 0;
      for (let turn = 0; turn < 15; turn++) {
        const { key, prs, gifts } = me.read(), some = prs.slice(0, AT_ONCE);
        if (!some.length && (turn || !gifts.length)) break;
        const x = await ask('/hunt', { key, name, prs: some, gifts });
        if (x.error) return trouble = problem(x);
        const now = me.read(), seeds = new Set(some.map(p => p.seed)), given = new Set(gifts.slice(0, x.gifts));
        me.write({ name, prs: now.prs.filter(p => !seeds.has(p.seed)), gifts: now.gifts.filter(n => !given.has(n)) });
        done += x.prs + x.gifts;
        bad += x.bad;
      }
      if (done) text = 'Your bug hunt is on the list. Open source thanks you.';
      if (bad) text += trouble = ` ${several(bad, 'pull request')} came from an older version of the hunt and could not be checked.`;
      if (me.read().gifts.length) text += ' Donated cones count once the orders that earned them are on the list. Finish an order and submit it.';
      return text.trim();
    }
    // Runs of games without a path of their own, one at a time.
    async function sendRuns(name) {
      let bad = 0, done = 0;
      trouble = '';
      for (const r of me.read().runs) {
        const x = await ask('/run', { key: me.read().key, name, ...r });
        if (x.error && x.error !== 'order') { trouble = problem(x); render(); return trouble; }
        if (x.error) bad++; else done++;
        const [, ...runs] = me.read().runs;
        me.write({ name, runs });
      }
      if (bad) trouble = 'The leaderboard could not play this game again. Reload the page before the next one.';
      render();
      return `${done ? `${several(done, 'run')} on the list.` : ''}${bad ? ` ${several(bad, 'run')} could not be checked.` : ''}`.trim();
    }
    async function sendAll(name) {
      const now = waiting(), said = [];
      failed = '';
      me.write({ key: me.read().key || crypto.randomUUID() }); // before it is sent, or a lost answer would lose the nickname
      if (now && PT.counts(now.score)) said.push(await sendOrder(name));
      const { prs, gifts } = me.read();
      if (prs.length || gifts.length) { const t = await sendHunt(name); if (!said.includes(t)) said.push(t); }
      if (me.read().runs.length) said.push(await sendRuns(name));
      say(said.join(' '));
      login = failed ? failed === 'taken' : !!me.read().name; // there is something to keep now, or it is kept already
      render();
    }

    // Opens by itself after an order. Whoever never sent anything makes no contact with the server until they press Submit.
    function offer() {
      if (!g.unwrapped || g.home || g.friend || box.open || document.querySelector('dialog[open]')) return;
      const now = waiting();
      if (!now || !PT.counts(now.score)) return;
      offered = true;
      open('order', !me.read().name);
    }
    async function open(which, quiet) {
      if (PT.TITLES.some(t => t.id === which)) title = which;
      login = false;
      $('ranksLeaving').hidden = true;
      $('ranksNick').value = me.read().name;
      box.showModal();
      box.scrollTop = 0;
      render();
      if (quiet) return say('');
      say('Fetching the list.');
      const x = await ask('/board');
      say(x.error ? problem(x) : '');
    }
    $('ranksForm').addEventListener('submit', e => {
      e.preventDefault();
      if (busy) return;
      const name = $('ranksNick').value.trim();
      if (!PT.isName(name)) return say(why.name);
      say('Sending.');
      sendAll(name);
    });
    box.addEventListener('click', async e => {
      if (e.target === box) return box.close(); // the backdrop
      const b = e.target.closest('button');
      if (!b) return;
      if (b.id === 'ranksClose') box.close();
      if (b.dataset.all) { all = b.dataset.all === '1'; render(); }
      if (b.dataset.title) { title = b.dataset.title; render(); }
      if (b.closest('#ranksLogin')) PT.openLogin(); // on top: closing it brings this window back
      if (b.id === 'ranksCard') share();
      if (b.id === 'ranksAsk' && !busy) { game.send('survey'); render(); $('ranksSubmit').focus({ preventScroll: true }); }
      if (b.id === 'ranksLeave') { $('ranksLeaving').hidden = false; $('ranksLeaving').firstElementChild.textContent = PT.signedIn?.() ? 'Remove your nickname, all your scores, the online copy of your game and the link with Discord?' : 'Remove your nickname and all your scores?'; render(); $('ranksStay').focus(); }
      if (b.id === 'ranksStay') { $('ranksLeaving').hidden = true; render(); $('ranksLeave').focus(); }
      if (b.id === 'ranksGone') {
        const x = await ask('/forget', { key: me.read().key });
        if (x.error) return say(problem(x));
        PT.signedOut?.();
        me.write({ key: '', name: '', prs: [], gifts: [], runs: [] }); // sent stays, so the same order does not come back under a new name
        $('ranksLeaving').hidden = true;
        $('ranksNick').value = '';
        login = false;
        say('Your nickname and scores are gone.');
        render();
      }
    });
    if (g) {
      $('score').addEventListener('click', () => open('order'));
      $('stands').addEventListener('click', e => { if (e.target.closest('.toRanks')) open('order'); });
      box.addEventListener('close', () => { offered = false; });
      let timer = 0;
      const visit = () => { if (own && !came && !busy && me.read().name && (g.home || g.unwrapped)) ask('/board'); };
      game.on(e => {
        if (!['level', 'home', 'arrived', 'unwrap'].includes(e.type)) return;
        render();
        clearTimeout(timer);
        if (e.type === 'level' && offered) box.close(); // the next order began on a Simple Touch
        if (own && e.type === 'unwrap') timer = setTimeout(offer, OFFER);
        visit();
      });
      light();
      visit();
    }
    render();
    if (!PT.trial && !PT.music) PT.go.ranks = () => open();
    return {
      open,
      // For the save file: without a key, two browsers would end up as two players.
      key() { me.write({ key: me.read().key || crypto.randomUUID() }); },
      // A finished round of the bug hunt. With a nickname it goes to the server right away, and otherwise it waits for one.
      add({ pr, gift }) {
        if (!PT.BOARD) return;
        const x = me.read();
        me.write({ prs: pr ? [...x.prs, pr] : x.prs, gifts: gift ? [...x.gifts, gift] : x.gifts });
        const go = () => { const { name, prs, gifts } = me.read(); if (busy) setTimeout(go, 500); else if (name && prs.length + gifts.length) sendHunt(name); };
        go();
      },
      // A finished run of a game with play() in js/best.js. survey: whether the player asked. It goes the same way.
      addRun(game, run, survey) {
        if (!PT.BOARD) return;
        me.write({ runs: [...me.read().runs, { game, run, survey }] });
        const go = () => { const { name } = me.read(); if (busy) setTimeout(go, 500); else if (name) sendRuns(name); };
        go();
      },
      // Where the finished rounds of the bug hunt are, for its page. waits: not on the list yet. trouble: why not.
      // row: your line in this week's list, as far as this page knows it, and place: its number.
      status(id) {
        const x = me.read(), week = lists[id]?.week || [], at = week.findIndex(r => r.name === x.name);
        return { name: x.name, busy, waits: (id === 'patron' ? x.gifts : PT.GAMES[id]?.play ? x.runs.filter(r => r.game === id) : x.prs).length, trouble: trouble.trim(), row: week[at], place: at + 1 };
      },
      unsent() { const now = PT.BOARD && waiting(); return !!now && PT.counts(now.score); }, // a finished order that is not on the list yet
      watch(fn) { changed = fn; },
    };
  };
})(globalThis);
