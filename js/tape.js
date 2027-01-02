/* The tape recorder in both studios. It records what this page plays, the sound input too, and keeps it in memory
   until the page closes. Nothing is sent anywhere: Save makes a WAV file, and the WAV Builder gets it through the storage of this browser. js/studio.js draws the recorder.
   Record goes on where the tape stopped, so nothing is ever recorded over. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const $ = id => document.getElementById(id);
  const LENGTH = 240; // seconds on a tape. Chrome on Android shares files up to 50 MB, and this stays below that
  const SIZE = 4096; // frames in a piece
  const FADE = 240; // frames, so that a start or stop in the middle of a note does not click

  // Runs on the audio thread. It is sent there as text, so it can use nothing from this file.
  function worklet(size) {
    registerProcessor('parceltouch-tape', class extends AudioWorkletProcessor {
      constructor() {
        super();
        this.on = false;
        this.fresh();
        this.port.onmessage = ({ data }) => {
          this.on = data === 'start';
          if (this.on) return;
          this.hand();
          this.port.postMessage('end');
        };
      }
      fresh() { this.piece = new Int16Array(size * 2); this.n = 0; }
      hand() {
        if (this.n) { const piece = this.piece.slice(0, this.n); this.port.postMessage(piece, [piece.buffer]); }
        this.fresh();
      }
      process([[left, right = left]]) {
        if (!this.on || !left) return true;
        for (let i = 0; i < left.length; i++) {
          this.piece[this.n++] = Math.max(-1, Math.min(1, left[i])) * 32767;
          this.piece[this.n++] = Math.max(-1, Math.min(1, right[i])) * 32767;
          if (this.n === size * 2) this.hand();
        }
        return true;
      }
    });
  }

  // pieces: Int16Arrays with left and right in turn. Returns a 16-bit stereo WAV file.
  PT.wav = function (pieces, rate) {
    const bytes = pieces.reduce((n, p) => n + p.byteLength, 0), head = new DataView(new ArrayBuffer(44));
    const text = (at, s) => [...s].forEach((c, i) => head.setUint8(at + i, c.charCodeAt(0)));
    text(0, 'RIFF'); head.setUint32(4, 36 + bytes, true); text(8, 'WAVEfmt ');
    head.setUint32(16, 16, true); head.setUint16(20, 1, true); head.setUint16(22, 2, true);
    head.setUint32(24, rate, true); head.setUint32(28, rate * 4, true); head.setUint16(32, 4, true); head.setUint16(34, 16, true);
    text(36, 'data'); head.setUint32(40, bytes, true);
    return new Blob([head, ...pieces], { type: 'audio/wav' });
  };
  // Makes the first or last frames of a piece rise from or fall to silence.
  PT.fadeTape = function (piece, out) {
    const frames = piece.length / 2, n = Math.min(FADE, frames);
    for (let i = 0; i < n; i++) { const at = (out ? frames - 1 - i : i) * 2; piece[at] *= i / n; piece[at + 1] *= i / n; }
  };

  // Part of a tape as new pieces, all numbers in frames. The tape itself stays as it is, and only what fades is copied.
  PT.cutTape = function (pieces, from, to, fadeIn = 0, fadeOut = 0) {
    const long = to - from, squeeze = Math.min(1, long / Math.max(1, fadeIn + fadeOut)), rise = Math.floor(fadeIn * squeeze), fall = Math.floor(fadeOut * squeeze), made = [];
    let start = 0;
    for (const p of pieces) {
      const n = p.length / 2, a = Math.max(from - start, 0), b = Math.min(to - start, n), at = start + a - from;
      start += n;
      if (a >= b) continue;
      let part = p.subarray(a * 2, b * 2);
      if (at < rise || at + b - a > long - fall) {
        part = part.slice();
        for (let i = 0; i < b - a; i++) {
          const k = at + i, v = Math.min(1, rise ? k / rise : 1, fall ? (long - 1 - k) / fall : 1);
          part[i * 2] *= v; part[i * 2 + 1] *= v;
        }
      }
      made.push(part);
    }
    return made;
  };

  // Leaves a file for the WAV Builder, which is on the same address and so shares this browser's storage.
  // It takes the file out again. The names here are also in src/utils/tapeHandoff.ts of spotykach_WAV_builder.
  PT.handTape = (id, name, blob) => new Promise((done, fail) => {
    const open = indexedDB.open('parceltouch-tape', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('tapes');
    open.onerror = () => fail(open.error);
    open.onsuccess = () => {
      const db = open.result, work = db.transaction('tapes', 'readwrite'), tapes = work.objectStore('tapes'), old = Date.now() - 600000;
      tapes.openCursor().onsuccess = ({ target: { result: at } }) => { if (!at) return; if (!(at.value.at > old)) at.delete(); at.continue(); }; // what nobody came for
      tapes.put({ name, blob, at: Date.now() }, id);
      work.oncomplete = () => { db.close(); done(); };
      work.onabort = () => { db.close(); fail(work.error); };
    };
  });

  PT.createTape = function (game, sound, view) {
    const g = game.state, still = matchMedia('(prefers-reduced-motion: reduce)');
    let mode = ''; // 'record', 'play' or nothing
    let pieces = [], loud = [], frames = 0, rate = 48000; // loud: the peak of each piece, for the needles
    let head = null, ended = null, first = false, saved = true, file = null, sure = 0, quieted = false, T = 0, timer = 0, busy = false;
    const player = new Audio();
    const cut = { from: 0, to: Infinity, fadeIn: 0, fadeOut: 0 }; // seconds, from js/trim.js. Play and Save keep to it, the tape stays whole
    const inRoom = () => g.home || g.unwrapped, seconds = () => frames / rate;

    const say = text => { view.say(text); trim.say(text); };
    function take(piece) {
      if (first) { PT.fadeTape(piece); first = false; }
      let top = 0;
      for (let i = 0; i < piece.length; i += 8) top = Math.max(top, Math.abs(piece[i]));
      pieces.push(piece);
      loud.push(top / 32768);
      frames += piece.length / 2;
      if (mode === 'record' && seconds() >= LENGTH) { stop(); say('The tape is full. Save it, then take a new one.'); }
    }
    // Made the first time the recorder opens, so that Record starts at once.
    let making = null;
    const ready = () => making ??= make().catch(e => { making = null; throw e; });
    async function make() {
      const { ac, out } = await sound.output(), code = `(${worklet})(${SIZE})`;
      rate = ac.sampleRate;
      let got = () => {};
      const hear = ({ data }) => { if (data === 'end') got(); else take(data); };
      for (const at of [() => 'data:text/javascript,' + encodeURIComponent(code), () => URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))]) { // as in js/sound.js
        try {
          await ac.audioWorklet.addModule(at());
          const node = new AudioWorkletNode(ac, 'parceltouch-tape', { channelCount: 2, channelCountMode: 'explicit' });
          node.port.onmessage = hear;
          out.connect(node).connect(ac.destination); // it is silent, but without a way out some browsers skip it
          head = { start() { node.port.postMessage('start'); }, stop: () => new Promise(done => { got = done; node.port.postMessage('stop'); setTimeout(done, 500); }) };
          return;
        } catch {}
      }
      const node = ac.createScriptProcessor(SIZE, 2, 2);
      let on = false;
      node.onaudioprocess = ({ inputBuffer: b }) => {
        if (!on) return;
        const [l, r] = [0, 1].map(i => b.getChannelData(i)), piece = new Int16Array(l.length * 2);
        l.forEach((v, i) => { piece[i * 2] = Math.max(-1, Math.min(1, v)) * 32767; piece[i * 2 + 1] = Math.max(-1, Math.min(1, r[i])) * 32767; });
        take(piece);
      };
      out.connect(node).connect(ac.destination);
      head = { start() { on = true; }, async stop() { on = false; } };
    }

    async function record() {
      if (sound.muted) return say('The sound is off. Turn it on in the Menu, or the tape stays empty.');
      if (seconds() >= LENGTH) return say('The tape is full. Save it, then take a new one.');
      try { await ready(); } catch (e) { console.warn(e); return say('This browser cannot record the sound.'); }
      if (!inRoom()) return;
      file = null;
      saved = false;
      first = true;
      cut.to = Infinity; // or what comes now would be cut off
      cut.fadeOut = 0;
      mode = 'record';
      sound.taping(true); // all of it from here, also with a Simple Touch connected
      head.start();
      put(false); // the notes need the room
      $('tapeStop').focus({ preventScroll: true });
      say(frames ? 'Recording. It goes on where the tape stopped.' : 'Recording. Play something.');
    }
    async function play() {
      if (!frames) return;
      if (g.band) { quieted = true; game.send('band'); } // or it plays through the tape
      file ??= cutFile();
      player.src = URL.createObjectURL(file);
      player.muted = sound.muted;
      mode = 'play';
      say(sound.muted ? 'The sound is off. Turn it on in the Menu.' : trim.on ? 'Playing the part between the handles.' : 'Playing the tape. You can play along.');
      try { await player.play(); } catch (e) { if (mode === 'play' && e.name !== 'AbortError') { console.warn(e); stop(); say('The tape does not play in this browser. Save it instead.'); } }
    }
    function cutFile() {
      const from = Math.round(cut.from * rate), to = Math.min(frames, Math.round(cut.to * rate));
      if (!from && to === frames && !cut.fadeIn && !cut.fadeOut) return PT.wav(pieces, rate);
      return PT.wav(PT.cutTape(pieces, from, to, Math.max(from ? FADE : 0, cut.fadeIn * rate), Math.max(to < frames ? FADE : 0, cut.fadeOut * rate)), rate);
    }
    // Resolves when the last piece is on the tape.
    function stop() {
      const was = mode;
      mode = '';
      if (was === 'record') {
        ended = head.stop().then(() => { if (pieces.length) PT.fadeTape(pieces.at(-1), true); });
        sound.taping(false);
        if (inRoom()) { put(true); $('recorder').querySelector('button').focus({ preventScroll: true }); }
      }
      if (was === 'play') {
        player.pause();
        URL.revokeObjectURL(player.src);
        player.removeAttribute('src');
        if (quieted && !g.band && inRoom()) game.send('band');
        quieted = false;
      }
      show();
      return ended;
    }
    const fileName = () => `parceltouch-tape-${new Date().toLocaleString('sv').slice(0, 16).replace(/\D+/g, '-')}.wav`;
    async function save(share) {
      file ??= cutFile();
      const name = fileName();
      if (share) {
        try { await navigator.share({ files: [new File([file], name, { type: 'audio/wav' })] }); saved = true; }
        catch (e) { if (e.name !== 'AbortError') { console.warn(e); say('Sharing did not work. Save it instead.'); } }
        return;
      }
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      saved = true;
      say(`Saved as ${name}.`);
    }
    function fresh() {
      if (!saved && !sure) { sure = setTimeout(() => { sure = 0; show(); }, 4000); return say('This tape is not saved. Press Erase to lose it.'); }
      clearTimeout(sure);
      sure = 0;
      pieces = []; loud = []; frames = 0; file = null; saved = true;
      Object.assign(cut, { from: 0, to: Infinity, fadeIn: 0, fadeOut: 0 });
      say('A new tape.');
    }

    const deck = $('recorder'), canvas = deck.querySelector('canvas'), canShare = (() => {
      try { return matchMedia('(pointer: coarse)').matches && navigator.canShare({ files: [new File(['a'], 'a.wav', { type: 'audio/wav' })] }); } catch { return false; }
    })();
    const ACTS = {
      async record() { if (mode === 'record') { await stop(); say(`On tape: ${PT.tapeTime(seconds())}.`); } else { await stop(); await record(); } },
      async play() { const on = mode === 'play'; await stop(); if (!on) await play(); },
      async save() { await stop(); await save(); },
      async share() { await stop(); await save(true); },
      async fresh() { await stop(); fresh(); },
      async edit() { await stop(); trim.open(); },
    };
    $('tapeShare').hidden = !canShare;
    deck.addEventListener('click', async e => {
      const act = e.target.closest('button')?.dataset.tape;
      if (act) run(act);
    });
    async function run(act) {
      if (busy) return;
      busy = true;
      try { await ACTS[act](); } finally { busy = false; }
      show();
    }
    $('tapeStop').addEventListener('click', () => run(mode || 'record'));
    // Opens the recorder above the pads, or puts it away. The one in the room does the same.
    function put(out) { deck.hidden = !out; view.taped(out); }
    const trim = PT.createTrim({
      cut, canShare, run, stop,
      // Returns the name of the tape at once, for the link. The tape itself follows.
      hand() {
        file ??= cutFile();
        const id = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
        PT.handTape(id, fileName(), file).catch(e => { console.warn(e); say('The tape could not go to the WAV Builder. Save it, then open the file there.'); });
        return id;
      },
      tape: () => ({ pieces, rate, seconds: seconds() }),
      playing: () => mode === 'play' ? cut.from + player.currentTime : null,
      changed() { file = null; saved = false; if (mode === 'play') stop(); },
    });
    player.addEventListener('ended', () => { if (mode === 'play') { stop(); say('End of the tape.'); } });

    function show() {
      const button = name => deck.querySelector(`[data-tape=${name}]`), label = (name, on, text, other) => { button(name).textContent = on ? other : text; button(name).classList.toggle('on', on); };
      label('record', mode === 'record', 'Record', 'Stop');
      label('play', mode === 'play', 'Play', 'Stop');
      label('fresh', !!sure, 'New tape', 'Erase');
      for (const name of ['play', 'save', 'share', 'edit', 'fresh']) button(name).disabled = !frames || mode === 'record';
      $('tapeStop').hidden = !mode || !deck.hidden;
      $('tapeStop').classList.toggle('rec', mode === 'record');
      trim.show(mode);
      draw();
      if (mode && !timer) timer = setInterval(() => { T++; draw(); }, 80);
      if (!mode && timer) { clearInterval(timer); timer = 0; }
    }
    function draw() {
      const now = mode === 'play' ? cut.from + player.currentTime : seconds();
      let level = 0;
      if (mode === 'record') level = loud.at(-1) || 0;
      else if (mode === 'play') { let at = now * rate; level = loud[pieces.findIndex(p => (at -= p.length / 2) < 0)] || 0; }
      const s = { mode, time: now, at: Math.min(1, now / LENGTH), level, T: still.matches ? 0 : T };
      view.tape(s);
      $('tapeStop').querySelector('b').textContent = PT.tapeTime(now);
      trim.draw();
      if (!deck.hidden) PT.studio.deck(canvas, s);
    }
    game.on(e => {
      if (e.type === 'keyDown' || e.type === 'keyUp' || e.type === 'knob') return;
      if (e.type === 'tape') { put(deck.hidden); if (!deck.hidden) ready().catch(() => {}); return show(); }
      if (inRoom()) return;
      if (mode) stop();
      if (!deck.hidden) put(false);
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') stop(); });
    addEventListener('beforeunload', e => { if (!saved && frames) e.preventDefault(); });
    show();
  };
  PT.tapeTime = s => `${s / 60 | 0}:${String((s | 0) % 60).padStart(2, '0')}`;
})(globalThis);
