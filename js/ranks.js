/* The leaderboard window: this week, all time, who holds the title, and sending in a finished order.
   The lists come from server/worker.mjs. PT.BOARD is its address. While that is empty, the game has no leaderboard. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const $ = id => document.getElementById(id);
  PT.BOARD = 'https://parceltouch.jonwtr.workers.dev';
  if (location.hostname === 'localhost') PT.BOARD = 'http://localhost:8787'; // npm run board

  // saved: what save() gave last time. keep: stores it.
  PT.createRanks = function (game, saved, keep) {
    const g = game.state, box = $('ranks');
    // key proves that the nickname is yours. sent: the layouts of the last order that is on the list.
    const text = k => typeof saved?.[k] === 'string' ? saved[k] : '', me = { key: text('key'), name: PT.isName(text('name')) ? saved.name : '', sent: text('sent') };
    const key = () => { me.key ||= crypto.randomUUID(); return me.key; };
    let lists = null, all = false, busy = false;
    const order = () => g.deals.join(), days = n => `${n} ${n === 1 ? 'day' : 'days'} late`;
    const why = {
      name: 'Use another nickname: 2 to 16 letters or digits. Spaces, dots and dashes may go in between.',
      taken: 'Somebody else has that nickname. Choose another one.',
      profit: 'This order made no profit, so it stays off the list. The next one can count.',
      order: 'The leaderboard could not play this order again. Reload the page and submit it once more.',
      busy: 'Too many orders at once. Wait a while, then submit again.',
    };
    const say = text => { PT.art.write($('ranksSay'), text); };

    async function ask(path, body) {
      busy = true; render();
      try {
        const res = await fetch(PT.BOARD + path, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), signal: AbortSignal.timeout(10000) });
        const x = await res.json();
        if (x.employee) lists = x.employee;
        return x;
      } catch { return { error: 'away' }; } finally { busy = false; render(); }
    }
    const problem = x => why[x.error] || 'The leaderboard does not answer. Check your connection and try again.';

    function render() {
      const score = g.arrived ? PT.scoreOrder(game.levels, g.deals, g.log) : null, sent = me.sent === order();
      $('score').hidden = !PT.BOARD || !g.unwrapped || g.home;
      $('score').textContent = sent ? 'Leaderboard' : 'Submit score';
      if (!box.open) return;
      const last = lists?.last;
      $('holder').textContent = last ? last.name : 'Nobody yet';
      $('holderSays').textContent = last ? `Sorted ${last.parcels} parcels last week` : 'The badge is still in its box';
      for (const el of $('span').children) el.setAttribute('aria-pressed', (el.dataset.all === '1') === all);
      const rows = lists ? lists[all ? 'all' : 'week'] : [];
      $('rows').replaceChildren(...rows.map((r, i) => {
        const li = document.createElement('li'), cell = (tag, text) => { const el = document.createElement(tag); PT.art.write(el, text); li.append(el); };
        cell('b', `${i + 1}`);
        const name = document.createElement('span'); name.textContent = r.name; li.append(name);
        cell('span', `${r.parcels}`); cell('span', `¤${r.profit}`);
        li.classList.toggle('me', r.name === me.name);
        return li;
      }));
      $('rowsHead').hidden = !rows.length;
      $('none').hidden = !lists || rows.length > 0;
      $('mine').hidden = !g.unwrapped || sent;
      if (!$('mine').hidden) {
        const ok = PT.counts(score);
        PT.art.write($('worth'), !score ? 'This order began before there was a leaderboard. The next one can count.'
          : ok ? `Your order: ${score.parcels} parcels, ¤${score.profit} profit, ${days(score.days)}.`
          : score.parcels ? why.profit : 'The creatures sorted this one, so it stays off the list. Parcels that you sort count.');
        $('sign').hidden = !ok;
      }
      $('submit').disabled = $('leave').disabled = $('gone').disabled = busy;
      $('card').hidden = !me.name || !mine();
      $('leave').hidden = !me.name || !$('leaving').hidden;
    }
    // What your card says: the title when you have it, or else your parcels of all time.
    function mine() {
      if (!lists) return null;
      if (lists.last?.name === me.name) return { title: 'Employee of the week', name: me.name, line: `${lists.last.parcels} parcels sorted` };
      const row = lists.week.find(r => r.name === me.name) || lists.all.find(r => r.name === me.name);
      return row && { title: 'Helping out at the depot', name: me.name, line: `${row.parcels} parcels sorted` };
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
    async function open() {
      $('leaving').hidden = true;
      $('nick').value = me.name;
      box.showModal();
      box.scrollTop = 0;
      say('Fetching the list.');
      const x = await ask('/board');
      say(x.error ? problem(x) : '');
    }
    $('sign').addEventListener('submit', async e => {
      e.preventDefault();
      if (busy) return;
      const name = $('nick').value.trim(), sent = order();
      if (!PT.isName(name)) return say(why.name);
      key(); keep(); // before it is sent, or a lost answer would lose the nickname
      say('Sending.');
      const x = await ask('/order', { key: me.key, name, deals: g.deals, log: g.log });
      if (x.error) return say(problem(x));
      Object.assign(me, { name, sent });
      keep();
      say(x.again ? 'This order was on the list already.' : 'On the list. Thank you for sorting.');
      render();
    });
    box.addEventListener('click', async e => {
      if (e.target === box) return box.close(); // the backdrop
      const b = e.target.closest('button');
      if (!b) return;
      if (b.id === 'ranksClose') box.close();
      if (b.dataset.all) { all = b.dataset.all === '1'; render(); }
      if (b.id === 'card') share();
      if (b.id === 'leave') { $('leaving').hidden = false; render(); $('stay').focus(); }
      if (b.id === 'stay') { $('leaving').hidden = true; render(); $('leave').focus(); }
      if (b.id === 'gone') {
        const x = await ask('/forget', { key: me.key });
        if (x.error) return say(problem(x));
        Object.assign(me, { key: '', name: '' }); // sent stays, so the same order does not come back under a new name
        $('leaving').hidden = true;
        $('nick').value = '';
        keep();
        say('Your nickname and scores are gone.');
        render();
      }
    });
    $('score').addEventListener('click', open);
    $('openRanks').hidden = !PT.BOARD;
    document.querySelectorAll('.withRanks').forEach(el => { el.hidden = !PT.BOARD; });
    $('badge').innerHTML = PT.art.courier;
    game.on(e => { if (['level', 'home', 'arrived', 'unwrap'].includes(e.type)) render(); });
    render();
    return { open, key, save: () => me };
  };
})(globalThis);
