/* One run through the stages: takes commands, changes the state, reports events. No browser calls.
   Commands: press(slot), listen(slot), push(slot), throwOut, send, stock, cancel, undo, restart, hint, level(n), next, scale(n),
   home (visits the studio, or goes back to the stage),
   auto (creatures take over or stop), autoStep (their next pick or place), tempo(bpm), reset (erases the run).
   A stage waits until the one before it has delivered in this run. level(n) then only reports what it waits for.
   After the last stage, next brings the parcel in, unwraps it and starts a new run.
   room(0 or 1) goes to your own studio, also an empty one, or to the friend's, which has every instrument from the start.
   Between two stages the owl throws ducks at bugs that got into the boxes: g.ducks is one part of the bug hunt in js/bugs.js.
   throw(aim, force) and settle go to it, and next goes on, also before all bugs are caught. Nothing there is paid or saved:
   leaving it leads back to the end of the stage.
   friend goes from one to the other. At the friend's the standalone controls work too:
   mode(0 to 2) for Room, Play and Arp, hold and order for the arp, knob(name, 0 to 1), and every scale for free.
   home leads to the friend as well while there is no instrument of your own.
   In the studio press(slot) picks an instrument and plays its phrase, swap(1 or -1) picks the next or previous one,
   keyDown(0 to 6, length) and keyUp(0 to 6) play its notes, octave(0 to 2) moves them, band turns the other instruments on or off.
   Everything that plays the game (pointer, keyboard, later MIDI) goes through send().

   Every order has its own layout of each stage: g.deals has their numbers, for deal.js, and g.stage is the one being played.
   Restarting a stage keeps its layout. They get harder with each parcel that was opened, up to the fifth order.
   hire pays for a developer in the bug hunt, js/hunt.js, with cones that were earned: the first 15 stay with the depot.

   createGame(levels, seed, true) is for the playground: every stage is open and starts with the usual cones, next deals the same
   stage again, all scales are there, and there is no studio. Whoever makes it must not save it.

   createGame(levels, seed, true, true) is for endless autoplay, js/music.js: the same, but next goes on to the following stage,
   and after the last one to a new order. The cones go along, also to the new order, and hire works. No ducks, no studio.

   createGame(levels, seed) takes a random whole number for them. Without it, all stages stay as written in levels.js.

   decor(n) trades for item n of PT.DECOR in js/collection.js, for your own studio. Once it is yours, it goes out or away.
   The bigger room is built in steps: g.size counts them. g.decor has what is yours: true is out, false is away.
   fridge opens the fridge there. work goes from either studio to the parcels: the stage that waits, or a new order.

   survey asks the customer about the parcel that was opened. Once per order, and it counts for the score: PT.answer in js/best.js.
   g.hints counts the hints per stage of this order. A restart keeps them.

   g.log has the actions that finished each stage of this order, for the leaderboard. See score.js.

   The state of a stage is its start plus a list of actions, so undo and saves simply replay the list. */
