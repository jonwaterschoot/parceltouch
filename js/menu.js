/* The music menu: sound on or off, and scales to try, buy and choose. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const $ = id => document.getElementById(id);

  PT.createMenu = function (game, sound, keep) {
    const g = game.state, box = $('menu');
    $('scales').innerHTML = PT.SCALES.map((s, i) => `<li><div><b>${s.name}</b><small>${s.mood}</small></div><button data-try="${i}" aria-label="Hear ${s.name}">Hear</button><button data-scale="${i}"></button></li>`).join('');
    function render() {
      $('sound').textContent = sound.muted ? 'Sound off' : 'Sound on';
      $('sound').setAttribute('aria-pressed', !sound.muted);
      $('purse').textContent = `€${Math.max(0, g.state.money)}`;
      const ms = sound.delay();
      $('lag').textContent = ms === null ? '' : `Sound delay on this device: about ${ms} ms. Bluetooth can add more.`;
      for (const el of $('scales').querySelectorAll('[data-scale]')) {
        const i = +el.dataset.scale, s = PT.SCALES[i], mine = g.owned[i], on = g.scale === i;
        el.textContent = on ? 'Playing' : mine ? 'Use' : `Buy €${s.price}`;
        el.disabled = !mine && (g.bankrupt || g.state.money < s.price);
        el.setAttribute('aria-pressed', on);
        el.setAttribute('aria-label', on ? `${s.name}, playing` : mine ? `Use ${s.name}` : `Buy ${s.name} for €${s.price}`);
      }
    }
    box.addEventListener('click', e => {
      if (e.target === box) return box.close(); // the backdrop
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.try) sound.preview(+b.dataset.try);
      if (b.dataset.scale) game.send('scale', +b.dataset.scale);
      if (b.id === 'sound') { sound.mute(!sound.muted); keep(); }
      if (b.id === 'close') box.close();
      render();
    });
    return { open() { render(); box.showModal(); setTimeout(render, 600); } };
  };
})(globalThis);
