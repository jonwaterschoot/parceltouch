/* Wires the parts together and remembers progress in this browser.
   index.html?play=1 to 5 plays one stage from the playground, and ?play=music plays by itself: the run that is kept in the browser stays as it is. */
{
  const KEY = 'parceltouch', PT = globalThis.PT;
  const $ = id => document.getElementById(id);
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const trial = PT.music ? 1 : Math.min(PT.trial, PT.levels.length); // 0: the player's own run
  const game = PT.createGame(PT.levels, crypto.getRandomValues(new Uint32Array(1))[0] || 1, trial > 0, PT.music);
  if (trial) { game.send('tempo', saved.game?.tempo); game.send('scale', PT.SCALES.findIndex(s => s.id === saved.game?.scale)); game.send('level', trial - 1); } else game.load(saved.game);
  const sound = PT.createSound(game);
  PT.createFriend(game, sound); // before the view, which measures the space its controls leave
  const view = PT.createView(game);
  PT.createTape(game, sound, view);
  const ducks = PT.createDucks(game, sound, view);
  sound.onBand(view.light);
  let seen = saved.intro === true; // the intro opens by itself only once
  let closed = false; // true once another game was opened from a file
  const keep = () => { if (!closed && !trial) try { localStorage.setItem(KEY, JSON.stringify({ game: game.save(), muted: sound.muted, hideTouch: document.body.classList.contains('solo'), intro: seen })); } catch {} };
  sound.mute(saved.muted === true);
  const intro = PT.createIntro(() => { seen = true; keep(); }, () => { game.send('room', 1); });
  const ranks = PT.createRanks('order', game, view.scoreboard);
  const transfer = PT.createTransfer(() => { ranks.key(); keep(); }, () => { closed = true; });
  const login = trial ? null : PT.createLogin(() => { closed = true; });
  PT.createFar(game, login);
  const menu = PT.createMenu(game, sound, keep, intro, transfer);
  PT.createLaunch(game, ranks);
  const input = PT.createInput(game, view, { menu: menu.open });
  const device = PT.createDevice(game, sound, view, input, PT.createOled(game), ducks);
  const midi = PT.createMidi(device, text => { for (const el of document.querySelectorAll('.midi')) el.textContent = text; });
  const solo = on => { document.body.classList.toggle('solo', on); $('mirror').setAttribute('aria-pressed', !on); };
  solo(saved.hideTouch === true);
  document.addEventListener('click', e => {
    if (e.target.closest('.connect')) midi.connect();
    const flip = e.target.closest('#mirror, #hide, #show');
    if (!flip) return;
    solo(!document.body.classList.contains('solo'));
    keep();
    if (flip.id !== 'mirror') $(flip.id === 'hide' ? 'show' : 'hide').focus({ preventScroll: true }); // the pressed button is gone
  });
  game.on(e => { if (e.type !== 'keyDown' && e.type !== 'keyUp' && e.type !== 'knob') keep(); });
  game.on(e => { if (e.type === 'won') PT.counted('stage'); });
  // The bug hunt spent cones while this page was open or kept by the browser: start again from the save.
  const hired = () => { if (!trial) try { if (JSON.parse(localStorage.getItem(KEY))?.hired) location.reload(); } catch {} };
  addEventListener('storage', e => { if (e.key === KEY) hired(); });
  addEventListener('pageshow', e => { if (e.persisted) hired(); });
  // index.html#friend skips the game, and #studio goes to your own room. The Menu of another page can also open a window here, such as #far: see PT.go.
  if (!trial && !login.arrives) {
    const to = location.hash.slice(1), windows = !['rooms', 'studio', 'friend'].includes(to);
    if (Object.hasOwn(PT.go, to)) { if (windows) history.replaceState(null, '', location.pathname); PT.go[to](); } // a reload does not open the window again
    else if (!seen) intro.open();
  }
  // The studio is a page of its own in the same file, so the tape and the sound go on: with its own address, and its own place in the header.
  // Parcels in the header leads back to the stage, or to the own studio with an order that just came.
  if (PT.home) {
    const g = game.state, pages = document.querySelectorAll('[href="index.html"]'), studio = document.querySelector('.swap [data-go=rooms]');
    const show = () => {
      const to = location.pathname + location.search + (g.home ? g.friend ? '#friend' : '#studio' : '');
      if (location.pathname + location.search + location.hash !== to) history.replaceState(history.state, '', to);
      for (const el of pages) if (g.home) el.removeAttribute('aria-current'); else el.setAttribute('aria-current', 'page');
      if (g.home) studio.setAttribute('aria-current', 'page'); else studio.removeAttribute('aria-current');
    };
    for (const el of pages) el.dataset.go = 'parcels';
    PT.go.parcels = () => { if (g.home) game.send('home'); };
    game.on(e => { if (['home', 'level', 'arrived', 'unwrap'].includes(e.type)) show(); });
    show();
  }
  const loop = PT.music ? PT.createLoop(game, sound, midi, view.say, device.draw) : null;
  const autoplay = PT.createAutoplay(game, sound.untilBeat, loop?.open);
  if (loop) { autoplay.start(); PT.stayAwake(sound, view.say); }
  PT.game = game; // for trying commands from the browser console
}