(function (root) {
  const PT = root.PT = root.PT || {};
  PT.HIRE = 4; // cones for one pull request in the bug hunt
  PT.TEMPO = { min: 40, max: 200, start: 72 }; // beats per minute, for the loops and the creatures
  // The knobs of the friend's studio, as on the standalone page. 0 to 1.
  PT.KNOBS = { echo: 0.35, tone: 0.5, length: 0.5, drift: 0.25, grit: 0, volume: 0.8, input: 0, exciter: 0 };
  const BUGS = 3, FILES = [0, 1, 3, 4]; // bugs between two stages, and which file of the bug hunt tells what a bug looks like
  const ROOM = 0, PLAY = 1, ARP = 2;
  PT.createGame = function (levels, seed = 0, free = false, tour = false) {
    const R = PT.rules, listeners = [], random = PT.random(seed);
    const g = { level: 0, stage: null, state: null, held: -1, acts: [], starts: [], deals: [], log: [], hints: [], surveyed: false, won: false, arrived: false, unwrapped: false, opened: 0, home: false, bankrupt: false, ducks: null, best: null, auto: false, tempo: PT.TEMPO.start,
      scale: 0, owned: PT.SCALES.map((_, i) => free || i === 0),
      size: 0, decor: {},
      mine: -1, octave: 1, band: true, hear: false, // hear: choosing an instrument also plays its phrase
      friend: false, mode: PLAY, lent: 0, knobs: { ...PT.KNOBS }, // lent: the scale there
      arp: { set: new Array(7).fill(false), length: new Array(7).fill(64), hold: false, order: 0 } }; // the instrument in hand, by its place in the studio, or -1
    const emit = (type, data) => listeners.forEach(fn => fn({ type, ...data }, g));
    const setTempo = n => { g.tempo = Math.max(PT.TEMPO.min, Math.min(PT.TEMPO.max, Math.round(n) || PT.TEMPO.start)); };
    const down = new Array(7).fill(false); // the notes that are held
    let hinted = ''; // where the last hint was, so that asking twice counts once
    let plan = []; // the rest of the last hint, so following hints never goes round in circles

    function begin(n, acts = []) {
      g.deals[n] ??= seed ? PT.deal(levels[n], random, free ? 0.5 : Math.min(1, g.opened / 4)) : PT.written(levels[n]);
      const stage = PT.layout(levels[n], g.deals[n]);
      Object.assign(g, { level: n, stage, state: R.create(stage, g.starts[n]), held: -1, acts, arrived: false, unwrapped: false, home: false, friend: false, mode: PLAY, mine: -1, ducks: null });
      stopArp();
      acts.forEach(a => R[a[0]](g.state, a[1], a[2]));
      g.won = R.isWon(g.state);
      g.bankrupt = R.isBankrupt(g.state);
      plan = [];
    }
    // Scales stay bought, so leaving or restarting a stage must not refund them.
    function settleUp() {
      const paid = g.acts.reduce((n, a) => n + (a[0] === 'buy' ? a[1] : 0), 0);
      if (!paid) return;
      g.starts[g.level] = g.starts[g.level] || { money: R.COST.startMoney, delay: R.COST.startDelay };
      for (let k = 0; k <= g.level; k++) if (g.starts[k]) g.starts[k].money = Math.max(0, g.starts[k].money - paid);
    }
    // Winning a stage writes what the next one starts with. A new run clears that, so the stages wait again.
    const isOpen = n => free || n === 0 || !!g.starts[n];
    const over = () => g.won || g.bankrupt;
    const inStudio = () => g.home || g.unwrapped, holds = () => PT.collection.holds[g.friend ? 0 : g.size], kept = () => g.friend ? holds() : Math.min(g.opened, holds());
    // Some notes last as long as their key, so whatever changes the sound lets go of them first.
    function letGo() { down.forEach((on, n) => { if (on) commands.keyUp(n); }); }
    // The kinds of instrument in the studio, without the one in hand.
    const others = () => [...new Set(Array.from({ length: kept() }, (_, i) => PT.collection.kindAt(i)))].filter(k => g.mine < 0 || k !== PT.collection.kindAt(g.mine));
    // The newest one is ready to play.
    function takeSeat() { g.mine = !inStudio() ? -1 : g.friend ? 0 : kept() - 1; }
    function stopArp() { g.arp.set.fill(false); g.arp.hold = false; }
    // Through a door: home and friend say where to.
    function walk(home, friend) {
      cancel();
      if (friend && !g.friend) g.lent = g.scale;
      Object.assign(g, { home, friend, mode: PLAY });
      stopArp();
      takeSeat();
      emit('home', { on: home });
    }
    // The last ones are in the wind, before the delivery route.
    function ducks() {
      g.ducks = PT.createHunt((g.deals[g.level] || 0) % 1e9 + g.level + 1, FILES[g.level % FILES.length], 1, g.level === levels.length - 2, BUGS);
      g.ducks.send('next');
      emit('ducks');
    }
    // What is spent stays in the list of actions, so a save or a restart cannot give it back.
    function spend(cones) {
      R.buy(g.state, cones);
      g.acts.push(['buy', cones]);
      if (g.won && g.starts[g.level + 1]) g.starts[g.level + 1].money = g.state.money;
    }
    const earned = () => g.bankrupt ? 0 : Math.max(0, g.state.money - R.COST.startMoney);
    const topOf = i => { const x = g.state.slots[i], b = x.boxes.at(-1); return R.hasBox(g.state, i) ? b.kind | b.label << 3 : x.items.at(-1); }; // a box looks and sounds like its parcels
    const sendable = () => g.state.slots.findIndex((_, i) => R.canSend(g.state, i));
    const anyMove = () => sendable() >= 0 || g.state.slots.some((_, a) => g.state.slots.some((_, b) => R.canMove(g.state, a, b)));

    // Runs an action and reports it, then whatever it caused.
    function act(type, a, b) {
      const s = g.state, before = s.done.length, delay = s.delay;
      const p = topOf(a), box = R.hasBox(s, a);
      const did = type === 'push' ? [type, a, R.PUSH] : b === undefined ? [type, a] : [type, a, b];
      R[type](s, a, did[2]);
      g.acts.push(did);
      g.held = -1;
      if (plan.length && plan[0].join() === [type, a, b].slice(0, b === undefined ? 2 : 3).join()) plan.shift(); else plan = [];
      emit(type, { slot: b === undefined ? a : b, from: a, parcel: p, box, days: s.delay - delay });
      s.done.slice(before).forEach(d => emit('packed', { ...d, slot: b === undefined ? a : b }));
      if (R.isBankrupt(s)) { g.bankrupt = true; g.auto = false; return emit('bankrupt'); }
      if (R.isWon(s)) {
        g.won = true;
        g.auto = false;
        if (free) return emit('won');
        g.starts[g.level + 1] = { money: s.money, delay: s.delay };
        g.log[g.level] = g.acts.filter(a => a[0] !== 'buy');
        if (g.level === levels.length - 1) g.best = g.best === null ? s.delay : Math.min(g.best, s.delay);
        emit('won');
      } else if (!anyMove()) emit('stuck');
    }
    function press(i) {
      const s = g.state;
      if (inStudio()) { if (i >= 0 && i < kept()) { g.mine = i; emit('jam', { slot: i, kind: PT.collection.kindAt(i), heard: (g.hear || g.mode === ROOM) && !g.arp.set.includes(true) }); } return; }
      if (!s.slots[i] || over()) return;
      const isStock = i === R.stockOf(s);
      if (g.held < 0) {
        if (!R.canPick(s, i)) return emit('empty', { slot: i });
        g.held = i;
        return emit('pick', { slot: i, parcel: topOf(i), box: R.hasBox(s, i) });
      }
      if (i === g.held) return cancel();
      const from = g.held;
      if (R.canMove(s, from, i)) return act('move', from, i);
      if (isStock) return emit('wrong', { slot: i, from, reason: 'stock' });
      emit('wrong', { slot: i, from, reason: R.whyNot(s, from, i) });
    }
    function cancel() {
      if (g.held < 0) return;
      const slot = g.held;
      g.held = -1;
      emit('cancel', { slot });
    }
    // Pushing the rack that leaves something solvable, or else the fullest one.
    function bestPush() {
      const s = g.state, can = s.slots.map((_, i) => i).filter(i => R.canPush(s, i));
      can.sort((a, b) => s.slots[b].items.length - s.slots[a].items.length);
      const good = can.find(i => { const t = R.clone(s); R.push(t, i, R.PUSH); return PT.solve(t, { limit: 500 }); });
      return good ?? can[0];
    }
    // The next thing to do, or undefined when nothing helps.
    function advise() {
      if (!plan.length) plan = PT.solve(g.state, { limit: 2000 }) || PT.solve(g.state, { mixed: true, limit: 2000 }) || [];
      if (plan.length) return { act: plan[0][0], from: plan[0][1], to: plan[0][2] ?? plan[0][1], left: plan.length };
      const i = bestPush();
      return i === undefined ? undefined : { act: 'push', from: i, to: i };
    }
    function stopAuto() {
      cancel();
      g.auto = false;
      emit('auto', { on: false });
    }
    const commands = {
      press, cancel,
      listen(i) { if (g.arrived || g.home) return press(i); const x = g.state.slots[i]; if (x) emit(x.items.length ? 'listen' : 'empty', { slot: i }); },
      stock() { press(R.stockOf(g.state)); },
      push(i) {
        if (inStudio()) return press(i);
        if (over() || !g.state.slots[i]) return;
        g.held = -1;
        if (R.canPush(g.state, i)) act('push', i); else emit('nopush', { slot: i });
      },
      throwOut() {
        if (over()) return;
        if (g.held < 0 || !R.canThrow(g.state, g.held)) return emit('nothrow', { fromStock: g.held >= 0 });
        act('throwOut', g.held);
      },
      throw(aim, force) { g.ducks?.send('throw', aim, force); if (g.ducks) emit('duck'); },
      settle() {
        if (!g.ducks || g.ducks.state.phase !== 'hunt') return;
        g.ducks.send('settle');
        emit(g.ducks.state.phase === 'ready' ? 'caught' : 'duck');
      },
      send() { const i = sendable(); if (!over() && i >= 0) act('send', i); },
      undo() {
        if (g.held >= 0) return cancel();
        if (!g.acts.length || over()) return emit('nothing');
        // Days and money that were spent stay spent.
        if (g.acts.at(-1)[0] !== 'move') return emit('paid', { helped: g.acts.at(-1)[0] === 'help' });
        const [, from, to] = g.acts.at(-1);
        begin(g.level, g.acts.slice(0, -1));
        emit('undo', { slot: from, from: to });
      },
      restart() { settleUp(); begin(g.level); emit('level'); },
      hint() {
        if (over()) return;
        g.held = -1;
        const a = advise();
        if (!a) return;
        const at = [g.level, g.acts.length, a.act, a.from, a.to].join();
        if (at !== hinted) { hinted = at; g.hints[g.level] = (g.hints[g.level] || 0) + 1; }
        emit('hint', a);
      },
      // From here on this stage pays half, also after the player takes over again. Only a restart undoes that.
      auto() {
        if (g.auto) return stopAuto();
        if (over()) return;
        cancel();
        if (!g.state.helped) { R.help(g.state); g.acts.push(['help']); }
        g.auto = true;
        emit('auto', { on: true });
      },
      // One beat of work. The game has no clock, so autoplay.js decides when.
      autoStep() {
        if (!g.auto) return;
        if (g.held >= 0) return plan[0]?.[1] === g.held ? press(plan[0][2]) : cancel();
        const a = advise();
        if (!a) return stopAuto();
        if (a.act === 'move') press(a.from); else act(a.act, a.from);
      },
      // Into the studio, or back to the stage as it was. After the last stage the player is there already,
      // and once the parcel is open only the friend's is a visit: home goes back to the own studio, with its parcel.
      home() {
        if (g.arrived) { if (g.friend) commands.room(0); return; }
        walk(!g.home, !g.home && !g.opened);
      },
      friend() { commands.room(g.friend ? 0 : 1); },
      room(n) {
        const friend = n === 1;
        if (g.arrived ? g.unwrapped && g.friend !== friend : !g.home || g.friend !== friend) walk(friend || !g.arrived, friend);
      },
      mode(n) {
        if (!g.friend || ![ROOM, PLAY, ARP].includes(n) || n === g.mode) return;
        g.mode = n;
        stopArp();
        emit('mode');
      },
      // The arp goes on after the pads are let go, until hold is off again.
      hold() {
        if (g.mode !== ARP) return;
        g.arp.hold = !g.arp.hold;
        if (!g.arp.hold) g.arp.set = [...down];
        emit('arp');
      },
      order() { if (g.mode === ARP) { g.arp.order = (g.arp.order + 1) % 4; emit('arp'); } },
      knob(name, v) { if (g.friend && name in g.knobs) { g.knobs[name] = Math.max(0, Math.min(1, v)) || 0; emit('knob', { name }); } },
      tempo(n) { setTempo(n); emit('tempo'); },
      swap(by) {
        if (!inStudio() || !kept()) return;
        const n = g.friend ? PT.collection.kinds.length : kept(), at = g.friend ? PT.collection.kindAt(g.mine) : g.mine; // no doubles there
        press((at + by + n) % n);
      },
      // length: 0 to 127, from 0.06 to 2.7 seconds.
      keyDown(n, length = 64) {
        if (g.mine < 0 || !(n in down)) return;
        if (g.mode === ROOM) { // every pad is an instrument, and a harder tap plays a longer phrase
          if (n >= PT.collection.kinds.length) return;
          g.mine = n;
          return emit('riff', { slot: n, kind: n, notes: 2 + Math.floor(length * 13 / 127) });
        }
        if (g.mode === ARP) {
          if (!down.includes(true)) g.arp.set.fill(false); // the first finger starts a new set
          down[n] = g.arp.set[n] = true;
          g.arp.length[n] = length;
          return emit('arp');
        }
        commands.keyUp(n);
        down[n] = true;
        emit('keyDown', { key: n, kind: PT.collection.kindAt(g.mine), octave: g.octave, length });
      },
      keyUp(n) {
        if (!down[n]) return;
        down[n] = false;
        if (g.mode === ARP) { if (!g.arp.hold) { g.arp.set[n] = false; emit('arp'); } return; }
        emit('keyUp', { key: n, kind: PT.collection.kindAt(g.mine) });
      },
      octave(n) { if ([0, 1, 2].includes(n) && n !== g.octave) { g.octave = n; emit('octave'); } },
      band() { if (inStudio()) { g.band = !g.band; emit('band', { on: g.band }); } },
      reset() {
        Object.assign(g, { starts: [], deals: [], log: [], hints: [], surveyed: false, best: null, opened: 0, size: 0, decor: {}, scale: 0, owned: PT.SCALES.map((_, i) => i === 0) });
        begin(0);
        emit('level');
      },
      level(n) {
        if (!levels[n]) return;
        if (!isOpen(n)) return emit('nothing', { waits: n });
        settleUp();
        begin(n); emit('level');
      },
      // Out of the studio to the parcels: the stage that waits, or a new order once the parcel is open.
      work() {
        if (!inStudio()) return;
        if (g.home) commands.home();
        if (g.unwrapped) commands.next();
      },
      next() {
        if (tour && g.won) {
          const n = (g.level + 1) % levels.length, { money, delay } = g.state;
          if (!n) g.deals = [];
          g.starts = [];
          g.starts[n] = { money, delay: n ? delay : R.COST.startDelay };
          begin(n);
          return emit('level', { travel: n > 0 });
        }
        if (free) { if (!over()) return; if (g.won) g.deals[g.level] = undefined; if (tour) g.starts = []; begin(g.level); return emit('level'); }
        if (g.home) return commands.home();
        if (g.won && g.level < levels.length - 1 && !g.ducks && PT.throwView) return ducks();
        if (g.won && g.level < levels.length - 1) { settleUp(); begin(g.level + 1); return emit('level', { travel: true }); }
        if (g.won && !g.arrived) { g.arrived = true; return emit('arrived'); }
        if (g.arrived && !g.unwrapped) { g.unwrapped = true; g.opened++; takeSeat(); return emit('unwrap', { kind: PT.collection.kindAt(g.opened - 1), stays: g.opened <= holds() }); }
        if (!over()) return;
        g.starts = [];
        g.deals = [];
        g.log = [];
        g.hints = [];
        g.surveyed = false;
        begin(0);
        emit('level');
      },
      survey() { if (g.unwrapped && !g.surveyed) { g.surveyed = true; emit('survey'); } },
      hire() {
        if (earned() < PT.HIRE) return emit('nothing');
        spend(PT.HIRE);
        emit('hire');
      },
      decor(i) {
        const d = PT.DECOR[i], steps = d?.prices.length > 1, step = steps ? g.size : 0;
        if (!d || step >= d.prices.length) return;
        const fresh = steps || !(d.id in g.decor);
        if (fresh) {
          if (g.bankrupt || g.state.money < d.prices[step]) return emit('poor', { item: i });
          spend(d.prices[step]);
        }
        if (steps) g.size++;
        else {
          const out = !g.decor[d.id];
          if (out && d.group) for (const x of PT.DECOR) if (x.group === d.group && g.decor[x.id]) g.decor[x.id] = false;
          g.decor[d.id] = out;
        }
        emit('decor', { item: i, fresh });
      },
      fridge() { if (inStudio() && !g.friend && g.decor.fridge) emit('fridge'); },
      tape() { if (inStudio()) emit('tape'); },
      hear() { g.hear = !g.hear; emit('hear'); },
      // Buys the scale the first time, then chooses it.
      scale(i) {
        const s = PT.SCALES[i];
        if (g.friend) { if (s && i !== g.lent) { g.lent = i; emit('scale', { slot: i }); } return; }
        if (!s || i === g.scale) return;
        if (!g.owned[i]) {
          if (g.bankrupt || g.state.money < s.price) return emit('poor', { slot: i });
          spend(s.price);
          g.owned[i] = true;
        }
        g.scale = i;
        emit('scale', { slot: i });
      },
    };
    const IN_STUDIO = ['home', 'press', 'listen', 'push', 'next', 'level', 'tempo', 'scale', 'reset', 'swap', 'keyDown', 'keyUp', 'octave', 'band', 'friend', 'room', 'mode', 'hold', 'order', 'knob', 'survey', 'decor', 'fridge', 'tape', 'work', 'hear'];
    const WITH_DUCKS = ['throw', 'settle', 'next', 'level', 'tempo', 'scale', 'reset', 'hear'], AWAY = ['home', 'friend', 'room'];
    begin(0);
    return {
      state: g, levels, free, tour, sendable, isOpen, earned, kept, holds, others,
      scale: () => g.friend ? g.lent : g.scale, owns: i => g.friend || g.owned[i],
      on: fn => listeners.push(fn),
      send(command, slot, value) {
        if (free && (['home', 'friend', 'room', 'reset', 'decor'].includes(command) || (command === 'hire' && !tour))) return;
        if (!['keyDown', 'keyUp', 'tempo', 'band', 'hold', 'order', 'knob', 'tape'].includes(command)) letGo();
        if (g.ducks && AWAY.includes(command)) g.ducks = null;
        if (g.ducks && !WITH_DUCKS.includes(command)) return;
        // Any other command takes the game back from the creatures. A tap on a rack does only that.
        if (g.auto && !['auto', 'autoStep', 'tempo', 'scale'].includes(command)) {
          stopAuto();
          if (['press', 'stock', 'cancel'].includes(command)) return;
        }
        if (g.home && !IN_STUDIO.includes(command)) return; // the stage waits as it is
        commands[command](slot, value);
      },
      save: () => ({ v: 2, level: g.level, acts: g.acts, starts: g.starts, deals: g.deals, log: g.log, hints: g.hints, surveyed: g.surveyed, best: g.best, tempo: g.tempo, arrived: g.arrived, unwrapped: g.unwrapped, opened: g.opened, band: g.band, hear: g.hear, size: g.size, decor: { ...g.decor },
        scale: PT.SCALES[g.scale].id, owned: PT.SCALES.filter((_, i) => g.owned[i]).map(s => s.id) }),
      // Checks every saved action, so a save from changed levels stops at the first one that no longer fits.
      load(d) {
        if (d?.v !== 2 || !levels[d.level] || !Array.isArray(d.acts) || !Array.isArray(d.starts)) return;
        const num = Number.isFinite;
        g.starts = d.starts.map(x => x && num(x.money) && num(x.delay) ? { money: x.money, delay: x.delay } : undefined);
        // Saves from before the layouts keep the written one in every stage that was open.
        g.deals = levels.map((_, n) => Array.isArray(d.deals) ? (Number.isInteger(d.deals[n]) ? d.deals[n] : undefined) : n <= d.level || g.starts[n] ? 0 : undefined);
        g.log = Array.isArray(d.log) ? d.log : []; // score.js checks what is in it
        g.hints = levels.map((_, n) => Number.isInteger(d.hints?.[n]) && d.hints[n] > 0 ? d.hints[n] : 0);
        setTempo(d.tempo);
        g.hear = d.hear === true;
        g.best = num(d.best) ? d.best : null;
        if (Array.isArray(d.owned)) PT.SCALES.forEach((s, i) => { g.owned[i] = i === 0 || d.owned.includes(s.id); });
        g.scale = Math.max(0, PT.SCALES.findIndex((s, i) => s.id === d.scale && g.owned[i]));
        begin(d.level);
        const s = g.state, PRICES = [PT.HIRE, ...PT.SCALES.slice(1).map(x => x.price), ...PT.DECOR.flatMap(x => [...x.prices, ...x.was || []])], paid = p => PRICES.includes(p) && s.money >= p;
        for (const a of d.acts) {
          if (Array.isArray(a) && a[0] === 'help') { R.help(s); g.acts.push(a); continue; }
          if (Array.isArray(a) && a[0] === 'buy' && paid(a[1])) { R.buy(s, a[1]); g.acts.push(a); continue; }
          if (!R.canDo(s, a)) break;
          R[a[0]](s, a[1], a[2]);
          g.acts.push(a);
        }
        g.won = R.isWon(s);
        g.bankrupt = R.isBankrupt(s);
        g.opened = Number.isInteger(d.opened) && d.opened > 0 ? d.opened : 0;
        g.arrived = g.won && d.level === levels.length - 1 && d.arrived === true;
        g.unwrapped = g.arrived && d.unwrapped === true && g.opened > 0;
        g.surveyed = g.unwrapped && d.surveyed === true;
        g.band = d.band !== false;
        g.size = PT.collection.holds[d.size] ? d.size : 0;
        g.decor = {};
        for (const x of PT.DECOR) if (typeof d.decor?.[x.id] === 'boolean') g.decor[x.id] = d.decor[x.id] && !PT.DECOR.some(y => x.group && y.group === x.group && g.decor[y.id]);
        takeSeat();
      },
    };
  };
})(globalThis);
