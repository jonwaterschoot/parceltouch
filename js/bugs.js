/* Bug hunt: eight lines of code, one per pad. Bugs and features pop out of them, and only the bugs may be squashed.
   Commands: hit(line), beat, next, pause. No browser calls and no clock: whoever calls beat keeps the time.

   Every file has an issue that tells bugs from features. Eight bugs make a pull request (PR). A squashed feature
   is one more bug to catch, so a hunt gets longer but is never lost. A bug that crawls back costs nothing.

   A hunt is its seed plus the list g.hits of [beat, line], so PT.replayHunt() can check it anywhere.
   A change to the random numbers or to pop() breaks that check for hunts that were kept. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const LINES = 8, BUGS = 8, MOST = 16; // MOST: features stop adding bugs there
  const STAY = 5; // beats, plus 0 to 2
  // bug: whether a creature on a line is one. It has a kind (0 to 3), antennae, one (eye) and five (legs).
  // plain: what never shows up in this file, so an issue only gets as hard as it reads.
  const FILES = [
    { name: 'unpack.js', issue: 'Bugs have antennae', more: 'Features do not. Squash the bugs, leave the features.', bug: c => c.antennae, plain: ['one', 'five'] },
    { name: 'label.js', issue: 'Bugs have one eye', more: 'Antennae mean nothing here. Some features just like them.', bug: c => c.one, plain: ['five'] },
    { name: 'sort.js', issue: 'Bugs sit on the wrong line', more: 'Every line is for one kind of head. Any other head there is a bug.', bug: (c, type) => c.kind !== type, plain: ['five'], typed: true },
    { name: 'deliver.js', issue: 'Bugs have five legs', more: 'Features have six. Look for the gap.', bug: c => c.five, plain: [] },
    { name: 'arrive.js', issue: 'Bugs have antennae and one eye', more: 'Both together. With only one of the two, it is a feature.', bug: c => c.antennae && c.one, plain: ['five'] },
  ];

  // seed: a whole number, not 0. merged: how many PRs came before, which picks the file.
  PT.createHunt = function (seed, merged = 0) {
    const listeners = [];
    const g = { merged: 0, seed: 0, file: 0, phase: 'issue', paused: false, beat: 0, lines: [], types: [], caught: 0, need: BUGS, broken: 0, hits: [] };
    let random, rest; // rest: the beat from which a line can be used again
    const emit = (type, data) => listeners.forEach(fn => fn({ type, ...data }, g));
    const chance = n => random() % n === 0;

    function begin(seed, merged) {
      random = PT.random(seed);
      Object.assign(g, { merged, seed, file: merged % FILES.length, phase: 'issue', paused: false, beat: 0, lines: new Array(LINES).fill(null), caught: 0, need: BUGS, broken: 0, hits: [] });
      rest = new Array(LINES).fill(0);
      // Each kind has two lines, in any order.
      g.types = Array.from({ length: LINES }, (_, i) => i % 4);
      for (let i = LINES - 1; i > 0; i--) { const j = random() % (i + 1); [g.types[i], g.types[j]] = [g.types[j], g.types[i]]; }
    }
    // How many may be out at once: two in the first files, four later on.
    const busy = () => Math.min(4, 2 + (g.merged >> 1));

    function pop() {
      const free = g.lines.map((x, i) => i).filter(i => !g.lines[i] && rest[i] <= g.beat);
      if (!free.length || g.lines.filter(Boolean).length >= busy()) return;
      const line = free[random() % free.length], file = FILES[g.file];
      // There is always a bug to look for.
      const want = !g.lines.some(c => c?.bug) || chance(2);
      let c;
      do {
        c = { kind: random() % 4, antennae: chance(2), one: chance(2), five: chance(2) };
        for (const x of file.plain) c[x] = false;
      } while (file.bug(c, g.types[line]) !== want);
      g.lines[line] = { ...c, bug: want, until: g.beat + STAY + random() % 3 };
      emit('pop', { line });
    }
    const commands = {
      beat() {
        if (g.phase !== 'hunt' || g.paused) return;
        g.beat++;
        g.lines.forEach((c, i) => { if (c && c.until <= g.beat) { g.lines[i] = null; rest[i] = g.beat + 1; emit('gone', { line: i, was: c }); } });
        pop();
        emit('beat');
      },
      hit(i) {
        if (g.phase !== 'hunt' || g.paused || !(i in g.lines)) return;
        const c = g.lines[i];
        if (!c) return emit('miss', { line: i });
        g.hits.push([g.beat, i]);
        g.lines[i] = null;
        rest[i] = g.beat + 2;
        if (c.bug) g.caught++; else { g.broken++; g.need = Math.min(MOST, g.need + 1); }
        emit(c.bug ? 'squash' : 'break', { line: i, was: c });
        if (g.caught < g.need) return;
        g.phase = 'ready';
        g.lines.fill(null);
        emit('ready');
      },
      // Start the hunt, submit the PR, or open the next issue.
      next() {
        if (g.paused) return commands.pause();
        if (g.phase === 'issue') { g.phase = 'hunt'; return emit('start'); }
        if (g.phase === 'ready') { g.phase = 'merged'; g.merged++; return emit('merged'); }
        if (g.phase === 'merged') { begin(random(), g.merged); emit('issue'); }
      },
      pause() { if (g.phase === 'hunt') { g.paused = !g.paused; emit('pause'); } },
    };
    begin(seed, merged);
    return { state: g, on: fn => listeners.push(fn), send(command, line) { commands[command](line); } };
  };

  // Whether these hits fill a PR. merged: how many came before it.
  PT.replayHunt = function (seed, merged, hits) {
    const h = PT.createHunt(seed, merged), g = h.state;
    h.send('next');
    for (const [beat, line] of hits) {
      if (!Number.isInteger(beat) || beat < g.beat || beat > 1e5) return false;
      while (g.beat < beat) h.send('beat');
      const before = g.hits.length;
      h.send('hit', line);
      if (g.hits.length === before) return false; // nothing was there
    }
    return g.phase === 'ready';
  };
  PT.FILES = FILES;
})(globalThis);
