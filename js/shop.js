/* The shop: things to trade cones for. The page keeps nothing itself: it reads the save of the parcel game,
   lets the game's own rules trade, and writes it back.
   Every sort of thing gets a shelf in shop.html, and its cards here. For now that is only the scales. */
{
  const KEY = 'parceltouch', PT = globalThis.PT, S = PT.SCALES;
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

  const say = text => PT.art.write($('status'), text);
  function render() {
    const { game } = depot(), { state: { money }, bankrupt } = game.state, have = S.filter((_, i) => game.owns(i)).length;
    PT.art.write($('money'), `¤${money}`);
    $('money').classList.toggle('low', money < 0);
    $('why').textContent = have === 1 ? `You start with one scale, ${S[0].name}. It has no notes that clash, so every tap fits. The others change the mood of all sounds, and each costs cones, once. Hear them first, that is free.`
      : have < S.length ? `You own ${have} of the ${S.length} scales. Change between them here, in the Menu of the game or with the Scale knob.`
      : 'You own every scale. Change between them here, in the Menu of the game or with the Scale knob.';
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
    $('sound').textContent = sound.muted ? 'Sound off' : 'Sound on';
    $('sound').setAttribute('aria-pressed', !sound.muted);
  }
  // hired tells a parcel game in another tab to read its save again, as after hiring a developer.
  function choose(i) {
    const { save, game } = depot(), had = game.owns(i);
    game.send('scale', i);
    if (game.scale() !== i) return say(`${S[i].name} costs ¤${S[i].price}. Clean loads earn cones.`);
    if (closed) return;
    try { localStorage.setItem(KEY, JSON.stringify({ ...save, game: game.save(), hired: true })); } catch { return say('This browser does not keep saves. Allow site data for this page, then try again.'); }
    quiet.send('scale', i);
    say(had ? `The game now plays in ${S[i].name}.` : `${S[i].name} is yours, and the game now plays in it.`);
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
    if (b.id === 'sound') { sound.mute(!sound.muted); say(''); }
    render();
  });
  addEventListener('storage', e => { if (e.key === KEY) render(); });
  addEventListener('pageshow', e => { if (e.persisted) render(); });
  PT.createLogin(() => { closed = true; }); // keeps the online copy up to date
  render();
}
