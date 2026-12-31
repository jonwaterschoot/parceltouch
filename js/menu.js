/* The menu: sound on or off, the scales you own to hear and choose, and the full reset. More scales are in the shop, js/shop.js. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const $ = id => document.getElementById(id);

  PT.createMenu = function (game, sound, keep, intro, ranks, transfer, far, login) {
    const g = game.state, box = $('menu');
    $('scales').innerHTML = PT.SCALES.map((s, i) => `<li><div><b>${s.name}</b><small>${s.mood}</small></div><button data-try="${i}" aria-label="Hear ${s.name}">Hear</button><button data-scale="${i}"></button></li>`).join('');
    // A reset cannot be undone, so it takes a second tap.
    const ask = on => { $('reset').hidden = on; $('sure').hidden = !on; };
    function render() {
      $('visit').hidden = $('visitFriend').hidden = g.arrived && !g.unwrapped; // the parcel first
      $('sound').textContent = sound.muted ? 'Sound off' : 'Sound on';
      $('sound').setAttribute('aria-pressed', !sound.muted);
      PT.art.write($('purse'), $('money').dataset.text);
      const ms = sound.delay();
      $('lag').textContent = ms === null ? '' : `Sound delay on this device: about ${ms} ms. Bluetooth can add more.`;
      for (const el of $('scales').querySelectorAll('[data-scale]')) {
        const i = +el.dataset.scale, s = PT.SCALES[i], mine = game.owns(i), on = game.scale() === i;
        el.closest('li').hidden = !mine;
        el.textContent = on ? 'Playing' : 'Use';
        el.setAttribute('aria-pressed', on);
        el.setAttribute('aria-label', on ? `${s.name}, playing` : `Use ${s.name}`);
      }
      const more = PT.SCALES.filter((_, i) => !game.owns(i)).length;
      $('moreScales').hidden = !more;
      $('whyOne').textContent = more === PT.SCALES.length - 1 ? 'You start with one scale. Trade cones for others in the shop, and you keep them.' : `The shop has ${more} more scale${more === 1 ? '' : 's'}.`;
    }
    box.addEventListener('click', e => {
      if (e.target === box) return box.close(); // the backdrop
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.try) sound.preview(+b.dataset.try);
      if (b.dataset.scale) game.send('scale', +b.dataset.scale);
      if (b.id === 'sound') { sound.mute(!sound.muted); keep(); }
      if (b.id === 'close') box.close();
      if (b.id === 'visit') { box.close(); game.send('room', 0); }
      if (b.id === 'visitFriend') { box.close(); game.send('room', 1); }
      if (b.id === 'about') { box.close(); return intro.open(); }
      if (b.id === 'openRanks') { box.close(); return ranks.open(); }
      if (b.id === 'openLogin') { box.close(); return login.open(); }
      if (b.id === 'openFar') { box.close(); return far.open(); }
      if (b.id === 'reset') { ask(true); $('keep').focus(); }
      if (b.id === 'keep') { ask(false); $('reset').focus(); }
      if (b.id === 'erase') { game.send('reset'); box.close(); }
      render();
    });
    return { open() { ask(false); transfer.reset(); render(); box.showModal(); setTimeout(render, 600); } };
  };
})(globalThis);
