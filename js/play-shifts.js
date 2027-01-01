/* The day and night shift on the page of the warehouse duel: showing the last visit, throwing, stacking, and passing the match on.
   The rules are in js/shifts.js. js/play-duel.js has the page itself, and gives what is needed from it.
   A match lives in this page and in the link that a player copies, or on the server when both signed in: js/online.js. */
(function (root) {
  const PT = root.PT = root.PT || {}, S = PT.SHIFTS, { W, CELL, COLS } = PT.DUEL;
  const NAMES = ['Green', 'Pink'], SHIFT = ['day', 'night'], PART = S.PIECES.length + S.COPIES;
  PT.createShifts = function (page) {
    let match = null, bot = false, part = '', d = null; // part: show (the last visit again), throw, stack or card
    let stack = null, pick = 0, base = null, throws = [], held = null;
    let net = null, wait = false; // the match on the server, and if it is being asked
    let at = 0, running = false; // the place on the tape
    const n = () => match.visits.length, me = () => S.who(n());
    const name = who => net ? net.names[who] || NAMES[who] : who && bot ? 'The bot' : NAMES[who];
    const safe = text => text.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
    const live = () => part === 'show' || part === 'throw' || part === 'stack';
    const $ = q => page.card.querySelector(q);

    function begin() { // the visit of whoever is up
      throws = [];
      if (!n()) return stacking();
      if (n() > 1) return show(n() - 1);
      mine();
    }
    const upTo = k => S.result({ seed: match.seed, visits: match.visits.slice(0, k) });
    // Visit k again on tape, as whoever was hit finds it. It waits for the play button.
    function show(k) {
      part = 'show';
      const shift = SHIFT[S.who(k)];
      d = S.tape(match, k, { ...upTo(k), bot });
      d.state.phase = 'tape';
      page.look(d, `${name(S.who(k))} left a tape of the ${shift} shift. Play it, or go straight to your turn.`);
      const last = d.frames.length - 1;
      id('osdWho').textContent = `${name(S.who(k))}, ${shift} shift ${k + 1 >> 1}`;
      id('scrub').max = last;
      id('marks').innerHTML = d.ducks.map(u => `<i class="${u.hit ? 'in' : ''}" style="left:${u.at / last * 100}%"></i>`).join('');
      deck(true);
      run(false);
      wind(0);
      id('play').focus({ preventScroll: true });
    }
    const id = x => document.getElementById(x), clock = f => `${Math.floor(f / 3600)}:${String(Math.floor(f / 60) % 60).padStart(2, '0')}`;
    const deck = on => { id('osd').hidden = id('deck').hidden = !on; };
    // To one picture. heard: it got there by playing.
    function wind(to, heard) {
      const last = d.frames.length - 1, was = at;
      at = Math.max(0, Math.min(last, to));
      const now = Math.floor(at), f = d.frames[now], g = d.state;
      if (g.points !== f.points || !heard) { g.points = f.points; page.tally(); }
      page.timers(f.delay, !heard);
      if (heard) for (const e of d.events) if (e.at > was && e.at <= now) page.heard(e);
      page.hall.film(d, now, running);
      id('scrub').value = now;
      id('scrub').setAttribute('aria-valuetext', `Duck ${Math.max(1, f.n)}, ${clock(now)} of ${clock(last)}`);
      id('marks').style.setProperty('--at', `${now / last * 100}%`);
      id('osdDuck').textContent = `Duck ${Math.max(1, f.n)} of ${d.ducks.length}`;
      id('osdTime').textContent = `${clock(now)} / ${clock(last)}`;
      if (at >= last && running) { run(false); page.say('End of the tape.'); }
    }
    const ended = () => at >= d.frames.length - 1;
    function run(on) {
      if (on && ended()) at = 0;
      running = on;
      id('osdMode').textContent = on ? 'Replay' : 'Replay, paused';
      id('play').textContent = on ? 'Pause' : ended() ? 'Again' : 'Play';
      document.body.classList.toggle('paused', !on);
      page.hall.film(d, Math.floor(at), on);
      if (on) page.say('');
      page.tally();
    }
    const pull = to => { run(false); wind(to); id('play').textContent = ended() ? 'Again' : 'Play'; };
    for (const x of ['play', 'bigPlay']) id(x).addEventListener('click', () => { if (part === 'show') run(!running); });
    id('scrub').addEventListener('input', e => { if (part === 'show') pull(+e.target.value); });
    function mine() {
      deck(false);
      part = 'throw';
      base = upTo(n());
      d = S.play(match, n(), match.visits[n() - 1].stack, { ...base, bot });
      for (const t of net?.throws || []) S.again(d, t); // thrown before a reload
      if (d.state.phase === 'done') return stacking();
      page.look(d, d.log.length ? `${d.state.left} of your ducks left.` : `${name(me())}, your ${SHIFT[me()]} shift. Five ducks, three copies.`);
    }
    function stacking() {
      part = 'stack';
      stack = S.shuffle(PT.random(page.fresh()));
      pick = S.PIECES.length;
      preview(n() ? 'Now stack your side. Drag racks and copies.' : 'Stack your side. Drag racks, pallets and your three copies.');
    }
    const box = i => S.frame(d, stack, n() + 1, i);
    function preview(text) {
      const total = base && n() ? { points: d.state.points, delay: d.state.delay } : {};
      d = S.play(match, n() + 1, stack, { ...total, bot, look: true });
      page.look(d, text ?? document.getElementById('status').textContent);
      page.hall.mark(box(pick));
    }
    function shift(i, to) { const was = JSON.stringify(stack); stack = S.move(stack, i, to); if (JSON.stringify(stack) !== was) { page.play('move', { parcel: i % 4 }); preview(); } }
    const place = i => i < S.PIECES.length ? stack.x[i] : stack.at[i - S.PIECES.length];
    function choose(i) { pick = (i + PART) % PART; page.hall.mark(box(pick)); }
    function mix() { stack = S.shuffle(PT.random(page.fresh())); page.play('push'); preview(); }

    // Asks the server. Returns its answer, or null after showing what is wrong.
    async function tell(what, more) {
      const now = page.now(), game = net;
      wait = true; page.tally();
      const x = await online.ask(what, { id: game.id, n: n(), ...more });
      wait = false;
      if (page.now() !== now || net !== game) return null;
      page.tally();
      if (!x.error) return x;
      if (x.error === 'newer' || x.error === 'gone' || x.error === 'out') { leaveNet(); online.show(online.problem(x)); } else page.say(`${online.problem(x)}`);
      return null;
    }
    // One duck. The server knows about it before anybody sees where it goes.
    async function toss(a, f) {
      if (wait || d.state.phase !== 'aim') return;
      d.state.hold = true;
      const p = d, x = await tell('throw', { i: d.log.length, t: [d.state.waited, a, f] });
      p.state.hold = false;
      if (x) { net.tagged = x.tagged; p.send('throw', a, f); }
    }
    function leaveNet() { net = null; part = ''; running = false; deck(false); page.hall.mark(null); }
    // A match from the server.
    function join(game) {
      net = game; bot = false; base = null;
      match = { seed: game.seed, visits: game.visits };
      if (game.over && S.who(n() - 1) === game.side) return end();
      begin();
    }

    async function finish() { // the visit is over
      if (net && n() < S.VISITS - 1) {
        const x = !wait && await tell('stack', { stack });
        if (!x) return;
        const them = net.names[1 - net.side], anyone = net.open, open = !them && online.address(net.id), shift = SHIFT[net.side];
        page.play('packed');
        leaveNet(); part = 'card'; page.say('');
        PT.turns.ask(); // this one no longer waits for you
        return slip(`Your ${shift} shift is over`, open ? `<p>${anyone ? 'Your duel is in the playground now, and anyone may join. You can also send this link.' : 'Send this link to somebody.'} Whoever opens it first plays against you.</p>${link()}` : `<p>${x.tagged ? `${safe(them)} got a tag in the Discord channel.` : `${safe(them)} finds the match in their list. They get no tag, so tell them it is their turn.`}</p>`, [['online', 'My matches']], open);
      }
      const last = n() === S.VISITS - 1;
      match.visits.push({ throws, stack: last ? undefined : stack });
      page.play('packed');
      if (!last && bot) match.visits.push(S.visit(match, PT.random(page.fresh())));
      if (last) return end();
      const who = me(), done = 1 - who;
      part = 'card';
      page.say('');
      if (bot) return slip('Your day shift is over', `<p>You go home, and your three copies keep watch. At night the bot comes in with five ducks.</p>`, [['go', 'The next morning']]);
      slip(`${NAMES[done]}'s ${SHIFT[done]} shift is over`, `<p>Send ${NAMES[who]} this link, or hand over the screen.</p>${link()}`, [['go', `I am ${NAMES[who]}`]]);
    }
    function end() {
      if (net) PT.turns.ask();
      deck(false);
      part = 'card';
      const r = S.result(match), row = (what, a, b) => `<tr><th>${what}</th><td>${a}</td><td>${b}</td></tr>`;
      page.play('arrived');
      page.say('');
      slip(r.winner < 0 ? 'Nobody wins, nobody loses' : bot && !r.winner ? 'You win' : net && r.winner === net.side ? 'You win' : `${safe(name(r.winner))} wins`,
        `<p>${r.winner >= 0 && r.points[0] === r.points[1] ? 'As many hits, but less delay.' : 'Three shifts each. The day after, somebody has to sort all this out.'}</p>
        <table><tr><td></td><th>${safe(name(0))}</th><th>${safe(name(1))}</th></tr>${row('Hits', ...r.points)}${row('Delay', ...r.delay.map(page.late))}</table>${bot || net ? '' : link()}`, net ? [['online', 'My matches']] : [['new', 'Again'], ['leave', 'Other duels']]);
    }
    const link = () => '<div class="link"><input readonly aria-label="Link to this match"><button data-do="copy">Copy link</button></div>';
    let copied = null;
    const address = () => `${location.href.split('#')[0]}#shift=${S.pack(match)}`;
    function slip(title, body, buttons, url = '') {
      page.card.hidden = false;
      page.card.innerHTML = `<div class="slip"><h2>${title}</h2>${body}<div class="two">${buttons.map(([k, text]) => `<button data-do="${k}">${text}</button>`).join('')}</div></div>`;
      copied = url || address;
      if ($('input')) $('input').value = url || address();
      $('.two button').focus({ preventScroll: true });
      page.tally();
    }
    page.card.addEventListener('click', async e => {
      const what = e.target.closest('[data-do]')?.dataset.do;
      if (what === 'copy') {
        try { await navigator.clipboard.writeText(typeof copied === 'string' ? copied : address()); e.target.textContent = 'Copied'; } catch { $('input').select(); page.say('Copy the marked link with your keyboard or a long press.'); }
      }
      if (what === 'go') begin();
      if (what === 'new') start(bot);
      if (what === 'leave') page.leave();
      if (what === 'online') { leaveNet(); online.show(); }
    });

    function start(against) { net = null; bot = against; match = { seed: page.fresh(), visits: [] }; base = null; begin(); }
    const online = PT.createOnline({
      card: page.card, play: game => { if (game) join(game); else online.show(); }, back: () => page.leave(), practise: () => start(true),
      drawn: () => { part = 'card'; page.card.querySelector('button')?.focus({ preventScroll: true }); page.tally(); },
    });
    function open() { // from a link
      if (online.open()) { part = 'card'; return true; }
      const text = location.hash.match(/^#shift=([\w-]+)$/)?.[1];
      if (!text) return false;
      const found = S.unpack(text);
      history.replaceState(null, '', location.pathname + location.search); // or New duel would open it again
      if (!found) { page.say('That link is not complete. Ask for it again.'); return false; }
      match = found; bot = false;
      part = 'card';
      if (n() === S.VISITS) slip('The last shift is over', '<p>See what happened to your warehouse.</p>', [['go', 'Show me']]);
      else slip(`${NAMES[1 - me()]} was here`, `<p>You are ${NAMES[me()]}, on the ${SHIFT[me()]} shift. ${n() > 1 ? 'First see what they did to your side, then it' : 'It'} is your turn: five ducks.</p>`, [['go', `Start the ${SHIFT[me()]} shift`]]);
      return true;
    }

    // Dragging while stacking. A copy is easier to grab than what it stands on.
    const spot = e => { const b = page.canvas.getBoundingClientRect(), k = W / page.canvas.clientWidth; return [(e.clientX - b.left - page.canvas.clientLeft) * k, (e.clientY - b.top - page.canvas.clientTop) * k]; };
    const flip = () => S.who(n() + 1) === 0; // who throws next is at the left, so this side is at the right wall
    const column = (x, w) => flip() ? COLS - w - x / CELL : x / CELL;
    page.field.addEventListener('pointerdown', e => {
      if (part !== 'stack' || held || e.button || e.target.closest('#card')) return;
      const [x, y] = spot(e), boxes = Array.from({ length: PART }, (_, i) => box(i));
      let i = -1, near = 14;
      for (let k = S.PIECES.length; k < PART; k++) { const [a, b, w, h] = boxes[k], far = Math.hypot(x - a - w / 2, Math.max(0, Math.abs(y - b - h / 2) - h / 2)); if (far < near) { near = far; i = k; } }
      if (i < 0) i = boxes.findIndex(([a, , w], k) => k < S.PIECES.length && x >= a && x < a + w);
      if (i < 0) return;
      choose(i);
      held = { id: e.pointerId, off: x - boxes[i][0], from: stack, last: place(i) };
      page.field.setPointerCapture(e.pointerId);
    });
    page.field.addEventListener('pointermove', e => {
      if (held?.id !== e.pointerId || part !== 'stack') return;
      const to = Math.round(column(spot(e)[0] - held.off, pick < S.PIECES.length ? S.PIECES[pick].w : 1));
      if (to === held.last) return;
      held.last = to;
      stack = held.from; // from where it began, so that the others go back when it moves on
      shift(pick, to);
      preview();
    });
    for (const x of ['pointerup', 'pointercancel']) page.field.addEventListener(x, e => { if (held?.id === e.pointerId) held = null; });
    addEventListener('keydown', e => {
      if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return;
      const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (part === 'show' && way) { e.preventDefault(); pull(at + way * (e.shiftKey ? 60 : 10)); }
      if (part !== 'stack') return;
      if (way) { e.preventDefault(); nudge(way * (flip() ? -1 : 1)); }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); choose(pick + (e.key === 'ArrowUp' ? 1 : -1)); }
      if (e.key.toLowerCase() === 's') mix();
    });
    // One step, or as many as it takes to get past the next piece.
    function nudge(way) { const was = JSON.stringify(stack); for (let k = 1; k <= S.ZONE && JSON.stringify(stack) === was; k++) shift(pick, place(pick) + way * k); }

    return {
      start, open, name,
      online: () => { net = null; online.show(); },
      toss: (a, f) => { if (!net) return false; toss(a, f); return true; },
      waits: () => wait,
      stop() { net = null; part = ''; held = null; running = false; deck(false); page.hall.mark(null); },
      button: () => !live() ? '' : part === 'show' ? n() === S.VISITS ? 'Result' : 'My turn' : part === 'stack' ? 'Done' : '',
      // The big button. Returns true when it was not for throwing.
      press() {
        if (part === 'show') { shown(); return true; }
        if (part === 'stack') { if (!wait) finish(); return true; }
        return part === 'card';
      },
      frame(dt) { if (part === 'show' && running) wind(at + dt * 0.06, true); }, // 60 pictures a second
      space() { if (part !== 'show') return false; run(!running); return true; },
      react(e) {
        if (e.type === 'turn') page.look(d, `${d.state.left} ${d.state.left > 1 ? 'ducks' : 'duck'} left.`);
        if (e.type === 'done') {
          throws = d.log;
          const now = page.now();
          page.tally();
          if (n() === S.VISITS - 1) return finish();
          page.say(d.state.down.filter(Boolean).length === S.COPIES ? 'All three are down.' : 'That was your last duck.');
          setTimeout(() => { if (page.now() === now && part === 'throw') stacking(); }, page.still ? 300 : 1200);
        }
      },
      pad(k) {
        if (part === 'show') { if (k === 8 || k === 9) run(!running); if (k === 11) shown(); return true; }
        if (part === 'stack' && k === 10) { mix(); return true; }
        if (part === 'card' && k === 11) { $('.two button')?.click(); return true; }
        return part === 'card' || (part === 'stack' && k !== 8 && k !== 9);
      },
      pot(i, v) {
        if (part === 'show') { pull(Math.round(v * (d.frames.length - 1))); return true; }
        if (part !== 'stack') return false;
        if (i === 6) { const k = Math.min(PART - 1, Math.floor(v * PART)); if (k !== pick) choose(k); } else shift(pick, Math.round(v * (S.ZONE - (S.PIECES[pick]?.w || 1))));
        return true;
      },
    };
    function shown() { if (n() === S.VISITS) end(); else mine(); }
  };
})(globalThis);
