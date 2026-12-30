/* The owl behind its desk, in endless autoplay: it turns four knobs and plays two instruments while the creatures work.
   The parcel game (js/music.js) and the bug hunt (js/hunt.js) each have one, and hand over what is kept to the other.
   Never changes the game. The player goes first: the owl lets go of what they touch, and takes it back when they rest. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const W = 320, H = 80, MID = 160, BAR = 4, REST = 4 * BAR, NOTES = 7;
  const NUDGE = 0.025; // a real knob that turns less than this is noise
  const SMOOTH = 40; // ms between two steps of a turning knob
  const KNOBS = [
    { id: 'filter', name: 'Filter', at: 80, middle: 0.5 }, { id: 'length', name: 'Length', at: 119, middle: 0.5 },
    { id: 'drift', name: 'Drift', at: 201, middle: 0 }, { id: 'dirt', name: 'Grit', at: 240, middle: 0 },
  ];
  const AIMED = ['filter', 'dirt']; // a duck in the owl's hands moves these
  const SEATS = [{ at: 32, kinds: [0, 3] }, { at: 288, kinds: [2, 5] }]; // the instruments that take turns on each side

  /* o.sound: knob(id, v), riff(kind, notes) and key({ kind, key, on, octave, length }), see js/sound.js.
     o.share(): how far the work is, 0 to 1. The owl turns further with it. o.calm(): the owl only puts its knobs back.
     o.away(): the owl is somewhere else. o.aim(): { filter, dirt } while a duck aims with them, or null.
     o.keys(): the number and arrow keys, and the pads of a Simple Touch, belong to the desk now. o.untilBeat(): ms. o.say(text).
     o.turned(): a knob turned, by whoever.
     kept: what goes along to the desk of the other page. */
  PT.createDesk = function (host, o, kept) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches, C = PT.art.colours;
    // user: beats that a knob stays with the player. v is where it is, to is where the owl turns it.
    kept.knobs ||= Object.fromEntries(KNOBS.map(k => [k.id, { v: k.middle, to: k.middle, user: 0 }]));
    kept.beat ||= 0; kept.round ||= 0; kept.chosen ||= 0; kept.played ??= -REST;
    const knobs = KNOBS.map(k => ({ ...k, s: kept.knobs[k.id], sent: -1 }));
    const seats = SEATS.map((s, i) => ({ ...s, i, kind: s.kinds[0], lit: 0 }));
    host.innerHTML = `<div class="set"><canvas width="${W}" height="${H}" aria-hidden="true"></canvas>`
      + knobs.map(k => `<div class="dial" role="slider" tabindex="0" aria-label="${k.name}" aria-valuemin="0" aria-valuemax="100" style="left:${k.at / W * 100}%"><b>${k.name}</b></div>`).join('')
      + seats.map(s => `<button class="seat" style="left:${s.at / W * 100}%"></button>`).join('')
      + `</div><div class="strings" role="group" aria-label="Notes">${Array.from({ length: NOTES }, (_, i) => `<button aria-label="Note ${i + 1}">${i + 1}</button>`).join('')}</div>`;
    const canvas = host.querySelector('canvas'), x = canvas.getContext('2d');
    knobs.forEach((k, i) => { k.el = host.querySelectorAll('.dial')[i]; });
    seats.forEach((s, i) => { s.el = host.querySelectorAll('.seat')[i]; s.c = Object.assign(document.createElement('canvas'), { width: 52, height: 32 }); });
    const strings = [...host.querySelectorAll('.strings button')];
    const name = s => PT.collection.kinds[s.kind].name;
    let on = false, reach = null, look = 0, last = '';

    const r = (a, b, w, h, k) => { x.fillStyle = C[k]; x.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); };
    const OWL = Object.assign(document.createElement('canvas'), { width: 11, height: 12 }), oc = OWL.getContext('2d');
    for (const [, a, b, w, h, k] of PT.art.courier.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" fill="var\(--(\w)\)"/g)) { oc.fillStyle = C[k]; oc.fillRect(+a, +b, Math.round(w), Math.round(h)); }

    // Knobs.
    const aimed = k => AIMED.includes(k.id) && o.aim?.();
    function tell(k) {
      const at = Math.round(k.s.v * 127);
      if (aimed(k)) { k.sent = -1; return; }
      if (at !== k.sent) { k.sent = at; o.sound.knob(k.id, k.s.v); o.turned?.(); }
    }
    function turn(ms) {
      for (const k of knobs) {
        const by = ms / (k.s.to === k.middle ? 5200 : 3400);
        if (!k.s.user) k.s.v += Math.max(-by, Math.min(by, k.s.to - k.s.v));
        tell(k);
      }
    }
    function take(k) {
      if (!k.s.user) o.say(`${k.name} is yours. The owl plays the rest.`);
      k.s.user = REST;
      if (reach === k) reach = null;
      look = Math.sign(k.at - MID);
    }
    function set(k, v) {
      if (aimed(k)) return;
      take(k);
      k.s.v = k.s.to = Math.max(0, Math.min(1, v));
      tell(k);
    }

    // The owl: one gesture every two bars. It goes further as the work goes on, and back to the middle a bar later.
    function perform() {
      const now = kept.beat % (2 * BAR);
      for (const k of knobs) if (k.s.user && k !== held?.k && !--k.s.user) { k.s.to = k.middle; reach = k; }
      const calm = o.calm();
      if (now === BAR || calm) for (const k of knobs) if (!k.s.user && k.s.to !== k.middle) { k.s.to = k.middle; reach = k; }
      if (now || calm || o.away?.()) return;
      if (kept.beat % (4 * BAR) && kept.beat - kept.played > REST) { // a phrase, while nobody else plays
        reach = seats[(kept.beat / (4 * BAR) | 0) % 2];
        last = '';
        return phrase(reach, 5);
      }
      const free = knobs.filter(k => !k.s.user && k.id !== last && !aimed(k));
      if (!free.length) return;
      const k = free[Math.random() * free.length | 0], deep = 0.45 + 0.55 * o.share();
      k.s.to = { filter: Math.random() < 0.65 ? 0.5 - 0.3 * deep : 0.5 + 0.2 * deep, length: 0.5 + 0.35 * deep, drift: 0.7 * deep, dirt: 0.5 * deep }[k.id];
      reach = k;
      last = k.id;
    }
    function phrase(s, notes) { s.lit = notes * o.untilBeat() / 2; o.sound.riff(s.kind, notes); }

    // The player's notes. id: the finger or key that holds one.
    const down = new Map();
    function press(id, n, force = 0.6) {
      lift(id);
      const s = seats[kept.chosen], note = { kind: s.kind, key: n, octave: 1, length: Math.round(Math.max(0, Math.min(1, force)) * 127) };
      down.set(id, { ...note, s });
      kept.played = kept.beat;
      look = Math.sign(s.at - MID);
      strings[n].classList.add('hit');
      o.sound.key({ ...note, on: true });
    }
    function lift(id) {
      const note = down.get(id);
      if (!note) return;
      down.delete(id);
      note.s.lit = Math.max(note.s.lit, 400);
      if ([...down.values()].some(d => d.key === note.key && d.kind === note.kind)) return;
      strings[note.key].classList.remove('hit');
      o.sound.key({ ...note, on: false });
    }
    const release = () => { for (const id of [...down.keys()]) lift(id); };

    let held = null;
    for (const k of knobs) {
      k.el.addEventListener('pointerdown', e => {
        if (e.button || held) return;
        held = { k, id: e.pointerId, x: e.clientX, y: e.clientY, v: k.s.v };
        k.el.setPointerCapture(e.pointerId);
        if (!aimed(k)) { take(k); k.s.to = k.s.v; } else o.say('The owl aims with this one. It is free again after the ducks.');
      });
      k.el.addEventListener('pointermove', e => { if (held?.k === k && held.id === e.pointerId) set(k, held.v + (held.y - e.clientY + e.clientX - held.x) / 140); });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) k.el.addEventListener(t, e => { if (held?.id === e.pointerId) held = null; });
      k.el.addEventListener('keydown', e => {
        const by = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05, PageUp: 0.2, PageDown: -0.2 }[e.key], to = { Home: 0, End: 1 }[e.key] ?? (by && k.s.v + by);
        if (to === undefined) return;
        e.preventDefault(); e.stopPropagation();
        set(k, to);
      });
    }
    function choose(s) {
      release();
      kept.chosen = s.i;
      kept.played = kept.beat;
      look = Math.sign(s.at - MID);
      phrase(s, 4);
      o.say(`You have the ${name(s)}. Play the seven notes.`);
    }
    for (const s of seats) s.el.addEventListener('click', () => choose(s));
    strings.forEach((el, n) => {
      el.addEventListener('pointerdown', e => {
        if (e.button) return;
        if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId);
        const b = el.getBoundingClientRect();
        press(e.pointerId, n, 1 - (e.clientY - b.top) / b.height); // higher is a harder tap, as in the studio
      });
      el.addEventListener('click', e => { if (!e.detail) { press('click', n); setTimeout(lift, 300, 'click'); } });
    });
    host.addEventListener('touchstart', e => { if (e.target.closest('.strings') && e.cancelable) e.preventDefault(); }, { passive: false }); // a long press belongs to the note
    host.addEventListener('contextmenu', e => e.preventDefault());
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => lift(e.pointerId));
    for (const t of ['blur', 'pagehide']) addEventListener(t, release);
    document.addEventListener('visibilitychange', release);
    // Before the page itself, which uses these keys for its racks and pads.
    addEventListener('keydown', e => {
      if (!on || !o.keys() || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return;
      const digit = /^(?:Digit|Numpad)([1-7])$/.exec(e.code), way = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [3, 1], ArrowDown: [3, -1] }[e.key];
      if (!digit && (!way || e.target.closest?.('[type=range], [role=slider], select'))) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (way) set(knobs[way[0]], knobs[way[0]].s.v + way[1] * 0.04);
      else if (!e.repeat) press(e.code, digit[1] - 1, e.shiftKey ? 1 : 0.6);
    }, true);
    addEventListener('keyup', e => lift(e.code));

    // Drawing.
    function arm(a, b, to, ty, up) { // a wing, thick at the shoulder
      const n = Math.max(14, Math.round(Math.abs(to - a) / 3));
      for (let i = 0; i <= n; i++) { const u = i / n; r(a + (to - a) * u - 2, b + (ty - b) * u + Math.sin(u * Math.PI) * (up ? -4 : 7), i > n - 3 ? 5 : 4, i > n - 3 ? 3 : 5 - u * 2, i % 4 === 3 ? 'b' : 'l'); }
    }
    const TOP = 38, hands = [{ x: 145, y: 50 }, { x: 175, y: 50 }], Y = 52;
    let time = 0;
    function draw(ms) {
      const share = o.share(), away = o.away?.(), aim = o.aim?.();
      time += ms;
      x.imageSmoothingEnabled = false;
      r(0, 0, W, H, 'd');
      for (let i = 0; i < W; i += 8) r(i + (i / 8 % 2) * 2, 6 + (i * 7) % 28, 1, 1, 'm');
      const beat = 60000 / o.tempo(), nod = still ? 0 : Math.round(Math.abs(Math.sin(time / beat * Math.PI)) * 2), lean = still ? 0 : look * 2;
      for (let q = 0; q < 26; q++) { const u = q / 26 * Math.PI, g = 20 + 14 * share; r(MID - Math.cos(u) * g * 1.4, 42 - Math.sin(u) * g, 2, 2, q % 3 ? 'm' : 'o'); } // the lamp gets warmer with the work
      if (!away) x.drawImage(OWL, 0, 0, 11, 12, 143 + lean, 5 + nod, 33, 36);
      r(0, TOP, W, 3, 'b'); r(0, TOP + 3, W, H, 'm');
      for (let i = 2; i < W; i += 3) if ((i * 7) % 5 < 2) r(i, TOP + 4 + (i * 13) % 36, 2, 1, 'g');
      for (const s of seats) {
        if (![...down.values()].some(d => d.s === s)) s.lit = Math.max(0, s.lit - ms); else s.lit = 400;
        PT.studio.portrait(s.c, s.kind, { T: still ? 0 : time / 90 | 0, lit: s.lit > 0 });
        x.drawImage(s.c, s.at - 26, 32);
        if (seats[kept.chosen] === s) r(s.at - 14, 68, 28, 3, s.lit && down.size ? 'o' : 'l');
      }
      for (const k of knobs) {
        const v = aim && AIMED.includes(k.id) ? aim[k.id] : k.s.v, mine = k.s.user > 0;
        for (let q = 0; q <= 10; q++) { const u = (-225 + q * 27) * Math.PI / 180; r(k.at - 1 + Math.cos(u) * 12, Y - 1 + Math.sin(u) * 12, 2, 2, q <= v * 10 ? mine ? 'o' : 'l' : 'n'); }
        for (let y = -7; y <= 7; y++) { const w = Math.round(Math.sqrt(56 - y * y)); r(k.at - w, Y + y, w * 2, 1, y > 3 ? 'n' : 'b'); }
        const u = (-225 + v * 270) * Math.PI / 180;
        for (let q = 2; q < 7; q++) r(k.at + Math.cos(u) * q - 1, Y + Math.sin(u) * q - 1, 2, 2, 'd');
        k.el.classList.toggle('yours', mine);
        const now = Math.round(v * 100);
        if (+k.el.getAttribute('aria-valuenow') !== now) k.el.setAttribute('aria-valuenow', now);
      }
      for (let i = 0; i < 8; i++) r(145 + i * 4, 70, 3, 4, kept.beat % 8 === i ? 'l' : i < 8 * share ? 'o' : 'n');
      if (away) return;
      // Its wings: one on what it plays, both up when that side is the player's.
      hands.forEach((p, i) => {
        const right = i === 1, side = q => (q.at > MID) === right, my = reach && side(reach) ? reach : null;
        const yours = knobs.some(k => k.s.user && side(k)) || (down.size && side(seats[kept.chosen]));
        const [a, b] = my ? [my.at + (right ? -8 : 8), my.id ? Y - 7 : 40] : yours ? [MID + (right ? 30 : -30), 14] : [MID + (right ? 17 : -17), 48];
        const s = still ? 1 : Math.min(1, ms / 130);
        p.x += (a - p.x) * s; p.y += (b - p.y) * s;
        arm(MID + lean + (right ? 13 : -13), 29 + nod, p.x, p.y, p.y < 28);
      });
      if (reach) look = Math.sign(reach.at - MID);
    }
    let raf = 0, before = 0, tick = 0, timer = 0, turned = 0;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (now - before < 30) return;
      draw(Math.min(80, now - before));
      before = now;
    }
    // On the beats of the loops, also behind another tab.
    function wait() { timer = setTimeout(() => { kept.beat++; perform(); wait(); }, o.untilBeat()); }
    function names() {
      seats.forEach((s, i) => { s.kind = s.kinds[(i ? kept.round >> 1 : kept.round) % 2]; s.el.setAttribute('aria-label', `Play the ${name(s)}`); s.el.title = name(s); });
    }
    names();
    draw(0);
    return {
      value: id => kept.knobs[id].v,
      // The names and ids of the four knobs, for S31 to S34.
      dials: knobs.map(({ id, name }) => ({ id, name })),
      // The drawn Simple Touch.
      set(id, v) { set(knobs.find(k => k.id === id), v); },
      // A knob of a real one, which is not where the owl left the sound. So the sound moves along with it, and the two meet
      // at the ends. The first value only tells where it is.
      turn(id, v) {
        const k = knobs.find(k => k.id === id), was = k.real;
        if (was === undefined) { k.real = v; return; }
        if (v === was || (!k.s.user && Math.abs(v - was) < NUDGE)) return;
        k.real = v;
        set(k, v > was ? k.s.v + (1 - k.s.v) * (v - was) / (1 - was) : k.s.v * v / was);
      },
      // A Simple Touch came or went.
      plug() { for (const k of knobs) k.real = undefined; for (const id of [...down.keys()]) if (/^pad/.test(id)) lift(id); },
      // Its pads: note n from 0, and the other instrument. Letting go always counts.
      pad(n, on) { if (on) press('pad' + n, n, 0.7); else lift('pad' + n); },
      swap() { choose(seats[1 - kept.chosen]); },
      plays: () => o.keys(),
      // New work: other instruments, unless the player is on them.
      next() { if (kept.beat - kept.played > REST) { release(); kept.round++; names(); } },
      run(to) {
        if (to === on) return;
        on = to;
        clearTimeout(timer); clearInterval(tick); cancelAnimationFrame(raf);
        release();
        held = null;
        if (!on) return;
        names(); // the other page may have changed them
        for (const k of knobs) k.sent = -1;
        turned = performance.now();
        turn(0);
        tick = setInterval(() => { const now = performance.now(); turn(now - turned); turned = now; }, SMOOTH);
        before = turned;
        raf = requestAnimationFrame(frame);
        wait();
      },
    };
  };
})(globalThis);
