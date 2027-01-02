/* The part of the Menu that only the parcel game has: sound on or off, the scales you own to hear and choose, and the full reset. The rest is in js/places.js. More scales are in the shop, js/shop.js. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const $ = id => document.getElementById(id);

  PT.createMenu = function (game, sound, keep, intro, transfer) {
    const g = game.state, box = $('menu');
    $('scales').innerHTML = PT.SCALES.map((s, i) => `<li><div><b>${s.name}</b><small>${s.mood}</small></div><button data-try="${i}" aria-label="Hear ${s.name}">Hear</button><button data-scale="${i}"></button></li>`).join('');
    // A reset cannot be undone, so it takes a second tap.
    const ask = on => { $('reset').hidden = on; $('sure').hidden = !on; };
    function render() {
      for (const el of box.querySelectorAll('[data-go=studio], [data-go=friend]')) el.hidden = PT.home && g.arrived && !g.unwrapped; // the parcel first
      $('sound').textContent = sound.muted ? 'Sound off' : 'Sound on';
      $('sound').setAttribute('aria-pressed', !sound.muted);
      PT.art.write($('purse'), $('money').dataset.text);
      $('hear').textContent = `Tone when you choose an instrument: ${g.hear ? 'on' : 'off'}`;
      $('hear').setAttribute('aria-pressed', g.hear);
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
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.try) sound.preview(+b.dataset.try);
      if (b.dataset.scale) game.send('scale', +b.dataset.scale);
      if (b.id === 'sound') { sound.mute(!sound.muted); keep(); }
      if (b.id === 'hear') game.send('hear');
      if (b.id === 'reset') { ask(true); $('keep').focus(); }
      if (b.id === 'keep') { ask(false); $('reset').focus(); }
      if (b.id === 'erase') { game.send('reset'); box.close(); }
      render();
    });
    const open = () => { ask(false); transfer.reset(); render(); PT.openMenu(); setTimeout(render, 600); };
    PT.go.about = intro.open;
    if (PT.home) Object.assign(PT.go, { rooms() { game.send('room', g.opened ? 0 : 1); }, studio() { game.send('room', 0); }, friend() { game.send('room', 1); }, settings() { open(); $('sound').scrollIntoView(); } });
    return { open };
  };
})(globalThis);
