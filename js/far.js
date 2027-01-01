/* The window How far you are, and the button above the racks that opens it. The numbers come from js/progress.js. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const $ = id => document.getElementById(id);

  // Where the game is kept, in one line. Empty when this browser does not keep it.
  const isKept = () => { try { return localStorage.getItem('parceltouch') !== null; } catch { return false; } };
  PT.keptWhere = () => !isKept() ? '' : PT.signedIn?.() ? 'Your progress is kept here and online.' : 'Your progress is kept in this browser.';

  PT.createFar = function (game, login) {
    const g = game.state, box = $('progress'), hunt = PT.pages.find(p => p.file === 'bugs.html');
    const plural = (n, w) => `${n} ${n === 1 ? w : w + 's'}`;
    // The bug hunt has its own page and save. It may have changed since this page was opened.
    function merged() {
      try { const n = JSON.parse(localStorage.getItem('parceltouch-bugs'))?.merged; return Number.isInteger(n) && n > 0 ? n : 0; } catch { return 0; }
    }
    function pill() {
      $('far').hidden = g.home || g.arrived || g.bankrupt;
      const p = PT.progress(game);
      $('far').innerHTML = p.minutes ? `<span>Step ${p.here + 1} of ${p.steps.length}</span><span>About ${PT.minutes(p.minutes)} left</span>` : 'How far you are';
    }
    function render() {
      const p = PT.progress(game, merged()), { studio, hunt: h } = p;
      $('farOrder').textContent = g.unwrapped ? 'This order is home.' : !p.minutes ? 'Your order is at the door.'
        : g.bankrupt ? 'The depot is bankrupt. The next run starts at stage 1.' : `Step ${p.here + 1} of ${p.steps.length}: ${p.steps[p.here].name.toLowerCase()}. About ${PT.minutes(p.minutes)} to your door.`;
      $('farStages').innerHTML = p.steps.map((s, i) => `<li class="${s.done === s.total ? 'past' : ''}${i === p.here ? ' now' : ''}">${s.ducks ? PT.art.duck : `<b>${p.stages.indexOf(s) + 1}</b>`}<span>${s.name}<i class="bar-of"><i style="width:${s.done / s.total * 100}%"></i></i></span>`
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
    // It is the browser's own storage, not a cookie. Safari may empty it when you use it for a week without coming back here.
    function kept() {
      const on = PT.online?.();
      $('farKept').textContent = !isKept() ? 'This browser does not keep your game. Allow site data for this page, then reload.'
        : on ? `In this browser after every move, and online with your Discord account, ${on.who}.${on.at ? ` Last saved online on ${on.at}.` : ''}`
        : 'In this browser, on this device, after every move. Close the page when you like and go on later.';
      $('farLogin').hidden = !login || !PT.DISCORD || !PT.BOARD;
      $('farLogin').textContent = on ? 'Discord and online copy' : 'Sign in with Discord';
      $('farRisk').textContent = on ? 'Sign in on another device to go on there.' : `Clearing the data of this browser erases it, and some browsers do that when you stay away for a week or more. ${$('farLogin').hidden ? '' : 'Signed in, it is also online, for your other devices. '}Save my game in the Menu makes a file.`;
    }
    $('farLogin').addEventListener('click', () => { box.close(); login.open(); });
    if (hunt) Object.assign($('farPlay'), { href: hunt.file, textContent: hunt.play });
    function open() { render(); kept(); box.showModal(); box.scrollTop = 0; }
    $('far').addEventListener('click', open);
    box.addEventListener('click', e => { if (e.target === box || e.target.closest('#farClose')) box.close(); }); // the backdrop too
    game.on(e => { if (!['keyDown', 'keyUp', 'knob', 'pick', 'cancel'].includes(e.type)) pill(); });
    pill();
    if (PT.home) PT.go.far = open;
  };
})(globalThis);
