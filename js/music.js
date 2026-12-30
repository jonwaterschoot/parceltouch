/* The page plays by itself, on and on, as music: ?play=music in the address of the parcel game or the bug hunt.
   Nothing is earned, paid or kept, so the player's own game waits as it was. PT.music, from js/places.js, says that it is on.
   js/autoplay.js goes from stage to stage, and js/hunt.js from round to round. js/sound.js also plays on behind other tabs. */
(function (root) {
  const PT = root.PT = root.PT || {};
  // Keeps the screen on, because a phone stops the page with it. say: shows a line, for when the browser waits for a tap.
  PT.stayAwake = function (sound, say) {
    const ask = () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); }; // the browser lets go of it when the page is hidden
    ask();
    document.addEventListener('visibilitychange', ask);
    setTimeout(() => { if (!sound.muted && sound.delay() === null) say('Tap this line to start the sound.'); }, 1500);
  };
})(globalThis);
