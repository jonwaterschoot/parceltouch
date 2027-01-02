/* Draws the game state and reacts to events. Never changes the game. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const $ = id => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  PT.createView = function (game) {
    const R = PT.rules, A = PT.art, S = PT.studio, g = game.state, C = R.COST;
    const drawn = [];
    let tick = 0, tearing = 0, hintOn = [], scrambling = 0, spot = null;
    const level = () => g.stage, stock = () => R.stockOf(g.state);
    const letter = p => PT.KINDS[R.kindOf(p)], kindName = p => A.kinds[letter(p)], labelName = p => A.labels[R.labelOf(p)].name;
    const full = p => `${labelName(p)} ${kindName(p)}`;
    const plural = (n, w) => `${n} ${n === 1 ? w : w + 's'}`;
    const cones = n => `¤${Number.isInteger(n) ? n : n.toFixed(2)}`;
    const slotEl = i => i === stock() ? $('stock') : $('slot' + i);
    const slotName = i => { const x = g.state.slots[i]; return x.line ? `dock ${i + 1}` : x.type === 'van' ? 'the ' + A.vehicles[PT.KINDS[x.only]].name : x.type === 'route' ? 'the route' : x.type === 'stock' ? 'the stock' : `rack ${i + 1}`; };
    const wants = l => `${A.vehicles[letter(l.parcel)].name} for ${plural(l.cap, full(l.parcel))}`;
    const unit = () => level().route ? 'stop' : level().vans ? 'load' : 'rack';
    const total = () => PT.loads(level());
    const sprites = {}; // drawing a sprite costs more than reusing its text, which counts on a phone
    const item = p => sprites[(g.level < 2) + '-' + p] ??= (g.level < 2 ? A.parcel : A.crate)(letter(p), R.labelOf(p));

    $('courier').innerHTML = A.courier;
    document.querySelectorAll('.sign').forEach(el => A.write(el, '¤'));
    $('crew').innerHTML = [...A.crew, A.courier].map(x => `<i hidden>${x}</i>`).join('');
    $('levels').innerHTML = game.levels.map((l, i) => `<button id="lv${i}" data-cmd="level" data-slot="${i}" style="left:${i * 100 / game.levels.length}%"><b>${i + 1}</b></button>`
      + (game.free || i === game.levels.length - 1 ? '' : `<span id="dk${i}" role="img" style="left:${(i + 0.5) * 100 / game.levels.length}%">${A.duck}</span>`)).join('');
    Object.entries(A.colours).forEach(([k, v]) => document.documentElement.style.setProperty('--' + k, v));

    function build() {
      const button = (i, cls, inner) => `<button class="slot ${cls}" id="slot${i}" data-slot="${i}">${inner}<b class="no">${i + 1}</b></button>`;
      const racks = [], goals = [];
      g.state.slots.forEach((x, i) => {
        if (x.type === 'rack') racks.push(button(i, `rack s${i % 3}`, '<i class="pad"></i><span class="stack"></span>'));
        if (x.line) goals.push(button(i, 'van dock', '<span class="car"></span><span class="cargo"></span><span class="line"></span>'));
        else if (x.type === 'van') goals.push(button(i, 'van', `<span class="car">${A.vehicle(PT.KINDS[x.only])}</span><span class="cargo"></span>`));
        if (x.type === 'route') goals.push(button(i, 'route', '<span class="houses"></span>'));
      });
      $('racks').innerHTML = racks.join('');
      $('goals').innerHTML = goals.join('');
      $('goals').hidden = !goals.length;
      $('racks').style.setProperty('--high', level().height);
      $('racks').style.setProperty('--item', g.level < 2 ? 1.2 : 0.8);
      drawn.length = 0;
      hintOn = [];
      fit();
    }
    // Parcel width: tries every number of columns and keeps the one with the largest parcels, and of equals the one with the fewest rows.
    // The largest size grows with the floor, so that a big screen gets big racks in one row.
    function fit() {
      const box = $('racks'), n = box.children.length, w = box.clientWidth - 16, h = box.clientHeight - 8;
      if (!n || w < 50) return;
      // The vehicles and houses grow too. By the floor, because the room for the racks depends on them.
      $('goals').style.setProperty('--big', Math.min(1.8, Math.max(1, $('floor').clientHeight / 780)));
      const tall = level().height * (g.level < 2 ? 1.2 : 0.8) + 0.5;
      const most = Math.max(104, h * 0.15);
      let best = [0, n];
      for (let c = 1; c <= n; c++) {
        const rows = Math.ceil(n / c), pw = Math.min((w - 5 * (c - 1)) / c / 1.24, ((h - 6 * (rows - 1)) / rows - 34) / tall, most);
        if (pw > best[0] || pw === best[0] && rows < Math.ceil(n / best[1])) best = [pw, c];
      }
      box.style.setProperty('--pw', Math.max(best[0], 24) + 'px');
      box.style.setProperty('--cols', best[1]);
    }
    new ResizeObserver(fit).observe($('racks'));

    // The ducks between two stages.
    const bugs = () => g.ducks.state.need.reduce((a, b) => a + b) - g.ducks.state.caught, caught = () => g.ducks.state.phase === 'ready';
    // Returns how many parcels each slot gained, for the animations.
    function render() {
      const s = g.state, l = level(), gained = [];
      s.slots.forEach((x, i) => {
        const el = slotEl(i), key = x.items.join() + '.' + x.boxes.map(b => `${b.kind}${b.label}${b.clean}`) + '.' + s.at + '.' + (x.line?.length ?? '') + (x.type === 'stock' ? '' : g.level);
        gained[i] = 0;
        if (drawn[i]?.key !== key) {
          gained[i] = Math.max(0, x.items.length - (drawn[i]?.n ?? 99));
          drawn[i] = { key, n: x.items.length };
          if (x.type === 'rack') {
            el.querySelector('.stack').innerHTML = (x.boxes.length ? x.boxes.map(b => `<span class="pack">${A.pack(PT.KINDS[b.kind], b.label, b.clean, g.level > 1)}</span>`)
              : x.items.map(p => `<span class="parcel">${item(p)}</span>`)).reverse().join('');
          } else if (x.line) {
            const [now, ...rest] = x.line, car = l => A.vehicle(letter(l.parcel));
            el.querySelector('.car').innerHTML = now ? car(now) : '';
            el.querySelector('.cargo').innerHTML = now ? Array.from({ length: x.cap }, (_, k) => `<i class="${k < x.items.length ? 'on' : 'want'}">${A.load(letter(now.parcel), R.labelOf(now.parcel))}</i>`).join('') : '';
            el.querySelector('.line').innerHTML = rest.map(l => `<span>${car(l)}${A.tag(R.labelOf(l.parcel))}</span>`).join('');
          } else if (x.type === 'van') {
            el.querySelector('.cargo').innerHTML = Array.from({ length: x.cap }, (_, k) => x.items[k] === undefined ? '<i></i>' : `<i class="on">${A.tag(R.labelOf(x.items[k]))}</i>`).join('');
          } else if (x.type === 'route') {
            const rest = s.route.slice(s.at, s.at + 5), more = s.route.length - s.at - rest.length;
            el.querySelector('.houses').innerHTML = rest.map((p, k) => `<span>${A.house(letter(p), R.labelOf(p), k === 0)}<small>${s.at + k === s.route.length - 1 ? 'You' : s.at + k + 1}</small></span>`).join('') + (more > 0 ? `<em>+${more}</em>` : '');
          } else el.querySelector('.pile').innerHTML = x.items.length ? `<span class="parcel">${item(x.items.at(-1))}</span>${x.items.length > 1 ? x.items.length : ''}` : '';
        }
        el.classList.toggle('done', x.boxes.length > 0);
        el.classList.toggle('held', g.held === i);
        el.classList.toggle('hint', hintOn.includes(i));
        el.setAttribute('aria-pressed', g.held === i);
        const list = (x.boxes.length ? x.boxes.map(b => `packed box of ${A.labels[b.label].name} ${A.kinds[PT.KINDS[b.kind]]}s`) : x.items.map(full)).reverse().join(', ');
        if (x.type === 'rack') el.setAttribute('aria-label', `Rack ${i + 1}, ${list ? 'top to bottom: ' + list : 'empty'}`);
        if (x.line) el.setAttribute('aria-label', `Dock ${i + 1}, ` + (x.line.length ? `${wants(x.line[0])}, ${x.items.length} of ${x.cap} loaded${x.line.length > 1 ? '. Then ' + x.line.slice(1).map(wants).join(', ') : ''}` : 'empty'));
        else if (x.type === 'van') el.setAttribute('aria-label', `${A.vehicles[PT.KINDS[x.only]].name}, takes ${plural(x.cap, A.kinds[PT.KINDS[x.only]])}, ${list ? 'loaded: ' + list : 'empty'}`);
        if (x.type === 'route') el.setAttribute('aria-label', s.at < s.route.length ? `Next stop: ${full(s.route[s.at])}` : 'All delivered');
        if (x.type === 'stock') { el.setAttribute('aria-label', `Stock, ${list || 'empty'}`); el.disabled = !x.items.length; }
      });
      const left = total() - s.done.length;
      $('order').textContent = g.home ? g.mine >= 0 ? capital(nameOf(g.mine)) : 'No instruments yet' : g.unwrapped ? capital(nameOf(g.mine)) : g.arrived ? 'Your order is here' : g.bankrupt ? 'Bankrupt' : g.ducks ? caught() ? 'No bugs left in the boxes' : `Bugs in the boxes: ${bugs()} to go` : g.won ? game.free ? 'All sorted' : l.won : `${l.name}: ${plural(left, unit())} to go`;
      const way = PT.progress(game);
      $('courier').style.left = $('way').style.width = way.at * 100 + '%';
      for (const [id, text] of [['delay', `${plural(s.delay, 'day')} late`], ['money', (s.money < 0 ? '-' : '') + cones(Math.abs(s.money))]]) {
        const el = $(id);
        if (el.dataset.text === text) continue;
        if (el.dataset.text && !still.matches) el.animate([{ transform: 'translateY(-6px)' }, { transform: 'none' }], { duration: 400, easing: 'steps(3)' });
        el.dataset.text = text;
        A.write(el, text);
      }
      $('money').classList.toggle('low', s.money < C.throwOut);
      game.levels.forEach((x, i) => {
        const past = !game.free && (i < g.level || (i === g.level && g.won)), waits = !game.isOpen(i);
        $('lv' + i).setAttribute('aria-current', i === g.level && !way.steps[way.here].ducks);
        $('lv' + i).classList.toggle('past', past);
        $('lv' + i).classList.toggle('waits', waits);
        $('lv' + i).setAttribute('aria-label', `Stage ${i + 1}, ${x.name}${past ? ', done' : waits ? `, waits for stage ${i}` : ''}`);
        const el = $('dk' + i), step = el && way.steps[i * 2 + 1];
        if (!el) return;
        el.setAttribute('aria-current', way.here === i * 2 + 1);
        el.classList.toggle('past', step.done === step.total);
        el.setAttribute('aria-label', el.title = `Rubber ducks after stage ${i + 1}${step.done === step.total ? ', done' : ''}`);
      });
      $('auto').setAttribute('aria-pressed', g.auto);
      $('auto').firstChild.data = g.auto ? 'Take over ' : 'Autoplay ';
      $('tempo').value = $('bpm').textContent = g.tempo;
      const over = g.won || g.bankrupt, ship = game.sendable();
      $('undo').disabled = over || (!g.acts.length && g.held < 0);
      $('throwOut').disabled = over || g.held < 0 || !R.canThrow(s, g.held);
      $('hint').disabled = $('listen').disabled = $('push').disabled = $('auto').disabled = over;
      $('send').hidden = over || ship < 0;
      if (ship >= 0) $('send').textContent = `Send ${slotName(ship)} mixed, +${plural(R.sendDelay(s, ship), 'day')}`;
      $('next').hidden = !over || g.home; // a visit to the studio ends at the steel door, or in the header
      $('next').textContent = game.free ? !g.won ? 'Start over' : game.tour ? 'Next stage' : 'Play it again' : g.bankrupt ? 'Start over' : g.unwrapped ? 'Order again' : g.arrived ? 'Open the parcel' : g.level === game.levels.length - 1 ? 'Open the door' : g.ducks && !caught() ? 'Skip the ducks' : 'Next stage';
      const end = g.arrived || g.bankrupt;
      if (g.ducks && caught()) $('next').hidden = true; // the button is on the card of js/ducks.js
      $('yard').hidden = !g.ducks;
      $('racks').hidden = end || g.home || !!g.ducks;
      $('goals').hidden = end || g.home || !!g.ducks || !$('goals').children.length;
      $('ending').hidden = !g.bankrupt || g.home;
      if (g.bankrupt) $('ending').innerHTML = A.sign('OOPS') + `<div class="parcel awake">${A.courier}</div>`;
      if (g.home) for (const id of ['undo', 'push', 'throwOut', 'stock', 'hint', 'listen', 'restart', 'auto']) $(id).disabled = true; // the stage waits
      else $('restart').disabled = false;
      if (g.home) $('send').hidden = true;
      const play = g.mine >= 0; // the pads of the instrument take the place of the buttons for the stage
      $('keys').hidden = $('sound-of').hidden = !play;
      for (const id of ['undo', 'push', 'throwOut', 'stock', 'hint', 'listen', 'restart', 'auto']) $(id).hidden = play || g.home || !!g.ducks;
      $('rooms').hidden = !g.home && !g.unwrapped;
      $('rooms').querySelectorAll('button').forEach((el, i) => el.setAttribute('aria-pressed', g.friend === (i === 1)));
      if (play) {
        faces(g.friend && g.mode === 0);
        $('keys').setAttribute('aria-label', `Notes of the ${nameOf(g.mine)}`);
        $('band').setAttribute('aria-pressed', g.band);
        $('band').firstChild.data = g.band ? 'Band on ' : 'Band off ';
        [...$('octaves').children].forEach((el, i) => el.setAttribute('aria-pressed', i === g.octave));
      }
      $('door').setAttribute('aria-pressed', inRoom());
      document.body.classList.toggle('room', inRoom());
      document.body.classList.toggle('visit', g.home);
      const entering = $('studio').hidden && inRoom(), moving = inRoom() && there !== g.friend;
      there = g.friend;
      $('studio').hidden = $('zoom').hidden = !inRoom();
      $('tall').hidden = !g.home && !g.unwrapped;
      if ($('tall').hidden) tall(false);
      if (inRoom()) furnish();
      if (entering || moving) { zoomTo(1); lookAt(0); if (g.mine >= 0) reveal(g.mine); }
      return gained;
    }
    // In Room, each pad shows its instrument.
    let shown = null;
    function faces(on) {
      if (shown === on) return;
      shown = on;
      [...$('notes').children].forEach((el, i) => {
        const k = on && PT.collection.kinds[i];
        el.disabled = on && !k;
        el.classList.toggle('face', on);
        if (!on) { el.textContent = i + 1; el.removeAttribute('aria-label'); return; }
        const c = Object.assign(document.createElement('canvas'), { width: k ? k.w : 1, height: k ? k.h : 1 });
        if (k) { S.portrait(c, i, { T: 0 }); el.setAttribute('aria-label', k.name); }
        el.replaceChildren(c);
      });
    }
    function say(text, glitch) {
      const el = $('status'), run = ++scrambling;
      A.write(el, text);
      const box = $('noise');
      box.textContent = '';
      el.classList.remove('off');
      if (!glitch || still.matches) return;
      let n = 5;
      (function go() {
        if (run !== scrambling) return;
        el.classList.toggle('off', n > 0);
        box.textContent = n ? [...text].map((c, i) => c !== ' ' && (i * 7 + n * 3) % 6 < n ? '#%/=+<>_'[(i + n) % 8] : c).join('') : '';
        if (n--) setTimeout(go, 100);
      })();
    }
    // What a move picks up or lands on, in any kind of slot.
    function topParcel(i) {
      const el = slotEl(i);
      return el.querySelector('.stack :is(.parcel, .pack), .pile .parcel') || [...el.querySelectorAll('.cargo i')].filter(x => x.className === 'on').at(-1) || el.querySelector('.houses span') || el;
    }
    // Things are already in their new place, so play them from the old place to here.
    function hop(el, from, delay = 0) {
      if (!el || el.matches('.slot, #stock') || still.matches || !from) return; // a vehicle that just left has no parcel to move
      const to = el.getBoundingClientRect(), dx = from.left - to.left, dy = from.top - to.top;
      const lift = Math.min(dy, 0) - to.height * 0.35;
      el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: `translate(${dx / 2}px,${lift}px)`, offset: 0.55 }, { transform: 'none' }], { duration: 300, delay, fill: 'backwards', easing: 'steps(9)' });
    }
    function tear(el) {
      if (!el || still.matches || el.classList.contains('torn')) return;
      const art = el.innerHTML;
      el.classList.add('torn');
      el.insertAdjacentHTML('beforeend', [[0, 66], [34, 33], [67, 0]].map(([a, b], i) => `<span class="slice c${i}" style="clip-path:inset(${a}% -20px ${b}% -20px)">${art}</span>`).join(''));
      setTimeout(() => { el.classList.remove('torn'); el.querySelectorAll('.slice').forEach(x => x.remove()); }, 550);
      tearing = 5;
    }
    // Autoplay: the two walkers take turns riding a parcel to its rack. The owl comes for pushing and sending.
    let turn = 0;
    function crewTo(n, i) {
      const el = $('crew').children[n], floor = $('floor').getBoundingClientRect(), to = (topParcel(i) || slotEl(i)).getBoundingClientRect();
      const from = el.hidden ? null : el.getBoundingClientRect();
      el.hidden = false;
      const x = to.left + to.width / 2 - el.offsetWidth / 2 - floor.left, y = Math.max(to.top - floor.top - el.offsetHeight, -20);
      el.style.translate = `${x}px ${y}px`;
      if (still.matches) return;
      const dx = from ? from.left - floor.left - x : 0, dy = from ? from.top - floor.top - y : -80;
      el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: `translate(${dx / 2}px,${Math.min(dy, 0) - 24}px)`, offset: 0.55 }, { transform: 'none' }], { duration: 300, easing: 'steps(9)' });
    }
    function crew(e) {
      const all = [...$('crew').children];
      if (e.type === 'auto' && e.on) { turn = 0; crewTo(0, 0); crewTo(1, 1); }
      else if (e.type === 'level' || e.type === 'auto' || g.arrived || g.bankrupt || g.ducks) all.forEach(el => { el.hidden = true; });
      if (!g.auto && e.type !== 'won') return;
      if (e.type === 'pick') { all[2].hidden = true; crewTo(turn, e.slot); }
      if (e.type === 'move') { crewTo(turn, e.slot); turn = 1 - turn; }
      if (e.type === 'push' || e.type === 'send') crewTo(2, e.slot);
    }
    const remember = el => { spot = el ? el.getBoundingClientRect() : null; };
    const why = {
      full: e => `${slotName(e.slot)} is full.`,
      packed: e => g.state.slots[e.slot].boxes.length < R.BOXES ? 'only another packed box fits there.' : `${slotName(e.slot)} is full.`,
      box: () => 'a packed box only goes onto another packed box.',
      kind: () => 'wrong kind. Use the same kind or an empty rack.',
      label: () => 'wrong label. Use the same label or an empty rack.',
      van: e => `${slotName(e.slot)} only takes ${A.kinds[PT.KINDS[g.state.slots[e.slot].only]]}s.`,
      dock: e => { const l = g.state.slots[e.slot].line[0]; return l ? `the ${A.vehicles[letter(l.parcel)].name} at ${slotName(e.slot)} wants ${full(l.parcel)}s.` : `all vehicles of ${slotName(e.slot)} have left.`; },
      route: () => `the next stop wants the ${full(g.state.route[g.state.at])}.`,
      stock: () => 'use Throw out to swap a parcel for a new one.',
    };
    // What a stage waits for, and where to go on: the first stage that has not delivered yet.
    function waiting(n) {
      const name = i => 'the ' + game.levels[i].name.toLowerCase();
      let at = n - 1;
      while (!game.isOpen(at)) at--;
      const left = total() - g.state.done.length;
      const needs = `${name(n)} needs more parcels from ${name(n - 1)}.`;
      if (g.won && at === g.level + 1) return needs; // the Next stage button is beside it and says the rest
      return needs + ' ' + (at === g.level && !g.bankrupt ? `${plural(left, unit())} to go in stage ${at + 1}.` : `Finish stage ${at + 1} first.`);
    }
    const text = {
      level: () => level().intro,
      pick: e => e.box ? 'Holding a packed box. It fits onto another one.' : `Holding the ${full(e.parcel)}.`,
      move: e => e.box ? `Two boxes together. ${capital(slotName(e.from))} is free again.` : 'Take your time.',
      cancel: () => 'Put back.',
      undo: () => 'One move back.',
      nothing: e => e.waits ? waiting(e.waits) : 'Nothing to undo.',
      paid: e => e.helped ? 'Undo stops where the creatures began.' : 'Undo stops here. Days and cones stay spent.',
      empty: e => `${slotName(e.slot)} ${g.state.slots[e.slot].boxes.length ? 'is packed already' : 'is empty'}. Pick one with parcels.`,
      wrong: e => 'Err0r: ' + why[e.reason](e),
      listen: e => `${slotName(e.slot)}, top to bottom.`,
      packed: e => !e.clean ? 'Sent mixed. That takes a detour.' : level().route ? 'Delivered.' : level().vans ? `The ${A.vehicles[PT.KINDS[e.kind]].name} leaves, all ${A.labels[e.label].name}s.` : `Packed: all ${A.labels[e.label].name} ${A.kinds[PT.KINDS[e.kind]]}s.${game.free && !game.tour ? '' : ` ${cones(R.pay(g.state))} earned.`}`,
      push: () => `Timber! The parcels rolled onto the other racks. +${plural(C.push, 'day')}.`,
      nopush: e => `${slotName(e.slot)} has nothing to push over.`,
      throwOut: () => `Thrown out for ¤${C.throwOut}. A new one waits in Stock.`,
      nothrow: e => e.fromStock ? 'That one is new. Put it on a rack.' : 'Lift a parcel first, then throw it out.',
      send: () => '',
      scale: e => `Now playing in ${PT.SCALES[e.slot].name}.`,
      poor: e => `${e.item === undefined ? `${PT.SCALES[e.slot].name} costs ¤${PT.SCALES[e.slot].price}` : `Not enough cones for ${PT.DECOR[e.item].name}`}. Clean loads earn cones.`,
      auto: e => e.on ? game.tour ? 'The creatures sort. You can just listen.' : game.free ? 'The creatures take over.' : 'The creatures take over. This stage now pays half.' : 'Your turn again.',
      tempo: () => '',
      hire: () => '',
      survey: () => '',
      won: () => game.tour ? g.level < game.levels.length - 1 ? 'All sorted. The next stage comes by itself.' : game.earned() < PT.HIRE ? 'All sorted. A new order comes by itself.' : 'All sorted. These cones pay for a developer in the bug hunt.' : game.free ? 'Well sorted. The next one has other parcels.' : `All sorted. ${PT.keptWhere()}`,
      ducks: () => `Bugs got into the boxes. Aim, and throw ducks.${g.ducks.state.wind ? ' It is windy.' : ''}`,
      duck: () => '',
      caught: () => `All bugs caught. Next: stage ${g.level + 2}, ${game.levels[g.level + 1].name}.`,
      stuck: () => 'Nothing fits. Push a rack over, or throw a parcel out.',
      bankrupt: () => 'Too many parcels thrown out. The owl bought the depot.',
      hint: e => e.act === 'push' ? `Knotted. Push ${slotName(e.from)} over.` : e.act === 'send' ? `Send ${slotName(e.from)} as it is.` : `Try ${slotName(e.from)} to ${slotName(e.to)}.`,
      arrived: () => `${plural(g.state.delay, 'day')} late, best so far ${g.best}. Something in the box is humming.`,
      unwrap: e => !e.stays ? `Another ${kinds[e.kind].name}. No room left, so it goes to a friend.${g.size < PT.collection.holds.length - 1 ? ' The shop builds bigger rooms.' : ''}` : before() < kinds.length ? kinds[e.kind].out : `Another ${kinds[e.kind].name}. It finds a place.`,
      decor: e => `${PT.DECOR[e.item].name}: done.`,
      fridge: () => 'Cold drinks, cake and a rubber duck. The duck is chilling.',
      hear: () => g.hear ? 'Choosing an instrument plays it.' : 'Choosing an instrument makes no sound.',
      tape: () => deckOpen ? '' : 'The tape recorder. It was a gift from our grandfather.',
      jam: e => g.friend ? `The ${kinds[e.kind].name}. ${g.mode === 2 ? 'Hold some pads.' : g.mode ? 'Play the pads below.' : ''}` : `The ${kinds[e.kind].name} is yours. Play the pads below.`,
      riff: e => `The ${kinds[e.kind].name}. Play and Arp use it too.`,
      mode: () => ['An instrument on every pad. Tap one.', 'Seven notes. Hold one on the Audrey III.', 'Hold some pads and they play in turn.'][g.mode],
      arp: () => '',
      knob: () => '',
      band: e => !e.on ? 'Only you play.' : game.others().length ? 'The other instruments play along.' : 'The creatures play along. More instruments join once you have them.',
      octave: () => ['Low notes.', 'Middle notes.', 'High notes.'][g.octave],
      home: e => g.friend ? (g.opened ? 'Welcome back. Play anything you like.' : 'Your friend has them all already. Nobody knows how.') : !e.on ? (g.arrived ? 'Back in your own studio.' : g.won ? 'All sorted.' : 'Back to sorting.') : !g.opened ? 'An empty table. Your first order will stand here.' : `Pick an instrument and play. Next: ${g.opened < game.holds() ? a(nameOf(g.opened)) : 'one for a friend'}.`,
    };
    // A short scene over the playing field. The next stage is already in place below it.
    let ride = null;
    const SCENES = { travel: 3600, door: 3200, enter: 1500, unwrap: 7000, jam: 1800 }; // ms. js/sound.js times its fade, knocks and steps to these.
    function play(leg, title, after) {
      if (still.matches) return after?.();
      stop();
      const box = $('ride'), c = box.querySelector('canvas');
      box.hidden = false;
      box.querySelector('p').textContent = title;
      const b = box.getBoundingClientRect(), t0 = performance.now(), atDoor = leg === 4, ms = atDoor ? SCENES.door : SCENES.travel;
      c.height = atDoor ? S.H : 120;
      c.width = atDoor ? Math.max(136, viewWidth()) : Math.max(80, Math.min(420, Math.round(120 * b.width / b.height)));
      let last = -1;
      ride = { after, id: 0 };
      (function frame(now) {
        const t = Math.max(0, (now - t0) / ms), f = Math.floor(t * ms / 60);
        if (t >= 1) return stop();
        if (f !== last) { last = f; atDoor ? S.door(c, t, { T: f >> 1, count: before(), computer: !!hunt, size: g.size, decor: g.decor }) : A.journey(c, leg, t); }
        ride.id = requestAnimationFrame(frame);
      })(t0);
    }
    // The studio behind the door. One picture that keeps moving, with a button on every instrument.
    let scores = false; // on the LED display. js/ranks.js fills it in
    let reels = null, deckOpen = false; // the tape recorder, as js/tape.js tells it
    let opened = 0; // until when the fridge is open
    let act = { phase: 'shut', t0: 0, ms: 0 }, stands = '', follow = false, there = false;
    const until = [], held = new Set(); // when each instrument falls silent, and the notes that are down
    const { kinds, kindAt, places } = PT.collection, inRoom = () => g.arrived || g.home;
    const before = () => g.opened - (g.unwrapped ? 1 : 0); // parcels opened before the one in this scene
    const nameOf = n => kinds[kindAt(n)].name, a = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
    const picture = document.querySelector('#studio canvas');
    const hunt = PT.pages.find(p => p.file === 'bugs.html'); // then the studio has a computer that opens it
    const viewWidth = () => { const b = $('studio'); return b.clientHeight ? Math.max(40, Math.min(640, Math.round(S.H * b.clientWidth / b.clientHeight))) : 180; };
    function paint() {
      if (!inRoom()) return;
      const now = performance.now(), t = act.ms ? Math.min(1, (now - act.t0) / act.ms) : 1;
      if (t === 1 && act.phase === 'enter') act = { phase: 'shut', ms: 0 };
      const on = places.map((_, i) => i).filter(i => until[i] > now || (i === g.mine && held.size));
      const look = S.draw(picture, { phase: act.phase, t, T: still.matches ? 5 : now / 120 | 0, count: act.phase === 'home' ? game.kept() : before(), on, friend: g.friend, computer: !!hunt, scores, size: g.size, decor: g.decor, fridge: opened > now, tape: reels });
      if (follow && look !== undefined) lookAt(look); // small screens show a part of the room
      if (t === 1) follow = false;
      return t < 1 || on.length > 0 || opened > now;
    }
    let painting = false, zoom = 1;
    function animate() {
      if (painting) return;
      painting = true;
      let last = 0;
      requestAnimationFrame(function frame(now) {
        if (now - last > 38) { last = now; if (!paint()) { painting = false; return; } }
        requestAnimationFrame(frame);
      });
    }
    function perform(phase, ms) {
      act = { phase, t0: performance.now(), ms: still.matches ? 0 : ms };
      follow = true;
      zoomTo(1); // the scene needs the whole height
      paint();
      animate();
    }
    // The room is wider than most screens. x is in studio pixels from the middle.
    function lookAt(x) {
      const b = $('studio'), px = b.scrollWidth / picture.width;
      b.scrollLeft = (picture.width / 2 + x) * px - b.clientWidth / 2;
    }
    function furnish() {
      const view = viewWidth(), w = Math.max(view, S.width(g.friend ? 0 : g.size));
      if (picture.width !== w) picture.width = w;
      $('room').style.width = w / view * 100 * zoom + '%';
      const phase = g.home ? 'home' : g.unwrapped ? 'open' : 'shut';
      if (act.phase !== phase) act = { phase, ms: 0 };
      const at = (x, y, bw, bh, attrs) => `<button ${attrs} style="left:${(w / 2 + x) / w * 100}%;top:${y / S.H * 100}%;width:${bw / w * 100}%;height:${bh / S.H * 100}%"></button>`;
      const pc = S.COMPUTER, computer = hunt && (g.home || g.unwrapped) ? at(pc.x, pc.y, pc.w, pc.h, `data-launch="hunt" aria-haspopup="dialog" title="${hunt.play}" aria-label="Computer: ${hunt.play}"`) : '';
      const exit = S.WORK, work = at(exit.x, exit.y, exit.w, exit.h, 'data-launch="work" aria-haspopup="dialog" title="Go to work" aria-label="Door: go to work"');
      const led = S.SCORES, display = scores && !g.friend && (g.home || g.unwrapped) ? at(led.x, led.y, led.w, led.h, 'class="toRanks" title="Leaderboard" aria-label="Scoreboard: open the leaderboard"') : '';
      const cold = S.FRIDGE, fridge = g.decor.fridge && !g.friend ? at(cold.x, cold.y, cold.w, cold.h, 'data-cmd="fridge" aria-label="Open the fridge"') : '';
      const tilt = S.PINBALL, table = (g.friend || g.decor.pinball) && (g.home || g.unwrapped) ? at(tilt.x, tilt.y, tilt.w, tilt.h, 'data-launch="pinball" aria-haspopup="dialog" title="Play pinball" aria-label="Pinball table: play"') : '';
      const reel = S.TAPE, tape = at(reel.x, reel.y, reel.w, reel.h, `data-cmd="tape" title="Tape recorder" aria-label="Tape recorder" aria-expanded="${deckOpen}"`);
      const html = g.home || g.unwrapped ? places.slice(0, game.kept()).map((p, i) => at(p.x, p.y - kinds[p.kind].h, kinds[p.kind].w, kinds[p.kind].h, `data-cmd="press" data-slot="${i}" aria-label="Take the ${kinds[p.kind].name}" aria-pressed="${i === g.mine}"`)).join('') + computer + work + display + fridge + table + tape
        : at(-22, 134, 44, 32, 'data-cmd="next" aria-label="Open the parcel"');
      if (stands !== html) { // only when it changed, and the focus stays
        const at = [...$('stands').children].indexOf(document.activeElement);
        $('stands').innerHTML = stands = html;
        $('stands').children[at]?.focus({ preventScroll: true });
      }
      paint();
    }
    // Zoom, for phones held upright: 1 is the whole height of the room. The point of the room at (x, y) of the view moves to (toX, toY).
    const ZOOM = 4, [zoomOut, zoomIn] = $('zoom').children;
    function zoomTo(to, x = $('studio').clientWidth / 2, y = $('studio').clientHeight / 2, toX = x, toY = y) {
      const b = $('studio'), z = Math.max(1, Math.min(ZOOM, to)), k = z / zoom, left = (b.scrollLeft + x) * k - toX, top = (b.scrollTop + y) * k - toY;
      if (k !== 1) {
        zoom = z;
        b.classList.toggle('zoomed', z > 1);
        $('room').style.height = z * 100 + '%';
        $('room').style.width = picture.width / viewWidth() * 100 * z + '%';
        zoomOut.disabled = z === 1;
        zoomIn.disabled = z === ZOOM;
      }
      b.scrollLeft = left;
      b.scrollTop = top;
    }
    zoomOut.disabled = true;
    zoomOut.addEventListener('click', () => zoomTo(zoom / 1.5));
    zoomIn.addEventListener('click', () => zoomTo(zoom * 1.5));
    // The room over the full height of the window, with everything else put away. Returns if it changed.
    function tall(on = !document.body.classList.contains('tall')) {
      if (on === document.body.classList.contains('tall') || (on && $('tall').hidden)) return false;
      const b = $('studio'), middle = (b.scrollLeft + b.clientWidth / 2) / b.scrollWidth - 0.5;
      document.body.classList.toggle('tall', on);
      nameTall();
      if (!inRoom()) return true;
      zoomTo(1);
      furnish();
      lookAt(middle * picture.width);
      scrollTo(0, 0);
      return true;
    }
    function nameTall() {
      const on = document.body.classList.contains('tall'), name = on ? 'Show the controls' : 'Room in full height';
      $('tall').title = name;
      $('tall').setAttribute('aria-label', name);
      $('tall').querySelector('path').setAttribute('d', on ? 'M5 0h2v2h2v2H7v1H5V4H3V2h2zM5 7h2v1h2v2H7v2H5v-2H3V8h2z' : 'M5 0h2v1h1v1h1v2H7v4h2v2H8v1H7v1H5v-1H4v-1H3V8h2V4H3V2h1V1h1z');
    }
    nameTall();
    $('tall').addEventListener('click', () => tall());
    let pinch = null;
    const fingers = e => {
      const [a, b] = e.touches, box = $('studio').getBoundingClientRect();
      return { x: (a.clientX + b.clientX) / 2 - box.left, y: (a.clientY + b.clientY) / 2 - box.top - $('studio').clientTop, far: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) };
    };
    for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) $('studio').addEventListener(type, e => {
      if (e.touches.length !== 2) { pinch = null; return; }
      if (e.cancelable) e.preventDefault();
      const now = fingers(e);
      if (pinch) zoomTo(zoom * now.far / Math.max(1, pinch.far), pinch.x, pinch.y, now.x, now.y);
      pinch = now;
    }, { passive: false });

    // A mouse can drag the room sideways. Touch screens scroll it by themselves.
    let grab = null;
    picture.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && !e.button) grab = { x: e.clientX, at: $('studio').scrollLeft }; });
    addEventListener('pointermove', e => { if (grab) $('studio').scrollLeft = grab.at + grab.x - e.clientX; });
    addEventListener('pointerup', () => { grab = null; });
    new ResizeObserver(() => { if (!inRoom()) return; furnish(); if (g.home && g.mine >= 0 && !document.body.classList.contains('tall')) reveal(g.mine); }).observe($('studio'));

    function stop() {
      if (act.ms && inRoom() && performance.now() - act.t0 < act.ms) { act.ms = 0; paint(); return true; }
      if (!ride) return false;
      const { id, after } = ride;
      cancelAnimationFrame(id);
      ride = null;
      $('ride').hidden = true;
      after?.();
      return true;
    }
    const pop = (els, gap, rise) => still.matches || els.forEach((el, i) => el.animate([{ transform: `translateY(${rise})` }, { transform: 'none' }], { duration: 320, delay: i * gap, fill: 'backwards', easing: 'steps(6)' }));
    const capital = t => t && t[0].toUpperCase() + t.slice(1);

    // Instrument i sounds for so many ms.
    function sounds(i, ms) { until[i] = Math.max(until[i] || 0, performance.now() + ms); animate(); }
    // Scrolls only when the instrument is out of sight.
    function reveal(i) {
      const b = $('studio'), px = b.scrollWidth / picture.width, p = places[i], w = kinds[p.kind].w, left = (picture.width / 2 + p.x) * px;
      const top = (p.y - kinds[p.kind].h) * px, high = kinds[p.kind].h * px; // zoomed in, it can be out of sight above or below too
      if (zoom > 1 && (top < b.scrollTop || top + high > b.scrollTop + b.clientHeight)) b.scrollTop = top + high / 2 - b.clientHeight / 2;
      if (left < b.scrollLeft || left + w * px > b.scrollLeft + b.clientWidth) lookAt(p.x + w / 2);
    }
    // A note changes nothing but its key, and has to be quick.
    function note(e) {
      const on = e.type === 'keyDown';
      if (on) { held.add(e.key); sounds(g.mine, 60 * 2 ** (e.length * 5.5 / 127)); } else held.delete(e.key);
      $('notes').children[e.key].classList.toggle('hit', on);
    }
    // The arp: held pads light up while it plays them.
    function blink(n, ms) {
      const el = $('notes').children[n];
      el.classList.add('hit');
      setTimeout(() => el.classList.remove('hit'), Math.min(ms, 20000 / g.tempo));
    }

    game.on(e => {
      if (e.type === 'keyDown' || e.type === 'keyUp') return note(e);
      if (e.type === 'knob') return;
      [...$('notes').children].forEach((el, i) => el.classList.toggle('set', g.arp.set[i]));
      if (ride) stop();
      const moved = ['move', 'undo', 'throwOut', 'push'].includes(e.type);
      if (moved && !spot) remember(topParcel(e.from));
      hintOn = e.type === 'hint' ? [e.from, e.to] : [];
      if (e.type === 'level') build();
      const gained = render();
      crew(e);
      if (e.type === 'move' || e.type === 'undo') hop(topParcel(e.slot), spot);
      if (e.type === 'throwOut') hop(topParcel(stock()), spot);
      if (e.type === 'push') {
        let k = 0;
        gained.forEach((n, i) => { if (i !== e.slot) [...slotEl(i).querySelectorAll('.parcel')].slice(0, n).reverse().forEach(p => hop(p, spot, 60 * k++)); });
        if (!still.matches) slotEl(e.slot).animate([{ transform: 'rotate(0)' }, { transform: 'rotate(24deg)' }, { transform: 'rotate(20deg)' }, { transform: 'rotate(0)' }], { duration: 900, easing: 'steps(8)' });
      }
      spot = null;
      const car = e.type === 'packed' && !level().route && slotEl(e.slot).querySelector('.car');
      const next = car && level().caps; // another vehicle is there already, so it only drives in
      if (next && !still.matches) car.animate([{ transform: 'translateX(-130%)' }, { transform: 'none' }], { duration: 800, easing: 'steps(12)' });
      else if (car && !still.matches) car.animate([{ transform: 'none' }, { transform: 'translateX(130%)', offset: 0.5 }, { transform: 'translateX(-130%)', offset: 0.51 }, { transform: 'none' }], { duration: 1600, easing: 'steps(24)' });
      // Only the parcels drop in. The racks stay put, so an early tap hits the right one.
      if (e.type === 'level' && e.travel) play(g.level - 1, `Next: ${level().name}`, () => pop([...document.querySelectorAll('#racks .parcel')], 14, '-60px'));
      if (e.type === 'arrived') play(4, 'Knock knock', () => perform('enter', SCENES.enter));
      if (e.type === 'unwrap') perform('open', SCENES.unwrap);
      if (e.type === 'fridge') { opened = performance.now() + 2500; animate(); }
      if (e.type === 'jam') { if (e.heard) sounds(e.slot, SCENES.jam); reveal(e.slot); }
      if (e.type === 'riff') { sounds(e.slot, e.notes * 15000 / g.tempo * (e.kind % 5 ? 1 : 2)); reveal(e.slot); }
      if (e.type === 'won') pop([...document.querySelectorAll('.pack, .car, .houses')], 90, '-14%');
      const t = g.auto && ['pick', 'move'].includes(e.type) ? '' : text[e.type](e); // or the line would change on every beat
      if (t) say(e.type === 'wrong' ? t : capital(t), e.type === 'wrong');
      if (e.type === 'wrong') tear(topParcel(e.from));
      if (e.type === 'listen' && !still.matches) [...slotEl(e.slot).querySelectorAll('.parcel')].forEach((p, i) =>
        p.animate([{ transform: 'none' }, { transform: 'translateY(-12%)' }, { transform: 'none' }], { duration: 350, delay: i * 800, easing: 'steps(4)' }));
    });

    build();
    render();
    say(g.arrived ? 'Welcome home.' : g.won ? 'All sorted.' : level().intro);
    A.scene($('scene'), 0, 0);
    setInterval(() => {
      if (document.hidden || still.matches) return;
      tick++;
      if (tearing > 0) tearing--;
      if (inRoom()) return ride || paint(); // the studio covers the garden
      A.scene($('scene'), tick, tearing);
    }, 120);
    // On click, not pointer down: the rest of the tap would reach the rack underneath.
    for (const el of [$('ride'), picture]) el.addEventListener('click', stop);
    return {
      // list: the best scores, as { n, me }. look: moves the room there, for screens that show a part of it.
      scoreboard(list, look) {
        scores = list;
        if (!inRoom()) return;
        furnish();
        if (look) lookAt(S.SCORES.x + S.SCORES.w / 2);
      },
      // s: what the reels do, for S.draw. taped: its controls are open or not.
      tape(s) { reels = s; if (inRoom() && !still.matches) paint(); },
      // The recorder's controls are not there in full height, so opening it ends that.
      taped(on) { deckOpen = on; if (on) tall(false); if (inRoom()) furnish(); },
      tall, say, glitch() { if (!still.matches) tearing = 5; }, remember, topParcel, slotEl, skip: stop,
      // The band and the arp: the first instrument of this kind in the room shows it, or the one in hand. key: the pad of an arp, or -1.
      light(kind, ms, key) {
        if (g.mine < 0) return;
        sounds(kindAt(g.mine) === kind ? g.mine : places.findIndex(p => p.kind === kind), ms);
        if (key >= 0) blink(key, ms);
      },
      hints: () => hintOn };
  };
})(globalThis);
