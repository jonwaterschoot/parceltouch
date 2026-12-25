/* Wires the parts together and remembers progress in this browser. */
{
  const KEY = 'parceltouch', PT = globalThis.PT;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const game = PT.createGame(PT.levels);
  game.load(saved.game);
  const sound = PT.createSound(game), view = PT.createView(game);
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ game: game.save(), muted: sound.muted })); } catch {} };
  sound.mute(saved.muted === true);
  PT.createAutoplay(game, sound.untilBeat);
  const menu = PT.createMenu(game, sound, keep);
  PT.createInput(game, view, { menu: menu.open });
  game.on(keep);
  PT.game = game; // for trying commands from the browser console
}
