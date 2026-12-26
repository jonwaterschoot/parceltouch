/* Wires the parts together and remembers progress in this browser. */
{
  const KEY = 'parceltouch', PT = globalThis.PT;
  const $ = id => document.getElementById(id);
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const game = PT.createGame(PT.levels);
  game.load(saved.game);
  const sound = PT.createSound(game), view = PT.createView(game);
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ game: game.save(), muted: sound.muted, hideTouch: document.body.classList.contains('solo') })); } catch {} };
  sound.mute(saved.muted === true);
  PT.createAutoplay(game, sound.untilBeat);
  const menu = PT.createMenu(game, sound, keep);
  const input = PT.createInput(game, view, { menu: menu.open });
  const device = PT.createDevice(game, sound, view, input, PT.createOled(game));
  const midi = PT.createMidi(device, text => { for (const el of document.querySelectorAll('.midi')) el.textContent = text; });
  const solo = on => { document.body.classList.toggle('solo', on); $('mirror').setAttribute('aria-pressed', !on); };
  solo(saved.hideTouch === true);
  document.addEventListener('click', e => {
    if (e.target.closest('.connect')) midi.connect();
    if (e.target.closest('#mirror, #hide')) { solo(!document.body.classList.contains('solo')); keep(); }
  });
  game.on(keep);
  PT.game = game; // for trying commands from the browser console
}
