/* Save my game and Open my game: one file with everything this browser remembers, to go on somewhere else.
   It holds the key of the leaderboard too, so whoever has the file can use that nickname. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const $ = id => document.getElementById(id);
  const KEYS = ['parceltouch', 'parceltouch-bugs', 'parceltouch-rank', 'parceltouch-pinball']; // the browser's entries: the game, the bug hunt, who you are on the leaderboard, and the sounds of pinball
  const MOST = 2e6; // characters
  const plain = x => !!x && typeof x === 'object' && !Array.isArray(x);

  const read = k => { try { const x = JSON.parse(localStorage.getItem(k)); return plain(x) ? x : null; } catch { return null; } };
  // Everything as the text of a file, or null when this browser keeps nothing. bare: without who you are, for the online copy.
  PT.packSave = function (bare) {
    const saves = {};
    for (const k of KEYS) { const x = read(k); if (x) saves[k] = x; }
    if (!saves.parceltouch) return null;
    if (bare) { delete saves.parceltouch.ranks; const { key, name, ...rest } = saves['parceltouch-rank'] || {}; saves['parceltouch-rank'] = rest; }
    return JSON.stringify({ app: 'parceltouch', v: 1, saves });
  };
  // Puts entries in this browser, in place of what is there. same: who you are stays. Throws when there is no room.
  PT.putSave = function (saves, same) {
    if (same) { const { key = '', name = '' } = read('parceltouch-rank') || {}; saves = { ...saves, 'parceltouch-rank': { ...saves['parceltouch-rank'], key, name } }; }
    for (const k of KEYS) if (saves[k]) localStorage.setItem(k, JSON.stringify(saves[k])); else localStorage.removeItem(k);
  };

  // The entries in a file, or null when it is not a saved game. The text may hold anything.
  PT.readSave = function (text) {
    let d;
    try { d = JSON.parse(text); } catch { return null; }
    if (!plain(d) || d.app !== 'parceltouch' || d.v !== 1 || !plain(d.saves) || !plain(d.saves.parceltouch)) return null;
    try { PT.createGame(PT.levels).load(d.saves.parceltouch.game); } catch { return null; } // a save that breaks the game would stay broken
    return Object.fromEntries(KEYS.filter(k => plain(d.saves[k])).map(k => [k, d.saves[k]]));
  };

  // ready: stores the game as it is now. close: stops the page from storing anything after that.
  PT.createTransfer = function (ready, close) {
    const say = text => { $('fileSay').textContent = text; };
    let found = null;
    const ask = on => { $('replace').hidden = !on; $('files').hidden = on; };
    function save() {
      ready();
      const text = PT.packSave();
      if (!text) return say('This browser does not keep saves. Allow site data for this page, then try again.');
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      Object.assign(document.createElement('a'), { href: url, download: 'parceltouch-save.json' }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      say('Saved as parceltouch-save.json. Open it on the other device.');
    }
    $('saveFile').addEventListener('change', async e => {
      const file = e.target.files[0];
      e.target.value = ''; // so that the same file can be chosen again
      if (!file) return;
      found = file.size <= MOST ? PT.readSave(await file.text().catch(() => '')) : null;
      if (!found) return say('That is not a ParcelTouch game. Choose the parceltouch-save.json you saved.');
      say('');
      ask(true);
      $('keepMine').focus();
    });
    $('saveGame').addEventListener('click', save);
    $('openGame').addEventListener('click', () => $('saveFile').click());
    $('keepMine').addEventListener('click', () => { found = null; ask(false); $('openGame').focus(); });
    $('replaceMine').addEventListener('click', () => {
      close();
      try { PT.putSave(found, PT.signedIn?.()); } catch { return say('This browser has no room for the game. Allow site data for this page, then reload.'); }
      location.reload();
    });
    return { reset() { found = null; ask(false); say(''); } };
  };
})(globalThis);
