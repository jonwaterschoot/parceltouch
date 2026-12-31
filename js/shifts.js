/* The day and night shift: the warehouse duel for two who are never there at the same time. js/duel.js knows how a duck flies.
   Green works days, Pink works nights. One visit: throw five ducks at the three cardboard copies that the other left behind,
   then stack your own side and leave yours. After three times each, most hits win, and the least delay when that is equal.

   A match is a seed and its visits: { seed, visits: [{ throws, stack }] }. Visit 0 is Green, who only stacks. In the last one Green only throws.
   throws: [wait, aim, force] each, where wait is how many steps the crane took first. stack: { x: a column per piece, at: a column per copy },
   counted from the own wall. The same match always goes the same way, so it can be shown again and checked.

   No browser calls and no clock. A change here, or to a flight in js/duel.js, changes matches in progress. */
(function (root) {
  const PT = root.PT = root.PT || {}, { rules, COLS, CELL, FLOOR, ROW, WAY } = PT.DUEL;
  const TURNS = 3, VISITS = 2 * TURNS + 1, DUCKS = 5, COPIES = 3;
  const ZONE = 21; // columns to stack in, from the own wall
  const WAIT = 900; // steps after which the crane and the lamps stand still, until the next throw
  // What everybody has to stack with, in the order of stack.x.
  const PIECES = [{ type: 'rack', w: 3, h: 7 }, { type: 'rack', w: 2, h: 6 }, { type: 'rack', w: 3, h: 5 }, { type: 'pallet', w: 2, h: 7 }, { type: 'pallet', w: 3, h: 4 }, { type: 'pallet', w: 2, h: 3 }];
  const who = n => n % 2, whole = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;

  function goodStack(s) {
    if (!s || !Array.isArray(s.x) || !Array.isArray(s.at) || s.x.length !== PIECES.length || s.at.length !== COPIES) return false;
    const taken = new Set();
    for (let i = 0; i < PIECES.length; i++) {
      if (!whole(s.x[i], ZONE - PIECES[i].w)) return false;
      for (let c = 0; c < PIECES[i].w; c++) { if (taken.has(s.x[i] + c)) return false; taken.add(s.x[i] + c); }
    }
    return s.at.every(c => whole(c, ZONE - 1)) && new Set(s.at).size === COPIES;
  }
  const goodThrow = t => Array.isArray(t) && t.length === 3 && whole(t[0], WAIT) && whole(t[1], 127) && whole(t[2], 127);
  // The pieces next to each other, as close as can be to where they are wanted.
  function fit(want) {
    const order = want.map((_, i) => i).sort((a, b) => want[a] + PIECES[a].w / 2 - want[b] - PIECES[b].w / 2 || a - b), x = [];
    let edge = 0;
    for (const i of order) { x[i] = Math.max(edge, Math.round(want[i])); edge = x[i] + PIECES[i].w; }
    edge = ZONE;
    for (const i of order.reverse()) { x[i] = Math.min(x[i], edge - PIECES[i].w); edge = x[i]; }
    return x;
  }
  const on = (x, c) => x.findIndex((v, i) => c >= v && c < v + PIECES[i].w); // the piece at a column, or -1
  // No two copies in one column: later ones step aside.
  function apart(at) {
    const out = [];
    for (const c of at) for (let d = 0; ; d++) { const free = [c + d, c - d].find(v => v >= 0 && v < ZONE && !out.includes(v)); if (free !== undefined) { out.push(free); break; } }
    return out;
  }
  // Moves one piece (0 to 5) or copy (6 to 8) to a column. Copies stay on the piece they stand on.
  function move(stack, i, to) {
    if (i >= PIECES.length) {
      const k = i - PIECES.length, c = Math.max(0, Math.min(ZONE - 1, Math.round(to)));
      const rest = apart([c, ...stack.at.filter((_, j) => j !== k)]);
      return { x: stack.x, at: stack.at.map((_, j) => j === k ? c : rest[j < k ? j + 1 : j]) };
    }
    const x = fit(stack.x.map((v, j) => j === i ? Math.max(0, Math.min(ZONE - PIECES[i].w, to)) : v));
    return { x, at: apart(stack.at.map(c => { const p = on(stack.x, c); return p < 0 ? c : c + x[p] - stack.x[p]; })) };
  }
  // Somewhere, for whoever does not want to stack. random: from PT.random().
  function shuffle(random) {
    const x = fit(PIECES.map(() => random() % (ZONE - 1))), at = [];
    while (at.length < COPIES) { const c = random() % ZONE; if (at.every(v => Math.abs(v - c) > 2)) at.push(c); }
    return { x, at };
  }

  // The warehouse in which visit n throws. Both have the same fan, pallet and parcels in the same turn, mirrored.
  function board(seed, n, stack) {
    const random = PT.random(seed + Math.imul(n + 1 >> 1, 7919) >>> 0), me = who(n), flip = me === 0; // flip: the other side stacks at the right wall
    const place = (x, w) => flip ? COLS - w - x : x; // from a column counted from the wall of who stacked
    const kind = () => 1 + random() % 4;
    const mine = random() % 5, high = 2 + random() % 6, wind = n < 3 ? 0 : (random() % 2 ? 1 : -1) * (1 + random() % 4);
    const make = ({ type, w, h }, x) => { const s = { x: place(x, w), w, type, rows: Array.from({ length: h }, (_, r) => Array.from({ length: w }, () => { const k = kind(); return type === 'rack' && random() % 100 < 14 && r < h - 1 ? 0 : k; })) }; return { ...s, full: rules.count(s) }; };
    const stacks = [make({ type: 'pallet', w: 3, h: high }, COLS - 3 - mine), ...PIECES.map((p, i) => make(p, stack.x[i]))].sort((a, b) => a.x - b.x);
    const spot = c => (place(c, 1) + 0.5) * CELL, copies = stack.at.map(spot), at = [];
    at[me] = spot(COLS - 2 - mine); at[1 - me] = copies[0]; at.push(...copies.slice(1));
    const g = { stacks, at, wind: wind * WAY[me], crew: at.map((_, i) => i === me ? me : 1 - me), down: at.map(() => false) };
    rules.above(g, random);
    return g;
  }

  // One visit's ducks, with the same commands and events as PT.createDuel. o.points and o.delay: from the visits before.
  // state.hold: the crane waits, while a server is asked. o.look: only to look at, while somebody stacks.
  function play(match, n, stack, o = {}) {
    const ears = [], me = who(n), log = [];
    const g = { ...board(match.seed, n, stack), shift: true, bot: !!o.bot, phase: o.look ? 'stack' : 'aim', round: n, turn: me, points: [...o.points || [0, 0]], delay: [...o.delay || [0, 0]], left: DUCKS, waited: 0, aims: [[72, 70], [72, 70]] };
    const emit = e => ears.forEach(fn => fn(e));
    function send(type, a, b) {
      if (type === 'pass') { if (g.phase === 'aim' && !g.hold && g.waited < WAIT) { g.waited++; rules.pass(g); } }
      else if (type === 'throw') {
        if (g.phase !== 'aim' || !whole(a, 127) || !whole(b, 127)) return;
        const f = rules.fly(g, me, a, b), hours = f.events.reduce((n, e) => n + (e.hours || 0), 0);
        log.push([g.waited, a, b]);
        g.aims[me] = [a, b]; g.left--;
        Object.assign(g, f.world);
        if (f.stuck) g.stuck = [...g.stuck, f.path.at(-1)[0]];
        g.delay[me] += hours;
        if (f.hit >= 0 && f.hit !== me) { g.points[me]++; g.down = g.down.map((d, i) => d || i === f.hit); }
        g.phase = 'fly';
        emit({ type: 'throw', who: me, aim: a, force: b, ...f, hours });
      } else if (type === 'settle' && g.phase === 'fly') {
        g.picked = false; g.waited = 0;
        const over = !g.left || g.down.filter(Boolean).length === COPIES;
        g.phase = over ? 'done' : 'aim';
        emit({ type: over ? 'done' : 'turn' });
      }
    }
    return { state: g, log, send, on: fn => ears.push(fn), fly: (a, f) => rules.fly(g, me, a, f), think: random => rules.think(g, log.length, random), look: () => rules.look(g), feet: i => rules.feet(g.stacks, g.at[i]) };
  }
  // Plays one throw of a list, without a picture.
  function again(p, [wait, a, f]) { while (p.state.waited < wait) p.send('pass'); p.send('throw', a, f); p.send('settle'); }

  // Visit k on tape: a picture for every step, so that it can be shown from any moment. o: as in play().
  // frames: what stands and hangs where, with duck [x, y, angle] or null. events: what to hear and what falls, at frame at.
  // ducks: the frame at which each throw begins, and if it hit.
  const LEAD = 45, TAIL = 40, TAIL_HIT = 80; // pictures before a throw, and after it
  function tape(match, k, o = {}) {
    const p = play(match, k, match.visits[k - 1].stack, o), g = p.state, frames = [], events = [], ducks = [];
    let flown = null, stacks = g.stacks, stuck = g.stuck, down = g.down, points = [...g.points], delay = [...g.delay], feet = g.at.map((_, i) => p.feet(i)), falls = feet.map(() => 0);
    p.on(e => { if (e.type === 'throw') flown = e; });
    const shot = (look, duck, more) => {
      g.at.forEach((x, i) => { const to = rules.feet(stacks, x); if (feet[i] < to) { falls[i] += 0.12; feet[i] = Math.min(to, feet[i] + falls[i]); } else falls[i] = 0; });
      frames.push({ look, stacks, stuck, down, points, delay, duck, feet: [...feet], n: ducks.length, ...more });
    };
    match.visits[k].throws.forEach(([wait, a, f]) => {
      ducks.push({ at: frames.length, hit: false });
      while (g.waited < wait - LEAD) p.send('pass'); // not all of a long wait
      for (let i = 0; i < LEAD; i++) { if (g.waited < wait) p.send('pass'); stacks = g.stacks; shot(p.look(), null, { aim: [a, f] }); }
      while (g.waited < wait) p.send('pass');
      p.send('throw', a, f);
      const start = frames.length, { path, scene, clear, hit } = flown, todo = [...flown.events].sort((a, b) => a.t - b.t);
      const end = Math.max(path.length, ...todo.map(e => e.t + 30)) + (hit >= 0 ? TAIL_HIT : TAIL);
      let angle = 0;
      for (let t = 0; t < end; t++) {
        const i = Math.min(t, path.length - 1);
        while (todo.length && todo[0].t <= t) {
          const e = todo.shift();
          events.push({ ...e, at: frames.length });
          if (e.stacks) stacks = e.stacks;
          if (e.type === 'stuck') stuck = [...stuck, e.x];
          if (e.hours) { delay = [...delay]; delay[g.turn] += e.hours; }
          if (e.type === 'hit') { down = g.down; points = [...g.points]; ducks.at(-1).hit = hit !== g.turn; }
        }
        const dx = i && t < path.length ? path[i][0] - path[i - 1][0] : 0;
        angle += i < clear ? dx * 0.02 : dx / 5;
        shot(scene[i], t >= path.length && (hit >= 0 || flown.stuck) ? null : [...path[i], angle], { start, path });
      }
      p.send('settle');
    });
    shot(p.look(), null);
    return { ...p, frames, events, ducks };
  }

  // The points and delay of the visits so far, or null when something in the match can not be.
  function result(match) {
    if (!match || !whole(match.seed, 2 ** 32 - 1) || !Array.isArray(match.visits) || match.visits.length > VISITS) return null;
    let points = [0, 0], delay = [0, 0];
    for (let n = 0; n < match.visits.length; n++) {
      const { throws, stack } = match.visits[n];
      if (n < VISITS - 1 ? !goodStack(stack) : stack) return null;
      if (!n) { if (throws?.length) return null; continue; }
      if (!Array.isArray(throws) || throws.length > DUCKS) return null;
      const p = play(match, n, match.visits[n - 1].stack, { points, delay });
      for (const t of throws) { if (p.state.phase !== 'aim' || !goodThrow(t)) return null; again(p, t); }
      if (p.state.phase !== 'done') return null;
      ({ points, delay } = p.state);
    }
    const over = match.visits.length === VISITS, [a, b] = points[0] !== points[1] ? [points[0], points[1]] : [-delay[0], -delay[1]];
    return { points, delay, over, winner: !over || a === b ? -1 : a > b ? 0 : 1 };
  }
  // The visit of the bot.
  function visit(match, random) {
    const n = match.visits.length, throws = [];
    if (n) { const p = play(match, n, match.visits[n - 1].stack); while (p.state.phase === 'aim') { const [a, f] = p.think(random), t = [random() % 200, a, f]; throws.push(t); again(p, t); } }
    return { throws, stack: n < VISITS - 1 ? shuffle(random) : undefined };
  }

  // As text for a link: bytes in the letters of base64url. The first one is the version of these rules.
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', VERSION = 1;
  function pack({ seed, visits }) {
    const b = [VERSION, seed >>> 24, seed >>> 16 & 255, seed >>> 8 & 255, seed & 255];
    visits.forEach(({ throws, stack }, n) => {
      if (n) b.push(throws.length, ...throws.flatMap(([w, a, f]) => [w >> 8, w & 255, a, f]));
      if (stack) b.push(...stack.x, ...stack.at);
    });
    let s = '';
    for (let i = 0; i < b.length; i += 3) { const v = b[i] << 16 | (b[i + 1] || 0) << 8 | (b[i + 2] || 0); for (let j = 0; j < Math.min(4, b.length - i + 1); j++) s += LETTERS[v >> 18 - 6 * j & 63]; }
    return s;
  }
  // The match in a text, or null. Somebody else may have written it, so everything is played again.
  function unpack(s) {
    if (typeof s !== 'string' || s.length > 400 || /[^\w-]/.test(s)) return null;
    const b = [];
    for (let i = 0; i < s.length; i += 4) { let v = 0; for (let j = 0; j < 4; j++) v = v << 6 | Math.max(0, LETTERS.indexOf(s[i + j] || 'A')); for (let j = 0; j < Math.min(4, s.length - i) - 1; j++) b.push(v >> 16 - 8 * j & 255); }
    let i = 0;
    const next = () => b[i++] ?? NaN;
    if (next() !== VERSION) return null;
    const match = { seed: (next() << 24 | next() << 16 | next() << 8 | next()) >>> 0, visits: [] };
    while (i < b.length && match.visits.length < VISITS) {
      const n = match.visits.length, count = n ? next() : 0;
      if (count > DUCKS) return null;
      const throws = Array.from({ length: count }, () => [next() << 8 | next(), next(), next()]);
      match.visits.push({ throws, stack: n < VISITS - 1 ? { x: PIECES.map(next), at: Array.from({ length: COPIES }, next) } : undefined });
    }
    return i === b.length && match.visits.length && result(match) ? match : null;
  }
  // The rectangle of a piece or a copy in the picture, for visit n that will throw at it.
  function frame(p, stack, n, i) {
    const flip = who(n) === 0, place = (x, w) => (flip ? COLS - w - x : x) * CELL;
    if (i < PIECES.length) { const { w, h } = PIECES[i]; return [place(stack.x[i], w), FLOOR - h * ROW, w * CELL, h * ROW]; }
    const x = place(stack.at[i - PIECES.length], 1), y = rules.feet(p.state.stacks, x + 1);
    return [x, y - PT.DUEL.TALL, CELL, PT.DUEL.TALL];
  }
  PT.SHIFTS = { TURNS, VISITS, DUCKS, COPIES, ZONE, WAIT, PIECES, VERSION, who, goodStack, goodThrow, move, shuffle, play, again, tape, result, visit, pack, unpack, frame };
})(globalThis);
