/* Bug hunt: one bug hides among features, and you hit the place where it is.
   A pull request (PR) has three commits. In the first two the places are left and right, with one creature on each side
   and then a crowd that looks the same, except for one small detail on the bug. In the third they are the pads P03 to P09.
   BUGS says how many finish a commit, and three commits fill a PR.
   Hitting a feature adds a bug to the commit and takes a point off, so a hunt gets longer but is never lost. Waiting too long costs nothing.
   Five PRs, one for each file, make a release. In the next release the crowds are larger.

   A hired developer can do a hunt instead: it hits every bug on the beat, and the PR is a donation. It gives no points,
   and ends with the event donated instead of merged, so it cannot count for the same title.

   part (0 to 2) plays only that commit, for the playground: it fills no PR, gives no points and never ends with merged.

   Commands: hit(place, real), beat, next, hire, pause, tempo(bpm). real: it came from a real Simple Touch.
   This is level 1. The files, and what tells a bug from a feature, are also those of level 2 and 3 in js/throw.js.
   No browser calls and no clock: whoever calls beat keeps the time.
   A hunt is its seed plus the list g.hits of [beat, place], so PT.replayHunt() can check it anywhere.
   A change to the random numbers or to show() breaks that check for hunts that were kept. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const BUGS = [4, 8, 8], COMMITS = BUGS.length, EXTRA = 4; // bugs per commit, and how many hit features can add to it
  // What can differ on the bug in a crowd: it looks the other way, misses a leg, has a sleepy eye, or an antenna without its tip.
  const TELLS = ['left', 'five', 'sleepy', 'bare'];
  const PADS = 7, LOOK = 2; // beats a developer needs to find a bug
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
  // A PR always gives at least 1.
  const TIMES = [[140, 2], [100, 1.5], [0, 1]];
  PT.huntTimes = tempo => TIMES.find(t => tempo >= t[0])[1];
  PT.huntPoints = (tempo, real, broken = 0) => Math.max(1, 4 * PT.huntTimes(tempo) + (real ? 1 : 0) - broken);

  // seed: a whole number, not 0. merged: how many PRs came before, which picks the file and the release.
  PT.createHunt = function (seed, merged = 0, part = -1) {
    const listeners = [];
    // out: the creatures in view, each with its place. types: the kind of head each place is for, empty in a crowd. tell: what differs on the bug of a crowd.
    const g = { merged: 0, points: 0, tempo: 72, seed: 0, file: 0, release: 0, phase: 'issue', paused: false, beat: 0, commit: 0, caught: 0, need: [], broken: 0, out: [], types: [], tell: '', hits: [], real: 0, slowest: 0, hired: false };
    let random, until, from, since; // the beats at which the creatures leave, at which the next ones may come, and at which these came
    const emit = (type, data) => listeners.forEach(fn => fn({ type, ...data }, g));
    const onPads = () => g.commit === COMMITS - 1;

    function begin(seed, merged) {
      random = PT.random(seed);
      until = from = 0;
      Object.assign(g, { merged, seed, file: merged % FILES.length, release: Math.floor(merged / FILES.length), phase: 'issue', paused: false, beat: 0, commit: Math.max(0, part), caught: 0, need: BUGS.map((n, c) => part < 0 || c === part ? n : 0), broken: 0, out: [], types: [], tell: '', hits: [], real: 0, hired: false });
    }
    const create = (place, bug) => ({ ...creature(random, FILES[g.file], g.types[place], bug), place, bug });
    // A crowd of the same creature. The issue of the file does not count here.
    function crowd(places, bug) {
      const { same, tell } = alike(random);
      g.tell = tell;
      return places.map((place, i) => ({ ...same, ...(i === bug ? { [tell]: !same[tell] } : {}), place, bug: i === bug }));
    }
    // Brings out one bug and its features.
    function show() {
      let places;
      g.tell = '';
      if (onPads()) {
        places = Array.from({ length: PADS }, (_, i) => i);
        for (let i = PADS - 1; i > 0; i--) { const j = random() % (i + 1); [places[i], places[j]] = [places[j], places[i]]; }
        g.types = places.map(() => random() % 4);
        places.length = Math.min(PADS, 4 + g.release);
      } else {
        const left = random() % 4, each = g.commit ? Math.min(4, 3 + g.release) : 1;
        g.types = g.commit ? [] : [left, (left + 1 + random() % 3) % 4]; // never the same on both sides
        places = Array.from({ length: each * 2 }, (_, i) => i % 2);
      }
      const bug = random() % places.length;
      g.out = g.commit === 1 ? crowd(places, bug) : places.map((place, i) => create(place, i === bug));
      since = g.beat;
      until = g.beat + [5, 10, 8][g.commit] + random() % 3;
      emit('show');
    }
    function strike(place, real) {
      const there = g.out.filter(c => c.place === place);
      if (!there.length) return emit('miss', { place });
      g.hits.push([g.beat, place]);
      if (real) g.real++;
      g.out = [];
      const bug = there.find(c => c.bug);
      from = g.beat + (bug ? 1 : 2); // a wrong hit leaves time to see it
      if (bug) g.caught++; else { g.broken++; g.need[g.commit] = Math.min(BUGS[g.commit] + EXTRA, g.need[g.commit] + 1); }
      emit(bug ? 'squash' : 'break', { place, kind: (bug || there[0]).kind });
      if (g.caught < g.need[g.commit]) return;
      if (onPads() || part >= 0) { g.phase = 'ready'; return emit('ready'); }
      g.commit++;
      g.caught = 0;
      from = g.beat + 3; // a moment to see the new places
      emit('commit');
    }
    const commands = {
      beat() {
        if (g.phase !== 'hunt' || g.paused) return;
        g.beat++;
        if (g.out.length && until <= g.beat) { g.out = []; from = g.beat + 1; emit('gone'); }
        if (!g.out.length && from <= g.beat) show();
        else if (g.hired && g.out.length && g.beat >= since + LOOK) strike(g.out.find(c => c.bug).place);
        emit('beat');
      },
      hit(place, real) { if (g.phase === 'hunt' && !g.paused && !g.hired) strike(place, real); },
      // Start the hunt with a developer. Whoever calls this has seen to the pay.
      hire() { if (g.phase === 'issue' && part < 0) { g.hired = true; commands.next(); } },
      // Start the hunt, submit the PR, or open the next issue.
      next() {
        if (g.paused) return commands.pause();
        if (g.phase === 'issue') { g.phase = 'hunt'; g.slowest = g.tempo; return emit('start'); }
        if (g.phase === 'ready' && part >= 0) { begin(random(), random() % FILES.length); return emit('issue'); }
        if (g.phase === 'ready') {
          if (g.hired) { g.phase = 'merged'; g.merged++; return emit('donated'); }
          const { real, points } = result();
          g.phase = 'merged';
          g.points += points;
          emit('merged', { points, real, pr: { seed: g.seed, merged: g.merged++, hits: g.hits, tempo: g.slowest, real } });
        } else if (g.phase === 'merged') { begin(random(), g.merged); emit('issue'); }
      },
      pause() { if (g.phase === 'hunt') { g.paused = !g.paused; emit('pause'); } },
      tempo(bpm) { g.tempo = bpm; if (g.phase === 'hunt') g.slowest = Math.min(g.slowest, bpm); },
    };
    // real: most hits came from a real board, so one tap on the screen does no harm.
    function result() { const real = g.real * 2 > g.hits.length; return { real, points: PT.huntPoints(g.slowest, real, g.broken) }; }
    begin(seed, merged);
    return { state: g, onPads, result, on: fn => listeners.push(fn), send(command, a, b) { commands[command](a, b); } };
  };

  // Whether these hits fill a PR: false, or { broken }, the features that were hit. merged: how many PRs came before it.
  PT.replayHunt = function (seed, merged, hits) {
    const h = PT.createHunt(seed, merged), g = h.state;
    h.send('next');
    for (const [beat, place] of hits) {
      if (!Number.isInteger(beat) || beat < g.beat || beat > 1e5 || g.phase !== 'hunt') return false;
      while (g.beat < beat) h.send('beat');
      const before = g.hits.length;
      h.send('hit', place);
      if (g.hits.length === before) return false; // nothing was there
    }
    return g.phase === 'ready' && { broken: g.broken };
  };
  Object.assign(PT, { FILES, BUGS, creature, alike });
})(globalThis);
