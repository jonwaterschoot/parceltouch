/* The shop: things to trade cones for. The page keeps nothing itself: it reads the save of the parcel game,
   lets the game's own rules trade, and writes it back.
   Every sort of thing gets a shelf in shop.html, and its cards here: the scales, and PT.DECOR for the studio. */
{
  const KEY = 'parceltouch', PT = globalThis.PT, S = PT.SCALES, D = PT.DECOR, { metres, holds } = PT.collection;
  const $ = id => document.getElementById(id);
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  for (const [k, v] of Object.entries(PT.art.colours)) document.documentElement.style.setProperty('--' + k, v);
  $('owl').innerHTML = PT.art.courier;
  document.querySelectorAll('.sign').forEach(el => PT.art.write(el, '¤'));

  const seed = crypto.getRandomValues(new Uint32Array(1))[0] || 1; // for somebody who comes here before the first stage
  let closed = false; // true once the online copy of the game came in its place
  // Read again before every use: the game may be open in another tab.
  function depot() {
    const save = read(), game = PT.createGame(PT.levels, seed);
    game.load(save.game);
    return { save, game };
  }
  // The sound follows a game of its own in which nothing is sorted, so there are no loops here.
  const quiet = PT.createGame(PT.levels, 1, true);
  quiet.send('scale', depot().game.scale());
  const sound = PT.createSound(quiet);
  sound.mute(read().muted === true);

  $('wares').innerHTML = S.map((s, i) => `<li class="ware"><h3><span>${s.name}</span><small></small></h3>
    <div class="tune" aria-hidden="true">${Array.from({ length: 12 }, (_, n) => `<i style="--n12:${n}"${s.steps.includes(n) ? ' class="in"' : ''}></i>`).join('')}</div>
    <p>${s.mood[0].toUpperCase() + s.mood.slice(1)}. ${s.steps.length} notes.</p>
    <div class="deal"><button data-try="${i}" aria-label="Hear ${s.name}">Hear</button><button data-scale="${i}"></button></div></li>`).join('');

  const card = (d, i) => `<li class="ware"><h3><span>${d.name}</span><small></small></h3>
    <canvas class="look${d.prices.length > 1 ? ' all' : ''}" aria-hidden="true"></canvas><p>${d.text || ''}</p>
    <div class="deal one"><button data-decor="${i}"></button></div></li>`;
  D.forEach((d, i) => $(d.group === 'carpet' ? 'carpets' : 'decor').insertAdjacentHTML('beforeend', card(d, i)));
  const cards = D.map((_, i) => document.querySelector(`[data-decor="${i}"]`).closest('li')); // in the order of D
  // Which part of the room shows it: the middle, and the width. Half as high.
  const LOOK = { speakers: [0, 110, 280], sub: [160, 150, 96], fridge: [234, 100, 120], pinball: [-194, 134, 144], panels: [0, 66, 132], 'paint-moss': [180, 64, 128], 'paint-brick': [180, 64, 128], 'paint-ochre': [180, 64, 128] };
  const stage = document.createElement('canvas');
  let shown = '';
  // Your own room with that thing in it. The bigger room is there as a whole, one step ahead.
  function pictures(g) {
    const now = JSON.stringify([g.size, g.decor, g.opened]);
    if (now === shown) return;
    shown = now;
    D.forEach((d, i) => {
      const c = cards[i].querySelector('canvas'), x = d.group === 'carpet' ? [0, 158, 150] : LOOK[d.id], size = x ? g.size : Math.min(g.size + 1, holds.length - 1), decor = { ...g.decor };
      if (d.group) for (const o of D) if (o.group === d.group) decor[o.id] = false;
      if (x) decor[d.id] = true;
      const W = stage.width = PT.studio.width(size), H = stage.height = PT.studio.H;
      PT.studio.draw(stage, { phase: 'home', t: 1, T: 5, count: Math.min(g.opened, holds[size]), on: [], computer: true, size, decor });
      const [mx, my, w] = x || [0, H / 2, W], h = x ? w / 2 : H;
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(stage, W / 2 + mx - w / 2, Math.max(0, Math.min(H - h, my - h / 2)), w, h, 0, 0, w, h);
    });
  }

  const say = text => PT.art.write($('status'), text);
  function render() {
    const { game } = depot(), { state: { money }, bankrupt } = game.state, have = S.filter((_, i) => game.owns(i)).length;
    PT.art.write($('money'), `¤${money}`);
    $('money').classList.toggle('low', money < 0);
    $('why').textContent = have === 1 ? `You start with one scale, ${S[0].name}. It has no notes that clash, so every tap fits. The others change the mood of all sounds, and each costs cones, once. Hear them first, that is free.`
      : have < S.length ? `You own ${have} of the ${S.length} scales. Change between them here, in the Menu of Parcels or with the Scale knob.`
      : 'You own every scale. Change between them here, in the Menu of Parcels or with the Scale knob.';
    [...$('wares').children].forEach((li, i) => {
      const { name, price } = S[i], mine = game.owns(i), on = game.scale() === i, b = li.querySelector('[data-scale]');
      li.classList.toggle('mine', mine);
      li.classList.toggle('on', on);
      b.className = mine ? '' : 'trade';
      PT.art.write(li.querySelector('small'), on ? 'in use' : mine ? 'yours' : `¤${price}`);
      PT.art.write(b, on ? 'In use' : mine ? 'Use' : bankrupt ? 'Bankrupt' : money < price ? `¤${price - money} short` : `Trade ¤${price}`);
      b.disabled = !mine && (bankrupt || money < price);
      b.setAttribute('aria-pressed', on);
      b.setAttribute('aria-label', on ? `${name}, in use` : mine ? `Use ${name}` : b.disabled ? `${name} costs ${price} cones, not enough cones yet` : `Trade ${price} cones for ${name}`);
    });
    const g = game.state;
    pictures(g);
    $('roomy').textContent = `Your room is ${metres(g.size)} metres wide and has space for ${holds[g.size]} instruments.`;
    cards.forEach((li, i) => {
      const d = D[i], steps = d.prices.length > 1, full = steps && g.size >= d.prices.length, mine = steps ? full : d.id in g.decor, on = full || g.decor[d.id] === true;
      const price = d.prices[steps ? g.size : 0], b = li.querySelector('button'), short = !mine && (bankrupt || money < price);
      li.classList.toggle('mine', mine);
      li.classList.toggle('on', on);
      if (steps) li.querySelector('p').textContent = full ? `${metres(g.size)} metres. The builders went home.` : `From ${metres(g.size)} to ${metres(g.size + 1)} metres wide, with tables for ${holds[g.size + 1] - holds[g.size]} more instruments.`;
      PT.art.write(li.querySelector('small'), full ? 'done' : on ? d.tint ? 'on the wall' : 'in your studio' : mine ? 'yours' : `¤${price}`);
      b.className = mine ? '' : 'trade';
      b.disabled = full || short;
      const does = full ? 'As big as it gets' : on ? d.tint ? 'Back to bare walls' : 'Put away' : mine ? d.tint ? 'Paint the walls' : d.group ? 'Roll it out' : 'Put it back' : '';
      PT.art.write(b, does || (bankrupt ? 'Bankrupt' : short ? `¤${price - money} short` : `Trade ¤${price}`));
      b.setAttribute('aria-label', does ? `${does}: ${d.name}` : short ? `${d.name} costs ${price} cones, not enough cones yet` : `Trade ${price} cones for ${d.name}`);
    });
    $('sound').textContent = sound.muted ? 'Sound off' : 'Sound on';
    $('sound').setAttribute('aria-pressed', !sound.muted);
  }
  function keep(save, game) {
    if (closed) return false;
    try { localStorage.setItem(KEY, JSON.stringify({ ...save, game: game.save(), hired: true })); return true; } catch { say('This browser does not keep saves. Allow site data for this page, then try again.'); return false; }
  }
  // hired tells a parcel game in another tab to read its save again, as after hiring a developer.
  function choose(i) {
    const { save, game } = depot(), had = game.owns(i);
    game.send('scale', i);
    if (game.scale() !== i) return say(`${S[i].name} costs ¤${S[i].price}. Clean loads earn cones.`);
    if (!keep(save, game)) return;
    quiet.send('scale', i);
    say(had ? `The game now plays in ${S[i].name}.` : `${S[i].name} is yours, and the game now plays in it.`);
  }
  function furnish(i) {
    const { save, game } = depot(), d = D[i];
    let did = null;
    game.on(e => { did = e; });
    game.send('decor', i);
    if (did?.type !== 'decor') return say(`Not enough cones for ${d.name}. Clean loads earn cones.`);
    if (!keep(save, game)) return;
    const { size, decor } = game.state;
    say(d.prices.length > 1 ? `The builders are done. Your studio is now ${metres(size)} metres wide.`
      : !decor[d.id] ? d.tint ? 'The walls are bare again. The paint stays yours.' : `${d.name}: put away. Still yours.`
      : d.tint ? `Your studio now has ${d.name.toLowerCase()} on its walls.` : did.fresh ? `${d.name}: delivered to your studio, and not even late.` : `${d.name}: back in your studio.`);
  }
  function hear(i) {
    if (sound.muted) return say('Sound is off. Turn it on next to this line.');
    sound.preview(i);
    const tune = $('wares').children[i].querySelector('.tune');
    tune.classList.remove('plays');
    void tune.offsetWidth; // starts the animation again
    tune.classList.add('plays');
  }
  document.querySelector('main').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.try) hear(+b.dataset.try);
    if (b.dataset.scale) choose(+b.dataset.scale);
    if (b.dataset.decor) furnish(+b.dataset.decor);
    if (b.id === 'sound') { sound.mute(!sound.muted); say(''); }
    render();
  });
  addEventListener('storage', e => { if (e.key === KEY) render(); });
  addEventListener('pageshow', e => { if (e.persisted) render(); });
  PT.createLogin(() => { closed = true; }); // keeps the online copy up to date
  render();
}
