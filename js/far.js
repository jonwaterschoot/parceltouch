/* The window How far you are, and the button above the racks that opens it. The numbers come from js/progress.js. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const $ = id => document.getElementById(id);

  PT.createFar = function (game) {
    const g = game.state, box = $('progress'), hunt = PT.pages.find(p => p.file === 'bugs.html');
    const plural = (n, w) => `${n} ${n === 1 ? w : w + 's'}`;
    // The bug hunt has its own page and save. It may have changed since this page was opened.
    function merged() {
      try { const n = JSON.parse(localStorage.getItem('parceltouch-bugs'))?.merged; return Number.isInteger(n) && n > 0 ? n : 0; } catch { return 0; }
    }
    function pill() {
      $('far').hidden = g.home || g.arrived || g.bankrupt;
      const p = PT.progress(game);
      $('far').textContent = p.minutes ? `About ${PT.minutes(p.minutes)} left` : 'How far you are';
    }
    function render() {
      const p = PT.progress(game, merged()), at = p.stages.findIndex(s => s.done < s.total), { studio, hunt: h } = p;
      $('farOrder').textContent = g.unwrapped ? 'This order is home.' : at < 0 ? 'Your order is at the door.'
        : g.bankrupt ? 'The depot is bankrupt. The next run starts at stage 1.' : `Stage ${at + 1} of ${p.stages.length}. About ${PT.minutes(p.minutes)} of sorting to your door.`;
      $('farStages').innerHTML = p.stages.map((s, i) => `<li class="${s.done === s.total ? 'past' : i === at ? 'now' : ''}"><b>${i + 1}</b><span>${s.name}<i class="bar-of"><i style="width:${s.done / s.total * 100}%"></i></i></span>`
        + `<small>${s.done === s.total ? 'Done' : `${s.done ? `${s.done} of ${s.total} ${s.unit}s` : plural(s.total, s.unit)}<br>${PT.minutes(s.minutes)}`}</small></li>`).join('');
      $('farStudio').textContent = studio.have < studio.kinds
        ? `${studio.have} of ${studio.kinds} instruments. Every order brings one. All ${studio.kinds} take about ${PT.minutes(studio.minutes)} more.`
        : `All ${studio.kinds} instruments. ${Math.min(studio.opened, studio.places)} of ${studio.places} places are taken, and orders keep coming.`;
      $('farBest').textContent = g.best === null ? '' : `${plural(studio.opened, 'parcel')} opened. Best order: ${plural(g.best, 'day')} late.`;
      $('farKinds').replaceChildren(...PT.collection.kinds.map((k, i) => {
        const c = Object.assign(document.createElement('canvas'), { width: k.w, height: k.h, title: k.name });
        PT.studio.portrait(c, i, { T: 0 });
        c.classList.toggle('waits', i >= studio.have);
        return c;
      }));
      $('farHunt').hidden = !hunt;
      $('farBugs').textContent = `Release ${h.release}: ${h.merged} of ${h.files} pull requests merged. About ${PT.minutes(h.minutes)} each.`;
      $('farFiles').innerHTML = Array.from({ length: h.files }, (_, i) => `<i class="${i < h.merged ? 'in' : ''}"></i>`).join('');
    }
    if (hunt) Object.assign($('farPlay'), { href: hunt.file, textContent: hunt.play });
    function open() { render(); box.showModal(); box.scrollTop = 0; }
    $('far').addEventListener('click', open);
    box.addEventListener('click', e => { if (e.target === box || e.target.closest('#farClose')) box.close(); }); // the backdrop too
    game.on(e => { if (!['keyDown', 'keyUp', 'knob', 'pick', 'cancel'].includes(e.type)) pill(); });
    pill();
    return { open };
  };
})(globalThis);
