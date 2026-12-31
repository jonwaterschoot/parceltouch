/* Count my visits: a box in the intro, in the Menu and below every page. Belgian law wants a yes before a site counts its visitors,
   so nothing is stored or sent until somebody ticks it, and it is never ticked by itself. Unticking forgets everything here.
   The server gets "a visitor", "a finished stage" or "a finished round", and only adds 1. Nothing it gets says who it was:
   this browser remembers itself that it was counted. That entry is not in KEYS of js/transfer.js, because a yes is for one browser.
   Runs after places.js, on every page. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const KEY = 'parceltouch-count', DAY = 864e5, KEEP = 182 * DAY; // a yes holds six months, as the Belgian Data Protection Authority advises
  PT.counted = () => {};
  if (!PT.BOARD || PT.trial || PT.music) return; // those pages keep nothing and send nothing

  // at: when the box was ticked. week: the last week this browser was counted in, or 0. Null without a yes.
  function read() {
    let x;
    try { x = JSON.parse(localStorage.getItem(KEY)); } catch {}
    if (!x) return null;
    if (x.at <= Date.now() && Date.now() - x.at < KEEP) return { at: x.at, week: Number.isInteger(x.week) ? x.week : 0 };
    write(null);
    return null;
  }
  function write(x) { try { if (x) localStorage.setItem(KEY, JSON.stringify(x)); else localStorage.removeItem(KEY); } catch {} }
  const send = what => fetch(PT.BOARD + '/count', { method: 'POST', body: JSON.stringify(what), keepalive: true, signal: AbortSignal.timeout(10000) }).then(r => r.ok, () => false);

  let busy = false;
  async function visit() {
    const x = read(), week = Math.floor((Date.now() / DAY + 3) / 7); // weekOf() of the server
    if (!x || busy || x.week === week) return;
    busy = true;
    const done = await send({ visitor: true, first: !x.week });
    busy = false;
    const now = read(); // the box may be empty by now
    if (done && now) write({ ...now, week });
  }
  // what: 'stage' or 'round', once it is finished.
  PT.counted = what => { if (read()) send({ [what]: true }); };

  const boxes = [];
  const show = () => { const on = !!read(); for (const b of boxes) b.checked = on; };
  function add(place, before = null) {
    const el = Object.assign(document.createElement('div'), { className: 'count', innerHTML: `<label><input type="checkbox"> Count my visits</label>
      <small>Shows Jon, who makes this game, how many people play. A visit, a finished stage or a bug hunt round adds 1 to totals that everybody can see, without who you are. Your browser remembers it for 6 months. Untick to stop. The game stays the same either way. <a href="privacy.html">What is kept</a></small>` });
    const box = el.querySelector('input');
    box.addEventListener('change', () => { write(box.checked ? { at: Date.now(), week: 0 } : null); show(); visit(); });
    box.addEventListener('keydown', e => { if (e.key === ' ') e.stopPropagation(); }); // the space bar also throws ducks
    boxes.push(box);
    place.insertBefore(el, before);
  }
  const intro = document.querySelector('#intro .sheet');
  if (intro) add(intro, document.getElementById('start'));
  add(document.querySelector('#menu .sheet'), document.getElementById('about'));
  const footer = document.querySelector('footer');
  add(footer, footer.firstChild);
  addEventListener('storage', e => { if (e.key === KEY || e.key === null) show(); });
  show();
  visit();
})(globalThis);
