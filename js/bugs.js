/* Bug hunt: one bug hides among features, and you hit the place where it is.
   A pull request (PR) has four commits, each a kind of play of its own, in the order of KINDS:
   sides: the places are left and right, with one creature on each. throw: the owl throws rubber ducks at the bug, see js/throw.js.
   crowd: left and right again, but everything looks the same, except for one small detail on the bug. pads: the places are P03 to P09.
   BUGS says how many finish a commit.
   Hitting a feature adds a bug to the commit and takes a point off, so a hunt gets longer but is never lost. A duck that misses costs nothing.
   The creatures stay for a number of beats, g.stay, and leave at g.until. The time gets shorter within a commit and with each release: see stay().
   A bug that got away counts in g.away, and another one comes. g.took has the beats that each caught bug was in view.
   While ducks fly there is no time limit.
   Five PRs, one for each file, make a release. In the next release the crowds are larger, and the ducks fly in the wind.

   A hired developer can do a hunt instead: it hits every bug on the beat, and the PR is a donation. It gives no points,
   and ends with the event donated instead of merged, so it cannot count for the same title.

   part (0 to 3) plays only that commit, for the playground: it fills no PR, gives no points and never ends with merged.
   windy: whether the ducks of such a part fly in the wind. few: how many bugs it has, or ALONE.
   The parcel game has such a part between its stages.

   Commands: hit(place, real), throw(aim, force, real), settle, beat, next, hire, pause, tempo(bpm). real: it came from a real Simple Touch.
   After a duck hits the bug the view stays until settle, so that the page can show the duck first. The beats do not count while ducks fly.
   No browser calls and no clock: whoever calls beat keeps the time.
   A hunt is its seed plus the list g.hits of [beat, place] and, for a duck, [beat, aim, force], so PT.replayHunt() can check it anywhere.
   timed false plays by the rules up to version 0.6.0, for pull requests that waited in a browser since then: their creatures stay as long as in STAYED.
   A change to the random numbers, to stay(), to show() or to js/throw.js breaks that check for hunts that were kept. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const KINDS = ['sides', 'throw', 'crowd', 'pads'], BUGS = [4, 4, 6, 6], COMMITS = BUGS.length;
  const ALONE = [4, 8, 8, 8], EXTRA = 4; // bugs in a part by itself, and how many hit features can add to a commit
  const FIRSTS = 3; // bugs hit with the first duck, for the extra point
  const STAY = { sides: 6, crowd: 12, pads: 9 }, LEAST = 4; // beats that the first creatures of a commit stay, and the least for any. Up to 2 more by chance
  const STAYED = { sides: 5, crowd: 10, pads: 8 };
  // What can differ on the bug in a crowd: it looks the other way, misses a leg, has a sleepy eye, or an antenna without its tip.
  const TELLS = ['left', 'five', 'sleepy', 'bare'];
  const PADS = 7, LOOK = 2, AIM = 3; // beats a developer needs to find a bug, and to aim a duck
  const whole = n => Number.isInteger(n) && n >= 0 && n < 128; // the aim and the force, as a fader sends them
  // bug: whether a creature on a place is one. It has a kind (0 to 3), antennae, one (eye) and five (legs).
  // plain: what never shows up in this file, so an issue only gets as hard as it reads.
  const FILES = [
    { name: 'unpack.js', issue: 'Bugs have antennae', more: 'Features do not. Hit the bug, leave the features.', bug: c => c.antennae, plain: ['one', 'five'] },
    { name: 'label.js', issue: 'Bugs have one eye', more: 'Antennae mean nothing here. Some features just like them.', bug: c => c.one, plain: ['five'] },
    { name: 'sort.js', issue: 'Bugs sit in the wrong place', more: 'Every place is for one kind of head. Any other head there is a bug.', bug: (c, type) => c.kind !== type, plain: ['five'], typed: true },
    { name: 'deliver.js', issue: 'Bugs have five legs', more: 'Features have six. Look for the gap.', bug: c => c.five, plain: [] },
    { name: 'arrive.js', issue: 'Bugs have antennae and one eye', more: 'Both together. With only one of the two, it is a feature.', bug: c => c.antennae && c.one, plain: ['five'] },
  ];
  // A creature that is a bug in this file, or a feature. type: the kind of head its place is for.
  function creature(random, file, type, bug) {
    const chance = n => random() % n === 0;
    let c;
    do {
      c = { kind: random() % 4, antennae: chance(2), one: chance(2), five: chance(2) };
      for (const x of file.plain) c[x] = false;
    } while (file.bug(c, type) !== bug);
    return c;
  }
  // What all creatures in a crowd look like, and what differs on the bug.
  function alike(random) {
    const chance = n => random() % n === 0;
    const same = { kind: random() % 4, antennae: chance(2), one: chance(2), five: false, left: chance(2), sleepy: false, bare: false };
    return { same, tell: TELLS[random() % (same.antennae ? 4 : 3)] };
  }
  // Points for a PR. A higher tempo gives more, and the slowest one of the hunt counts. broken: features that were hit.
  // firsts: bugs hit with the first duck. A PR always gives at least 1.
  const TIMES = [[140, 2], [100, 1.5], [0, 1]];
  PT.huntTimes = tempo => TIMES.find(t => tempo >= t[0])[1];
  PT.huntPoints = (tempo, real, broken = 0, firsts = 0) => Math.max(1, 4 * PT.huntTimes(tempo) + (real ? 1 : 0) + PT.sharp(firsts) - broken);
  PT.sharp = firsts => firsts >= FIRSTS ? 1 : 0;

  // seed: a whole number, not 0. merged: how many PRs came before, which picks the file and the release.
  PT.createHunt = function (seed, merged = 0, part = -1, windy = false, few = 0, timed = true) {
    const listeners = [];
    // out: the creatures in view, each with its place. types: the kind of head each place is for, empty in a crowd. tell: what differs on the bug of a crowd.
    // For the ducks: wind, guide (ticks of the guide line), tries (thrown in this view), firsts (bugs hit with the first one),
    // ducks (thrown in this hunt), and due: the bug is gone, and the next view waits for settle.
    const g = { merged: 0, points: 0, tempo: 72, seed: 0, file: 0, release: 0, phase: 'issue', paused: false, beat: 0, commit: 0, caught: 0, need: [], broken: 0, out: [], types: [], tell: '', hits: [], real: 0, slowest: 0, hired: false, wind: 0, guide: 0, tries: 0, firsts: 0, ducks: 0, due: false, stay: 0, until: 0, away: 0, took: [] };
    let best = null, looked = 0; // a throw that hits the bug alone, and the beats a developer has aimed
    let random, from, since; // the beats at which the next creatures may come, and at which these came
    const emit = (type, data) => listeners.forEach(fn => fn({ type, ...data }, g));
    const kind = () => KINDS[g.commit], onPads = () => kind() === 'pads', need = c => part < 0 ? BUGS[c] : c === part ? few || ALONE[c] : 0;

    function begin(seed, merged) {
      random = PT.random(seed);
      from = 0;
      Object.assign(g, { merged, seed, file: merged % FILES.length, release: Math.floor(merged / FILES.length), phase: 'issue', paused: false, beat: 0, commit: Math.max(0, part), caught: 0, need: BUGS.map((_, c) => need(c)), broken: 0, out: [], types: [], tell: '', hits: [], real: 0, hired: false, wind: 0, guide: 0, tries: 0, firsts: 0, ducks: 0, due: false, stay: 0, until: 0, away: 0, took: [] });
    }
    const create = (place, bug) => ({ ...creature(random, FILES[g.file], g.types[place], bug), place, bug });
    // A crowd of the same creature. The issue of the file does not count here.
    function crowd(places, bug) {
      const { same, tell } = alike(random);
      g.tell = tell;
      return places.map((place, i) => ({ ...same, ...(i === bug ? { [tell]: !same[tell] } : {}), place, bug: i === bug }));
    }
    // How many beats the creatures stay: a third less at the end of a commit, and a beat less for each of the first two releases.
    function stay(chance) {
      if (!timed) return STAYED[kind()] + chance;
      return Math.max(LEAST, STAY[kind()] + chance - Math.round(STAY[kind()] / 3 * g.caught / need(g.commit)) - Math.min(2, g.release));
    }
    // Brings out one bug and its features.
    function show() {
      if (kind() === 'throw') return aimed();
      let places;
      g.tell = '';
      if (onPads()) {
        places = Array.from({ length: PADS }, (_, i) => i);
        for (let i = PADS - 1; i > 0; i--) { const j = random() % (i + 1); [places[i], places[j]] = [places[j], places[i]]; }
        g.types = places.map(() => random() % 4);
        places.length = Math.min(PADS, 4 + g.release);
      } else {
        const left = random() % 4, many = kind() === 'crowd', each = many ? Math.min(4, 3 + g.release) : 1;
        g.types = many ? [] : [left, (left + 1 + random() % 3) % 4]; // never the same on both sides
        places = Array.from({ length: each * 2 }, (_, i) => i % 2);
      }
      const bug = random() % places.length;
      g.out = kind() === 'crowd' ? crowd(places, bug) : places.map((place, i) => create(place, i === bug));
      since = g.beat;
      g.stay = stay(random() % 3);
      g.until = g.beat + g.stay;
      emit('show');
    }
    // The same for the ducks, with boxes under them. The views get harder within the commit: see throwView().
    function aimed() {
      const { best: b, ...view } = PT.throwView(random, { file: FILES[g.file], step: Math.floor(4 * g.caught / need(g.commit)), release: g.release, windy: part < 0 ? g.release > 0 : windy });
      best = b;
      Object.assign(g, view, { tries: 0, stay: 0 });
      looked = 0;
      emit('show');
    }
    function more(n) { g.broken += n; g.need[g.commit] = Math.min(need(g.commit) + EXTRA, g.need[g.commit] + n); }
    function toss(aim, force, real) {
      const { path, events, clear } = PT.fly(g, aim, force), hurt = events.filter(e => e.type === 'feature').length, bug = events.some(e => e.type === 'bug');
      g.hits.push([g.beat, aim, force]);
      g.tries++;
      g.ducks++;
      if (real) g.real++;
      more(hurt);
      if (bug) { g.caught++; g.due = true; if (g.tries === 1 && !hurt) g.firsts++; }
      emit('throw', { aim, force, path, events, clear, bug, hurt });
    }
    // After a caught bug: whether the commit or the PR is done.
    function done() {
      if (g.caught < g.need[g.commit]) return false;
      g.out = [];
      if (g.commit === COMMITS - 1 || part >= 0) { g.phase = 'ready'; emit('ready'); return true; }
      g.commit++;
      g.caught = 0;
      g.types = [];
      g.tell = '';
      from = g.beat + 3; // a moment to see the new places
      emit('commit');
      if (kind() === 'throw') show();
      return true;
    }
    function strike(place, real) {
      const there = g.out.filter(c => c.place === place);
      if (!there.length) return emit('miss', { place });
      g.hits.push([g.beat, place]);
      if (real) g.real++;
      g.out = [];
      const bug = there.find(c => c.bug);
      from = g.beat + (bug ? 1 : 2); // a wrong hit leaves time to see it
      if (bug) { g.caught++; g.took.push(g.beat - since); } else more(1);
      emit(bug ? 'squash' : 'break', { place, kind: (bug || there[0]).kind });
      done();
    }
    const commands = {
      beat() {
        if (g.phase !== 'hunt' || g.paused) return;
        if (kind() === 'throw') { if (g.hired && !g.due && ++looked >= AIM) toss(...best); return; }
        g.beat++;
        if (g.out.length && g.until <= g.beat) { g.out = []; g.away++; from = g.beat + 1; emit('gone'); }
        if (!g.out.length && from <= g.beat) show();
        else if (g.hired && g.out.length && g.beat >= since + LOOK) strike(g.out.find(c => c.bug).place);
        emit('beat');
      },
      hit(place, real) { if (g.phase === 'hunt' && kind() !== 'throw' && !g.paused && !g.hired) strike(place, real); },
      throw(aim, force, real) { if (g.phase === 'hunt' && kind() === 'throw' && !g.due && !g.paused && !g.hired && whole(aim) && whole(force)) toss(aim, force, real); },
      // The duck has settled where the bug was: on to the next view, commit or the end.
      settle() { if (g.due) { g.due = false; if (!done()) show(); } },
      // Start the hunt with a developer. Whoever calls this has seen to the pay.
      hire() { if (g.phase === 'issue' && part < 0) { g.hired = true; commands.next(); } },
      // Start the hunt, submit the PR, or open the next issue.
      next() {
        if (g.paused) return commands.pause();
        if (g.phase === 'issue') { g.phase = 'hunt'; g.slowest = g.tempo; if (kind() === 'throw') show(); return emit('start'); }
        if (g.phase === 'ready' && part >= 0) { begin(random(), random() % FILES.length); return emit('issue'); }
        if (g.phase === 'ready') {
          if (g.hired) { g.phase = 'merged'; g.merged++; return emit('donated'); }
          const { real, points } = result();
          g.phase = 'merged';
          g.points += points;
          emit('merged', { points, real, pr: { seed: g.seed, merged: g.merged++, hits: g.hits, tempo: g.slowest, real, timed: true } });
        } else if (g.phase === 'merged') { begin(random(), g.merged); emit('issue'); }
      },
      pause() { if (g.phase === 'hunt') { g.paused = !g.paused; emit('pause'); } },
      tempo(bpm) { g.tempo = bpm; if (g.phase === 'hunt') g.slowest = Math.min(g.slowest, bpm); },
    };
    // real: most hits came from a real board, so one tap on the screen does no harm.
    function result() { const real = g.real * 2 > g.hits.length; return { real, points: PT.huntPoints(g.slowest, real, g.broken, g.firsts) }; }
    begin(seed, merged);
    return { state: g, kind, onPads, result, best: () => best, fly: (aim, force) => PT.fly(g, aim, force), on: fn => listeners.push(fn), send(command, ...a) { commands[command](...a); } };
  };

  // Whether these hits and throws fill a PR: false, or { broken, firsts } for PT.huntPoints(), and away and took. merged: how many PRs came before it.
  // timed: false for a PR without that mark, from version 0.6.0 or older.
  PT.replayHunt = function (seed, merged, hits, timed = true) {
    const h = PT.createHunt(seed, merged, -1, false, 0, timed), g = h.state;
    h.send('next');
    for (const [beat, a, force] of hits) {
      h.send('settle'); // the page does it before the next one can come
      if (!Number.isInteger(beat) || beat < g.beat || beat > 1e5 || g.phase !== 'hunt') return false;
      while (g.beat < beat && h.kind() !== 'throw') h.send('beat');
      const before = g.hits.length;
      if (h.kind() !== 'throw') h.send('hit', a); else if (g.beat === beat) h.send('throw', a, force);
      if (g.hits.length === before) return false; // nothing was there, or not a throw
    }
    h.send('settle');
    return g.phase === 'ready' && { broken: g.broken, firsts: g.firsts, away: g.away, took: g.took };
  };
  Object.assign(PT, { FILES, LOOK, BUGS, ALONE, creature, alike });
})(globalThis);
