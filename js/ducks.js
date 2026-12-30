/* The duck throw between two stages of the parcel game: wires js/yard.js to the game, with its texts, sounds and keys.
   The rules are those of the bug hunt, js/bugs.js and js/throw.js, one commit of it: g.ducks in js/game.js.
   All input goes through game.send(). js/device.js uses pots and fire() for the Simple Touch. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const $ = id => document.getElementById(id);

  PT.createDucks = function (game, sound, view) {
    const g = game.state, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let on = null, echo = 0.5; // the round on the page, and where the echo knob is
    const heard = [], changed = () => heard.forEach(fn => fn());
    $('yard').innerHTML = '<div id="clue"></div><div class="stage"></div><div id="caught" hidden></div>';
    const yard = PT.createYard($('yard').children[1], {
      still, parts: c => Object.values(PT.critters.parts(c)).flat(),
      aim() { hand(); if (on) sound.effects(yard.effects(echo)); changed(); },
      touch(e, kind) {
        if (e.type === 'bug') { sound.play('move', kind); view.say(pick(['Quack. That one is out of the box.', 'You explained it to the duck. Bug gone.', 'The duck found it.'])); }
        else if (e.type === 'feature') { sound.play('wrong'); view.glitch(); view.say('That was a feature. One more bug to catch.', true); }
        else sound.play('nothing');
      },
      landed(e, out) { if (e.bug && e.hurt) view.say('Off a feature and onto the bug. One fixed, one more to catch.'); else if (!e.bug && !e.hurt) view.say(out ? 'Gone. We have more ducks.' : 'Missed. The dots show how it flew.'); },
      ready() { hand(); changed(); },
    });
    const pick = list => list[Math.random() * list.length | 0];
    const playing = () => !!on && on.state.phase === 'hunt';
    // The Throw button. A disabled one would lose the focus and the space bar.
    function hand() {
      $('throw').setAttribute('aria-disabled', !playing() || !yard.ready());
      $('at').textContent = yard.said();
    }
    // What a bug looks like, above the picture.
    function issue() {
      const f = PT.FILES[on.state.file], [bug, feature] = PT.critters.examples(on.state.file), draw = list => list.map(([c]) => PT.critters.creature(c)).join('');
      $('clue').innerHTML = `<b></b><span>${draw([bug])} Bug</span><span>${draw([feature])} Feature</span>`;
      $('clue').firstChild.textContent = f.issue;
    }
    // All bugs are caught: a card over the picture says so, with the button to the next stage.
    // It gets the focus a moment later, so that a quick space bar for another duck does not press it.
    let late = 0;
    function card() {
      clearTimeout(late);
      const done = !!on && !playing();
      $('caught').hidden = !done;
      $('yard').classList.toggle('finished', done);
      if (!done) return;
      const s = on.state, n = g.level + 1, broken = s.broken ? ` ${s.broken} feature${s.broken === 1 ? '' : 's'} got a bump.` : '';
      $('caught').innerHTML = `<div>${PT.art.courier}<h3>All bugs caught</h3><p>${s.caught} bugs, ${s.ducks} ducks.${broken}</p><p>Stage ${n} of ${game.levels.length} is done.</p><button data-cmd="next">Next: ${game.levels[n].name} <kbd>N</kbd></button></div>`;
      late = setTimeout(() => $('caught').querySelector('button').focus(), 700); // this also scrolls to it on a low screen
    }
    function react(e) {
      if (e.type === 'show') { yard.show(); sound.play('pick', on.state.out[0].kind); hand(); }
      else if (e.type === 'throw') { yard.toss(e); sound.play('back'); hand(); }
    }
    // After every event of the game: whether a round began or ended.
    function sync() {
      if (on === g.ducks) return;
      const was = on;
      on = g.ducks;
      if (on) {
        on.on(react);
        issue();
        yard.open({ ...on, send: game.send });
        $('throw').focus({ preventScroll: true });
      } else if (was) yard.close();
      sound.effects(on ? yard.effects(echo) : null, echo);
      hand();
      card();
      changed();
    }
    const fire = () => { if (playing() && yard.ready()) game.send('throw', yard.aim, yard.force); };
    game.on(e => { sync(); if (e.type === 'caught') { sound.effects(null, echo); sound.play('packed'); card(); changed(); } });
    $('throw').addEventListener('click', fire);
    // Before the keys of the sorting, which have other uses for these.
    addEventListener('keydown', e => {
      if (!playing() || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return;
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], step = e.shiftKey ? 5 : 1;
      if (way && !e.target.closest?.('[type=range], [role=slider]')) yard.set(yard.aim + way[0] * step, yard.force + way[1] * step);
      else if (e.key === ' ' && !e.target.closest?.('button, a')) { if (!e.repeat) fire(); } else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);
    return {
      fire, set: yard.set,
      get on() { return !!on; }, ready: () => playing() && yard.ready(), playing,
      echo(v) { echo = v; if (playing()) sound.effects(yard.effects(echo)); else sound.echo(v); },
      pots: [
        { name: 'Aim', at: () => yard.aim / 127, turn: v => yard.set(v * 127, yard.force), text: yard.angle },
        { name: 'Force', at: () => yard.force / 127, turn: v => yard.set(yard.aim, v * 127), text: () => `${Math.round(yard.force / 1.27)}` },
      ],
      onChange: fn => heard.push(fn),
    };
  };
})(globalThis);
