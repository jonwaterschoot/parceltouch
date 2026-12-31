/* The day and night shift on the page of the warehouse duel: showing the last visit, throwing, stacking, and passing the match on.
   The rules are in js/shifts.js. js/play-duel.js has the page itself, and gives what is needed from it.
   Nothing is kept: a match lives in this page and in the link that a player copies. */
(function (root) {
  const PT = root.PT = root.PT || {}, S = PT.SHIFTS, { W, CELL, COLS } = PT.DUEL;
  const NAMES = ['Green', 'Pink'], SHIFT = ['day', 'night'], PART = S.PIECES.length + S.COPIES;
  PT.createShifts = function (page) {
    let match = null, bot = false, part = '', d = null; // part: show (the last visit again), throw, stack or card
    let stack = null, pick = 0, base = null, throws = [], held = null;
    const n = () => match.visits.length, me = () => S.who(n());
    const name = who => who && bot ? 'The bot' : NAMES[who];
    const live = () => part === 'show' || part === 'throw' || part === 'stack';
    const $ = q => page.card.querySelector(q);

    function begin() { // the visit of whoever is up
      throws = [];
      if (!n()) return stacking();
      if (n() > 1) return show(n() - 1);
      mine();
    }
    const upTo = k => S.result({ seed: match.seed, visits: match.visits.slice(0, k) });
    // Visit k again, as whoever was hit sees it.
    function show(k) {
      part = 'show';
      const visit = match.visits[k];
      d = S.play(match, k, match.visits[k - 1].stack, { ...upTo(k), bot, script: visit.throws });
      page.look(d, `Last ${SHIFT[S.who(k)]} shift: this is what ${name(S.who(k)).replace('The', 'the')} did to your side.`);
      next();
    }
    // The next throw of the visit that is shown.
    function next() {
      const t = match.visits[d.state.round].throws[d.log.length], now = page.now();
      while (d.state.waited < t[0] - 50) d.send('pass'); // not all of a long wait
      setTimeout(() => { if (page.now() === now && part === 'show') page.aims(t[1], t[2]); }, 700);
    }
    function mine() {
      part = 'throw';
      base = upTo(n());
      d = S.play(match, n(), match.visits[n() - 1].stack, { ...base, bot });
      page.look(d, `${name(me())}, your ${SHIFT[me()]} shift. Five ducks, three copies.`);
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

    function finish() { // the visit is over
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
      part = 'card';
      const r = S.result(match), row = (what, a, b) => `<tr><th>${what}</th><td>${a}</td><td>${b}</td></tr>`;
      page.play('arrived');
      page.say('');
      slip(r.winner < 0 ? 'Nobody wins, nobody loses' : bot && !r.winner ? 'You win' : `${name(r.winner)} wins`,
        `<p>${r.winner >= 0 && r.points[0] === r.points[1] ? 'As many hits, but less delay.' : 'Three shifts each. The day after, somebody has to sort all this out.'}</p>
        <table><tr><td></td><th>${name(0)}</th><th>${name(1)}</th></tr>${row('Hits', ...r.points)}${row('Delay', ...r.delay.map(page.late))}</table>${bot ? '' : link()}`, [['new', 'Again'], ['leave', 'Other duels']]);
    }
    const link = () => '<div class="link"><input readonly aria-label="Link to this match"><button data-do="copy">Copy link</button></div>';
    const address = () => `${location.href.split('#')[0]}#shift=${S.pack(match)}`;
    function slip(title, body, buttons) {
      page.card.hidden = false;
      page.card.innerHTML = `<div class="slip"><h2>${title}</h2>${body}<div class="two">${buttons.map(([k, text]) => `<button data-do="${k}">${text}</button>`).join('')}</div></div>`;
      if ($('input')) $('input').value = address();
      $('.two button').focus({ preventScroll: true });
      page.tally();
    }
    page.card.addEventListener('click', async e => {
      const what = e.target.closest('[data-do]')?.dataset.do;
      if (what === 'copy') {
        try { await navigator.clipboard.writeText(address()); e.target.textContent = 'Copied'; } catch { $('input').select(); page.say('Copy the marked link with your keyboard or a long press.'); }
      }
      if (what === 'go') begin();
      if (what === 'new') start(bot);
      if (what === 'leave') page.leave();
    });

    function start(against) { bot = against; match = { seed: page.fresh(), visits: [] }; base = null; begin(); }
    function open() { // from a link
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
      if (part !== 'stack' || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return;
      const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (way) { e.preventDefault(); nudge(way * (flip() ? -1 : 1)); }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); choose(pick + (e.key === 'ArrowUp' ? 1 : -1)); }
      if (e.key.toLowerCase() === 's') mix();
    });
    // One step, or as many as it takes to get past the next piece.
    function nudge(way) { const was = JSON.stringify(stack); for (let k = 1; k <= S.ZONE && JSON.stringify(stack) === was; k++) shift(pick, place(pick) + way * k); }

    return {
      start, open,
      stop() { part = ''; held = null; page.hall.mark(null); },
      button: () => !live() ? '' : part === 'show' ? 'Skip' : part === 'stack' ? 'Done' : '',
      // The big button. Returns true when it was not for throwing.
      press() {
        if (part === 'show') { shown(); return true; }
        if (part === 'stack') { finish(); return true; }
        return part === 'card';
      },
      // The hand is where the throw that is shown again went.
      fire(a, f) { const t = match.visits[d.state.round].throws[d.log.length]; while (d.state.waited < t[0]) d.send('pass'); d.send('throw', a, f); },
      react(e) {
        if (e.type === 'turn') { page.tally(); if (part === 'show') { page.hall.show(d); next(); } else { page.look(d, `${d.state.left} ${d.state.left > 1 ? 'ducks' : 'duck'} left.`); } }
        if (e.type === 'done') {
          if (part === 'show') return shown();
          throws = d.log;
          const now = page.now();
          page.tally();
          if (n() === S.VISITS - 1) return finish();
          page.say(d.state.down.filter(Boolean).length === S.COPIES ? 'All three are down.' : 'That was your last duck.');
          setTimeout(() => { if (page.now() === now && part === 'throw') stacking(); }, page.still ? 300 : 1200);
        }
      },
      pad(k) {
        if (part === 'stack' && k === 10) { mix(); return true; }
        if (part === 'card' && k === 11) { $('.two button')?.click(); return true; }
        return part === 'card' || (part === 'stack' && k !== 8 && k !== 9);
      },
      pot(i, v) {
        if (part !== 'stack') return false;
        if (i === 6) { const k = Math.min(PART - 1, Math.floor(v * PART)); if (k !== pick) choose(k); } else shift(pick, Math.round(v * (S.ZONE - (S.PIECES[pick]?.w || 1))));
        return true;
      },
    };
    function shown() { if (n() === S.VISITS) end(); else mine(); }
  };
})(globalThis);
