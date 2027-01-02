/* The drawn Simple Touch as something to play: sliders over the knobs and faders, buttons over the switches,
   labels and touch on the pads. Used beside the game and on the standalone page. Knows nothing about either. */
(function (root) {
  const PT = root.PT = root.PT || {};
  // Behind the name of the scale, while the Scale knob has nothing else to choose.
  PT.ONE_SCALE = '. It is the only one you own, so this knob has nothing to change yet. The <a href="shop.html">shop</a> has more.';
  const make = (tag, props) => Object.assign(document.createElement(tag), props);

  // The − and + beside a slider. A tap calls change(-1) or change(1) once, and holding one goes on.
  PT.createSteps = function (less, more, change) {
    for (const [el, by] of [[less, -1], [more, 1]]) {
      let timer = 0, held = false;
      const stop = () => { clearTimeout(timer); timer = 0; };
      const go = () => { held = true; change(by); timer = setTimeout(go, 90); };
      el.addEventListener('pointerdown', e => { stop(); held = false; if (!e.button) timer = setTimeout(go, 450); });
      for (const x of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(x, stop);
      addEventListener('blur', stop);
      // The tap itself counts at the click: then it also works with Enter and screen readers, and not while the page scrolls.
      el.addEventListener('click', e => { if (!held || !e.detail) change(by); held = false; });
      el.addEventListener('contextmenu', e => e.preventDefault()); // a long press on a phone
    }
  };

  // For faders that had another use for a while: they are somewhere else than what they set, and take over only
  // from the moment that they reach or pass it. felt: where they are.
  PT.createMeet = function () {
    const felt = [], loose = new Set();
    return {
      felt,
      loosen() { for (const i of [6, 7]) if (felt[i] !== undefined) loose.add(i); },
      clear() { loose.clear(); },
      // Whether fader i, now at v, sets what is at the value to.
      takes(i, v, to) {
        const before = felt[i];
        felt[i] = v;
        if (loose.has(i) && Math.abs(v - to) > 0.03 && (before - to) * (v - to) > 0) return false;
        loose.delete(i);
        return true;
      },
    };
  };

  // o.pots: 8 of { name, what }, S30 to S37. o.switches: what the left and right switch do, for screen readers.
  // o.value(i): where a pot is, from 0 to 1. o.said(i): the same in words.
  // o.pot(i, value), o.flip(i) and o.pad(n, on, force) are called when someone plays. force is 0 to 1, higher on a pad is harder.
  // o.buzz(n), optional: whether a finger on this pad should feel a light vibration. iPhones have none.
  PT.createPanel = function (host, canvas, o) {
    const B = PT.board;
    const at = (el, x, y, w, h) => { el.style.cssText = `left:${x / B.W * 100}%;top:${y / B.H * 100}%;width:${w / B.W * 100}%;height:${h / B.H * 100}%`; host.append(el); return el; };
    const knobs = o.pots.map((p, i) => {
      const [x, y] = i < 6 ? B.knobs[i] : B.faders[i - 6], end = i < 6 ? 0 : B.faders[i - 6][2];
      const el = make('div', { className: 'knob', innerHTML: `<span>${p.name}</span>` });
      if (i < 6) at(el, x - 9, y - 7, 18, 14); else at(el, x - 6, y - 4, 12, end - y + 8);
      for (const [k, v] of Object.entries({ role: 'slider', tabindex: 0, 'aria-label': p.name + (p.what || ''), 'aria-valuemin': 0, 'aria-valuemax': 100 })) el.setAttribute(k, v);
      if (i > 5) el.setAttribute('aria-orientation', 'vertical');
      let from = null;
      el.addEventListener('pointerdown', e => { from = { y: e.clientY, v: o.value(i) }; el.setPointerCapture(e.pointerId); });
      el.addEventListener('pointermove', e => { if (from) o.pot(i, from.v + (from.y - e.clientY) / 120); });
      for (const x of ['pointerup', 'pointercancel']) el.addEventListener(x, () => { from = null; });
      el.addEventListener('keydown', e => {
        const step = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05, PageUp: 0.2, PageDown: -0.2, Home: -1, End: 1 }[e.key];
        if (step) { e.preventDefault(); o.pot(i, o.value(i) + step); }
      });
      return el;
    });
    B.switches.forEach(({ at: [x, y] }, i) => {
      const el = at(make('button', { className: 'flip' }), x - 7, y - 7, 14, 14);
      el.setAttribute('aria-label', o.switches[i]);
      el.addEventListener('click', () => o.flip(i));
    });
    const labels = B.middle.map(([x, y]) => {
      const el = at(make('b', {}), x - 10, y - 4, 20, 8);
      el.setAttribute('aria-hidden', true);
      return el;
    });
    const reach = B.middle.map(() => [B.H, 0]); // top and bottom of each pad
    for (let y = 0; y < B.H; y++) for (let x = 0; x < B.W; x++) { const r = reach[B.padAt(x, y)]; if (r) { r[0] = Math.min(r[0], y); r[1] = Math.max(r[1], y); } }
    // On a phone, a long press belongs to the pad: no selection, menu or vibration from the browser. The switches still need their click.
    host.addEventListener('touchstart', e => { if (e.cancelable && !e.target.closest('button')) e.preventDefault(); }, { passive: false });
    host.addEventListener('contextmenu', e => e.preventDefault());
    const pressed = new Map();
    canvas.addEventListener('pointerdown', e => {
      const b = canvas.getBoundingClientRect(), y = (e.clientY - b.top) / b.height * B.H, n = B.padAt((e.clientX - b.left) / b.width * B.W, y);
      if (n < 0 || e.button > 0) return;
      pressed.set(e.pointerId, n);
      if (e.pointerType === 'touch' && o.buzz?.(n)) navigator.vibrate?.(12);
      o.pad(n, true, Math.max(0.05, 1 - (y - reach[n][0]) / (reach[n][1] - reach[n][0])));
    });
    for (const x of ['pointerup', 'pointercancel']) addEventListener(x, e => {
      if (!pressed.has(e.pointerId)) return;
      const n = pressed.get(e.pointerId);
      pressed.delete(e.pointerId);
      if (![...pressed.values()].includes(n)) o.pad(n, false, 0);
    });
    return {
      labels,
      // Other names on the knobs and faders: 8 of { name, what }.
      rename(list) { knobs.forEach((el, i) => { el.firstElementChild.textContent = list[i].name; el.setAttribute('aria-label', list[i].name + (list[i].what || '')); }); },
      show() { knobs.forEach((el, i) => { el.setAttribute('aria-valuenow', Math.round(o.value(i) * 100)); el.setAttribute('aria-valuetext', o.said(i)); }); },
    };
  };
})(globalThis);
