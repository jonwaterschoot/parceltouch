/* The window that trims the tape of js/tape.js: where it starts and ends, and a fade on both sides.
   It only changes the numbers in cut. The tape itself stays whole, so the handles can always go back out. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const $ = id => document.getElementById(id);
  const EDITOR = 'https://jonwaterschoot.github.io/spotykach_WAV_builder/#/editor';
  const LEAST = 0.1, NUDGE = 0.1, FADE = 5; // seconds: the shortest piece, one press of a button, the longest fade
  const HTML = `<dialog id="trim" aria-labelledby="trimTitle"><div class="sheet">
    <div class="bar"><h2 id="trimTitle">Edit the tape</h2><button data-trim="done">Done</button></div>
    <div id="wave"><canvas aria-hidden="true"></canvas><button id="trimFrom" role="slider" aria-label="Start"></button><button id="trimTo" role="slider" aria-label="End"></button></div>
    <div class="ends">${[['from', 'Start'], ['to', 'End']].map(([end, name]) => `<div role="group" aria-label="${name}"><button data-nudge="${end}" data-by="-1" aria-label="${name} earlier">−</button><span>${name}<b></b></span><button data-nudge="${end}" data-by="1" aria-label="${name} later">+</button></div>`).join('')}</div>
    <div class="fades">${[['fadeIn', 'Fade in'], ['fadeOut', 'Fade out']].map(([name, text]) => `<label><span>${text} <output></output></span><input type="range" min="0" max="${FADE}" step="0.1" data-fade="${name}"></label>`).join('')}</div>
    <div id="trimActs"><button data-act="play">Play</button><button data-act="save">Save</button><button data-act="share">Share</button><button data-trim="whole">Whole tape</button></div>
    <p id="trimSay" role="status"></p>
    <small>Play and Save keep to the part between the handles. The tape itself stays whole.</small>
    <a class="install" id="trimMore" href="${EDITOR}" target="_blank" rel="noopener">Open in the WAV Builder ↗</a>
    <small>For more editing, in a new tab. The sound stays in this browser. If it is not there, press Save and open the file.</small>
  </div></dialog>`;
  const time = s => `${s / 60 | 0}:${(Math.floor(s * 10 + 1e-6) / 10 % 60).toFixed(1).padStart(4, '0')}`;

  // tape: what js/tape.js gives: { cut, canShare, run(act), stop, hand(), tape(), playing(), changed() }.
  PT.createTrim = function (tape) {
    document.body.insertAdjacentHTML('beforeend', HTML);
    const { cut } = tape, box = $('trim'), wave = $('wave'), canvas = wave.querySelector('canvas'), handles = { from: $('trimFrom'), to: $('trimTo') };
    const [play, , share] = $('trimActs').children;
    let long = 0, bars = [];
    share.hidden = !tape.canShare;
    const end = () => Math.min(long, cut.to);

    // The peak of every bar, 4 screen pixels wide. It looks at some of the sound only, so that a long tape opens at once.
    function measure() {
      const { pieces, rate } = tape.tape(), n = Math.max(20, Math.round(wave.clientWidth / 4)), total = long * rate, step = Math.max(1, Math.floor(total / n / 300));
      bars = new Array(n).fill(0);
      let start = 0;
      for (const p of pieces) {
        for (let i = 0; i < p.length / 2; i += step) { const b = Math.min(n - 1, (start + i) / total * n | 0); bars[b] = Math.max(bars[b], Math.abs(p[i * 2]), Math.abs(p[i * 2 + 1])); }
        start += p.length / 2;
      }
      const top = Math.max(3000, ...bars); // a soft tape still shows something
      bars = bars.map(v => v / top);
    }
    function draw() {
      if (!box.open) return;
      const C = PT.art.colours, W = bars.length * 2, H = 66, x = canvas.getContext('2d'), now = tape.playing(), from = cut.from, to = end();
      if (canvas.width !== W) { canvas.width = W; canvas.height = H; } else x.clearRect(0, 0, W, H);
      const squeeze = Math.min(1, (to - from) / Math.max(0.001, cut.fadeIn + cut.fadeOut)), rise = cut.fadeIn * squeeze, fall = cut.fadeOut * squeeze;
      bars.forEach((v, i) => {
        const at = (i + 0.5) / bars.length * long, inside = at >= from && at <= to;
        const k = !inside ? 1 : Math.min(1, rise ? (at - from) / rise : 1, fall ? (to - at) / fall : 1), h = Math.max(1, Math.round(v * k * (H / 2 - 3)));
        x.fillStyle = inside ? C.g : C.m;
        x.fillRect(i * 2, H / 2 - h, 1, h * 2);
      });
      if (now !== null) { x.fillStyle = C.l; x.fillRect(Math.round(Math.min(now, to) / long * W), 0, 1, H); }
    }
    function render() {
      const to = end();
      for (const [name, v] of [['from', cut.from], ['to', to]]) {
        const el = handles[name];
        el.style.left = v / long * 100 + '%';
        for (const [a, b] of [['valuemin', 0], ['valuemax', long.toFixed(1)], ['valuenow', v.toFixed(1)], ['valuetext', time(v)]]) el.setAttribute('aria-' + a, b);
        box.querySelector(`[data-nudge=${name}]`).parentElement.querySelector('b').textContent = time(v);
      }
      for (const el of box.querySelectorAll('[data-fade]')) { el.value = cut[el.dataset.fade]; el.parentElement.querySelector('output').textContent = `${cut[el.dataset.fade].toFixed(1)}s`; }
      draw();
    }
    function set(name, v) {
      if (name === 'from') cut.from = Math.max(0, Math.min(end() - LEAST, v));
      else { v = Math.max(cut.from + LEAST, v); cut.to = v >= long ? Infinity : v; }
      if (long <= LEAST) Object.assign(cut, { from: 0, to: Infinity });
      tape.changed();
      render();
    }
    let drag = null;
    wave.addEventListener('pointerdown', e => {
      const el = e.target.closest('button'), at = x => (x - wave.getBoundingClientRect().left) / wave.clientWidth * long;
      if (e.button || !e.isPrimary) return;
      const here = at(e.clientX), nearest = Math.abs(here - cut.from) < Math.abs(here - end()) ? 'from' : 'to'; // the handles can lie over each other
      const name = el && Math.abs(cut.from - end()) / long * wave.clientWidth > 44 ? el === handles.from ? 'from' : 'to' : nearest;
      drag = { name, at, off: el ? here - (name === 'from' ? cut.from : end()) : 0 };
      if (!el) set(name, here);
      wave.setPointerCapture(e.pointerId);
      handles[name].focus({ preventScroll: true });
      e.preventDefault();
    });
    wave.addEventListener('pointermove', e => { if (drag && e.isPrimary) set(drag.name, drag.at(e.clientX) - drag.off); });
    for (const x of ['pointerup', 'pointercancel']) wave.addEventListener(x, () => { drag = null; });
    const nudge = (name, by) => set(name, (name === 'from' ? cut.from : end()) + by);
    for (const name of ['from', 'to']) handles[name].addEventListener('keydown', e => {
      const by = { ArrowLeft: -NUDGE, ArrowDown: -NUDGE, ArrowRight: NUDGE, ArrowUp: NUDGE, PageDown: -1, PageUp: 1, Home: -long, End: long }[e.key];
      if (by) { e.preventDefault(); nudge(name, by); }
    });
    box.addEventListener('input', e => { if (e.target.dataset.fade) { cut[e.target.dataset.fade] = +e.target.value; tape.changed(); render(); } });
    box.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (e.target === box || b?.dataset.trim === 'done') return box.close(); // the backdrop too
      if (b?.dataset.nudge) nudge(b.dataset.nudge, b.dataset.by * NUDGE);
      if (b?.dataset.act) tape.run(b.dataset.act);
      if (b?.dataset.trim === 'whole') { Object.assign(cut, { from: 0, to: Infinity, fadeIn: 0, fadeOut: 0 }); tape.changed(); render(); }
    });
    // The link opens the tab by itself, so no browser blocks it. That page waits for the tape.
    for (const type of ['click', 'auxclick']) $('trimMore').addEventListener(type, e => { if (type === 'click' || e.button === 1) $('trimMore').href = `${EDITOR}?tape=${tape.hand()}`; });
    box.addEventListener('close', () => { if (tape.playing() !== null) tape.stop(); });
    new ResizeObserver(() => { if (box.open) { measure(); render(); } }).observe(wave);
    return {
      open() {
        long = tape.tape().seconds;
        $('trimSay').textContent = '';
        box.showModal();
        measure();
        render();
      },
      get on() { return box.open; },
      draw,
      show(mode) { play.textContent = mode === 'play' ? 'Stop' : 'Play'; play.setAttribute('aria-pressed', mode === 'play'); },
      say(text) { if (box.open) $('trimSay').textContent = text; },
    };
  };
})(globalThis);
