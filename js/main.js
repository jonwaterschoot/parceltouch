/* Wires the parts together and remembers progress in this browser. */
{
  const KEY = 'parceltouch', PT = globalThis.PT;
  const $ = id => document.getElementById(id);
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const game = PT.createGame(PT.levels, crypto.getRandomValues(new Uint32Array(1))[0] || 1);
  game.load(saved.game);
  const sound = PT.createSound(game);
  PT.createFriend(game, sound); // before the view, which measures the space its controls leave
  const view = PT.createView(game);
  sound.onBand(view.light);
  let seen = saved.intro === true; // the intro opens by itself only once
  let closed = false; // true once another game was opened from a file
  const keep = () => { if (!closed) try { localStorage.setItem(KEY, JSON.stringify({ game: game.save(), muted: sound.muted, hideTouch: document.body.classList.contains('solo'), intro: seen, ranks: ranks.save() })); } catch {} };
  sound.mute(saved.muted === true);
  PT.createAutoplay(game, sound.untilBeat);
  const intro = PT.createIntro(() => { seen = true; keep(); }, () => { game.send('room', 1); });
  const ranks = PT.createRanks(game, saved.ranks, () => keep());
  const transfer = PT.createTransfer(() => { ranks.key(); keep(); }, () => { closed = true; });
  const menu = PT.createMenu(game, sound, keep, intro, ranks, transfer, PT.createFar(game));
  const input = PT.createInput(game, view, { menu: menu.open });
  const device = PT.createDevice(game, sound, view, input, PT.createOled(game));
  const midi = PT.createMidi(device, text => { for (const el of document.querySelectorAll('.midi')) el.textContent = text; });
  const solo = on => { document.body.classList.toggle('solo', on); $('mirror').setAttribute('aria-pressed', !on); };
  solo(saved.hideTouch === true);
  document.addEventListener('click', e => {
    if (e.target.closest('.connect')) midi.connect();
    if (e.target.closest('#mirror, #hide')) { solo(!document.body.classList.contains('solo')); keep(); }
  });
  game.on(e => { if (e.type !== 'keyDown' && e.type !== 'keyUp' && e.type !== 'knob') keep(); });
  // The bug hunt spent cones while this page was open or kept by the browser: start again from the save.
  const hired = () => { try { if (JSON.parse(localStorage.getItem(KEY))?.hired) location.reload(); } catch {} };
  addEventListener('storage', e => { if (e.key === KEY) hired(); });
  addEventListener('pageshow', e => { if (e.persisted) hired(); });
  // index.html#friend skips the game.
  if (location.hash === '#friend') game.send('room', 1); else if (!seen) intro.open();
  PT.game = game; // for trying commands from the browser console
}
