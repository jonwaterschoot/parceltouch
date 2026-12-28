/* Bug hunt: bugs and features pop out of eight lines of code, and only the bugs may be squashed. There are two ways to play.
   Lines: they come out of any line, and hit(line) takes the line, 0 to 7.
   Pairs: one line at a time, with a bug and a feature side by side. hit(0) is the left one, hit(1) the right one.
   Commands: hit(place), beat, next, pause, pairs(on). That last one starts the issue again. No browser calls and no clock: whoever calls beat keeps the time.

   Every file has an issue that tells bugs from features. Eight bugs make a pull request (PR). A squashed feature
   is one more bug to catch, so a hunt gets longer but is never lost. A bug that crawls back costs nothing.

   A hunt is its seed plus the list g.hits of [beat, place], so PT.replayHunt() can check it anywhere.
   A change to the random numbers or to pop() and popPair() breaks that check for hunts that were kept. */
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
  PT.createHunt = function (seed, merged = 0, pairs = false) {
    const listeners = [];
    const g = { merged: 0, seed: 0, file: 0, pairs, phase: 'issue', paused: false, beat: 0, lines: [], types: [], caught: 0, need: BUGS, broken: 0, hits: [] };
    // g.lines: who is out, by place. rest: the beat from which a place can be used again.
    let random, rest, wanted = pairs;
    const emit = (type, data) => listeners.forEach(fn => fn({ type, ...data }, g));
    const chance = n => random() % n === 0;

    function begin(seed, merged) {
      random = PT.random(seed);
      Object.assign(g, { merged, seed, file: merged % FILES.length, pairs: wanted, phase: 'issue', paused: false, beat: 0, lines: new Array(wanted ? 2 : LINES).fill(null), caught: 0, need: BUGS, broken: 0, hits: [] });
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
      const line = free[random() % free.length];
      // There is always a bug to look for.
      const want = !g.lines.some(c => c?.bug) || chance(2);
      g.lines[line] = { ...create(want, g.types[line]), until: g.beat + STAY + random() % 3 };
      emit('pop', { line });
    }
    function popPair() {
      if (g.lines.some(Boolean) || rest[0] > g.beat) return;
      const left = chance(2), until = g.beat + STAY + random() % 3, type = g.types[row()];
      g.lines = [left, !left].map(bug => ({ ...create(bug, type), until }));
      emit('pop', { line: 0 });
      emit('pop', { line: 1 });
    }
    // The line where the next pair comes out. Extra bugs start at the top again.
    const row = () => g.caught % LINES;
    function create(want, type) {
      const file = FILES[g.file];
      let c;
      do {
        c = { kind: random() % 4, antennae: chance(2), one: chance(2), five: chance(2) };
        for (const x of file.plain) c[x] = false;
      } while (file.bug(c, type) !== want);
      return { ...c, bug: want };
    }
    const commands = {
      beat() {
        if (g.phase !== 'hunt' || g.paused) return;
        g.beat++;
        g.lines.forEach((c, i) => { if (c && c.until <= g.beat) { g.lines[i] = null; rest[i] = g.beat + 1; emit('gone', { line: i, was: c }); } });
        if (g.pairs) popPair(); else pop();
        emit('beat');
      },
      hit(i) {
        if (g.phase !== 'hunt' || g.paused || !(i in g.lines)) return;
        const c = g.lines[i];
        if (!c) return emit('miss', { line: i });
        g.hits.push([g.beat, i]);
        g.lines[i] = null;
        rest[i] = g.beat + 2;
        const other = g.pairs ? g.lines[1 - i] : null, at = row();
        if (g.pairs) { g.lines.fill(null); rest.fill(g.beat + 1); }
        if (c.bug) g.caught++; else { g.broken++; g.need = Math.min(MOST, g.need + 1); }
        emit(c.bug ? 'squash' : 'break', { line: i, was: c, other, row: at });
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
      pairs(on) { wanted = !!on; if (wanted !== g.pairs && (g.phase === 'issue' || g.phase === 'hunt')) { begin(g.seed, g.merged); emit('issue'); } },
      pause() { if (g.phase === 'hunt') { g.paused = !g.paused; emit('pause'); } },
    };
    begin(seed, merged);
    return { state: g, row, on: fn => listeners.push(fn), send(command, line) { commands[command](line); } };
  };

  // Whether these hits fill a PR. merged: how many came before it.
  PT.replayHunt = function (seed, merged, hits, pairs = false) {
    const h = PT.createHunt(seed, merged, pairs), g = h.state;
    h.send('next');
    for (const [beat, line] of hits) {
      if (!Number.isInteger(beat) || beat < g.beat || beat > 1e5 || g.phase !== 'hunt') return false;
      while (g.beat < beat) h.send('beat');
      const before = g.hits.length;
      h.send('hit', line);
      if (g.hits.length === before) return false; // nothing was there
    }
    return g.phase === 'ready';
  };
  PT.FILES = FILES;
})(globalThis);
