/* Sign in with Discord, and the online copy of the game that comes with it. The copy is the file of js/transfer.js without the
   key and nickname. It is saved within a minute after a change and when you leave the page, and fetched when you come back.
   When this browser and the online copy both changed, you choose. The server side is in server/worker.mjs.
   Discord always answers to the page of the parcel game. A sign-in that began on another page goes back there after that. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const $ = id => document.getElementById(id);
  // who: your name on Discord, only kept here. at: the online copy this browser had last. sum: the game as it was then.
  // sending: the game that was sent last, in case the page closes before the answer. put: when a copy came in place of the game here.
  const KEY = 'parceltouch-login', WAY = 'parceltouch-login-way', EVERY = 6e4, MOST_LEAVING = 6e4; // browsers send up to 64 KB from a closing page
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const mine = () => { const x = read(KEY); return x && typeof x === 'object' && typeof x.who === 'string' ? x : null; };
  const write = change => { try { localStorage.setItem(KEY, JSON.stringify({ ...mine(), ...change })); } catch {} };
  // What this window says on the next page, in the same tab.
  const HELLO = 'parceltouch-login-hello';
  const greet = text => { try { sessionStorage.setItem(HELLO, text); } catch {} };
  const greeting = () => { try { const text = sessionStorage.getItem(HELLO); sessionStorage.removeItem(HELLO); return text; } catch { return null; } };
  PT.signedIn = () => !!mine();
  PT.online = () => { const x = mine(); return x && { who: x.who, at: x.at ? time(x.at) : '' }; }; // for the window How far you are
  PT.signedOut = () => { try { localStorage.removeItem(KEY); } catch {} };

  const sum = text => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return `${text.length}.${a >>> 0}.${b >>> 0}`; };
  const base64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  const random = () => base64(crypto.getRandomValues(new Uint8Array(32)));
  const time = at => new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  // Nothing played yet, so an online copy may come in its place without a question.
  const isFresh = saves => { const g = saves?.parceltouch?.game; return (!g || (!g.level && !g.acts?.length && !g.best && !g.log?.length && !g.arrived)) && !saves?.['parceltouch-bugs']?.merged && !saves?.['parceltouch-rank']?.prs?.length; };
  function about(saves) {
    const g = saves?.parceltouch?.game || {}, prs = saves?.['parceltouch-bugs']?.merged || 0;
    return `${g.unwrapped ? 'parcel opened' : `stage ${(g.level || 0) + 1} of ${PT.levels.length}`}, ${prs} pull request${prs === 1 ? '' : 's'}`;
  }

  const HTML = `<dialog id="login" aria-labelledby="loginTitle"><div class="sheet">
    <div class="bar"><h2 id="loginTitle">Your game online</h2><button id="loginClose" aria-label="Close">Close</button></div>
    <p id="loginSay" role="status"></p>
    <div id="loginOut" class="sheet-part"><p>Sign in to keep your game, nickname and scores online, and go on in another browser. You can play without it too.</p>
      <button id="loginGo">Sign in with Discord</button>
      <small>ParcelTouch asks Discord for your account number and name, not for your email or servers. <a href="privacy.html">What is kept</a></small></div>
    <div id="loginIn" class="sheet-part"><p id="loginWho"></p>
      <small>Your game is saved online while you play. Sign in on another device to go on there. <a href="privacy.html">What is kept</a></small>
      <button id="loginLeave">Sign out</button>
      <button id="loginForget">Delete my online data</button></div>
    <div id="loginSure" class="two" role="group" aria-label="Delete my online data"><p>Delete the online copy of your game, your nickname, your scores and the link with Discord? The game in this browser stays.</p><button id="loginGone">Delete</button><button id="loginStay">Keep them</button></div>
    <div id="loginWhich" class="two" role="group" aria-label="Which game"><p>There are two games. Which one do you want to go on with? The other one is erased.</p><p id="loginThere"></p><p id="loginHere"></p><button id="loginUse">Online game</button><button id="loginKeep">This browser's game</button></div>
  </div></dialog>`;
  const why = {
    discord: 'Discord did not confirm the sign-in. Wait a minute, then sign in again.',
    'no login': 'Signing in is not set up yet. Save my game in the Menu works without it.',
    busy: 'Too much at once. Wait a minute, then try again.',
    save: 'This game is too big for the online copy. Use Save my game in the Menu.',
  };
  const problem = x => why[x.error] || 'The server does not answer. Check your connection and try again.';

  // close: stops the page from storing anything, because another game comes in its place.
  // quiet: a page without the game on it, which only signs in and never starts again by itself.
  PT.createLogin = function (close, quiet) {
    const button = $('openLogin'), on = !!(PT.DISCORD && PT.BOARD);
    if (!on) return { open() {} };
    document.body.insertAdjacentHTML('beforeend', HTML);
    const box = $('login');
    let busy = false, sure = false, copy = null, from = ''; // copy: the online game that waits for a choice. from: the page where the sign-in began, when it was not this one
    const say = text => { $('loginSay').textContent = text; };

    function render() {
      const x = mine();
      if (button) { button.hidden = false; button.textContent = x ? 'Your game online' : 'Sign in with Discord'; }
      $('loginOut').hidden = !!x;
      $('loginIn').hidden = !x || sure || !!copy;
      $('loginSure').hidden = !x || !sure;
      $('loginWhich').hidden = !copy;
      if (x) $('loginWho').textContent = `Signed in with Discord as ${x.who}.${x.at ? ` Saved online on ${time(x.at)}.` : ''}`;
      for (const b of box.querySelectorAll('.sheet button:not(#loginClose)')) b.disabled = busy;
    }
    const show = () => { render(); if (!box.open) { box.showModal(); box.scrollTop = 0; } };

    async function ask(path, body, leaving) {
      busy = true; render();
      try {
        const res = await fetch(PT.BOARD + path, { method: 'POST', body: JSON.stringify({ key: PT.rank.read().key, ...body }), ...(leaving ? { keepalive: true } : { signal: AbortSignal.timeout(20000) }) });
        const x = await res.json();
        if (x.error === 'out') PT.signedOut(); // deleted from another browser
        return x;
      } catch { return { error: 'away' }; } finally { busy = false; render(); }
    }

    // Puts the online game in this browser and starts the page again with it.
    function use({ text, saves, at }) {
      close();
      try { PT.putSave(saves, true); } catch { say('This browser has no room for the game. Allow site data for this page, then reload.'); return false; }
      write({ at, sum: sum(PT.packSave(true)), sending: '', put: Date.now() });
      if (box.open) greet('Your online game is here.');
      if (from) location.href = from; else location.reload();
    }
    // What to do with an online copy that this browser did not have yet.
    function meet({ save, at }) {
      const text = PT.packSave(true), x = mine(), here = text ? sum(text) : '', there = save ? sum(save) : '';
      if (!save) { write({ at }); return push(); }
      if (here === there) return write({ at, sum: here, sending: '' });
      if (there === x.sending) { write({ at, sum: there, sending: '' }); return push(); } // sent from here, by a page that closed
      const saves = PT.readSave(save);
      if (!saves) return say('The online copy cannot be read. Reload the page, or the game here is older than the copy.');
      const local = text && JSON.parse(text).saves;
      if (here === x.sum || isFresh(local)) return use({ saves, at }) !== false;
      copy = { saves, at };
      $('loginThere').textContent = `Online: ${about(saves)}, saved on ${time(at)}.`;
      $('loginHere').textContent = `In this browser: ${about(local)}.`;
      say('');
      show();
    }
    // Back to where the sign-in began, with what this window says.
    function goBack(text) {
      if (!from || copy) return say(text);
      greet(text);
      location.href = from;
    }
    async function pull() {
      const x = mine();
      if (!x || busy || copy) return;
      const y = await ask('/open', { was: x.at });
      if (y.error || !mine()) return;
      if (y.name && y.name !== PT.rank.read().name) PT.rank.write({ name: y.name });
      if (y.at !== mine().at) await meet(y); else await push();
    }
    async function push(leaving) {
      const x = mine(), text = x && !busy && !copy && PT.packSave(true), now = text && sum(text);
      if (!text || now === x.sum) return;
      const body = { save: text, was: x.at };
      write({ sending: now });
      const y = await ask('/save', body, leaving && text.length < MOST_LEAVING);
      if (y.at) write({ at: y.at, sum: now, sending: '' });
      else if (y.error === 'newer' && !leaving) await pull();
      else if (y.error && y.error !== 'newer') say(problem(y));
      render();
    }

    // To Discord. state and verifier prove that the answer belongs to this browser: without them, somebody else could sign you in as them.
    async function go() {
      const state = random(), verifier = random();
      PT.rank.write({ key: PT.rank.read().key || crypto.randomUUID() });
      try { localStorage.setItem(WAY, JSON.stringify({ state, verifier, at: Date.now(), from: button ? '' : location.pathname })); } catch { return say('This browser does not keep saves. Allow site data for this page, then try again.'); }
      const code_challenge = base64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
      location.href = 'https://discord.com/oauth2/authorize?' + new URLSearchParams({ response_type: 'code', client_id: PT.DISCORD, scope: 'identify', redirect_uri: new URL('.', location.href).href, state, code_challenge, code_challenge_method: 'S256' });
    }
    // Back from Discord.
    async function arrive(query) {
      const way = read(WAY);
      try { localStorage.removeItem(WAY); } catch {}
      history.replaceState(null, '', location.pathname);
      show();
      if (way?.state === query.get('state') && /^\/[\w/-]+\.html$/.test(way.from)) from = way.from;
      if (query.get('error')) return goBack('You did not sign in. Your game stays in this browser.');
      if (!way || way.state !== query.get('state') || Date.now() - way.at > 6e5) return say('This sign-in is too old or began in another browser. Sign in again.');
      say('Signing in.');
      const x = await ask('/login', { code: query.get('code'), verifier: way.verifier });
      if (x.error) return goBack(problem(x));
      write({ who: x.who, at: x.at, sum: '', sending: '' });
      PT.rank.write({ name: x.name });
      say('You are signed in.');
      const moving = meet(x); // true: another game comes, and the page with it
      if (moving === true) return;
      await moving;
      render();
      if (from) goBack('You are signed in.');
    }

    box.addEventListener('click', async e => {
      if (e.target === box) return box.close(); // the backdrop
      const id = e.target.closest('button')?.id;
      if (id === 'loginClose') box.close();
      if (id === 'loginGo') go();
      if (id === 'loginUse') use(copy);
      if (id === 'loginKeep') { write({ at: copy.at, sum: '' }); copy = null; await push(); render(); if (from) goBack('You are signed in.'); }
      if (id === 'loginForget') { sure = true; render(); $('loginStay').focus(); }
      if (id === 'loginStay') { sure = false; render(); $('loginForget').focus(); }
      if (id === 'loginLeave' || id === 'loginGone') {
        const gone = id === 'loginGone';
        if (!gone) { await push(); if (copy) return; } // the last changes go along
        const x = await ask(gone ? '/forget' : '/leave');
        if (x.error) return say(problem(x));
        PT.signedOut();
        PT.rank.write({ key: '', name: '' }); // they belong to the account
        sure = false;
        say(gone ? 'Your online data is deleted. The game in this browser stays.' : 'You are signed out. The game stays in this browser too.');
        render();
      }
    });
    box.addEventListener('close', () => { say(''); sure = false; });

    let asked = 0;
    const back = () => { if (Date.now() - asked > 2e4) { asked = Date.now(); pull(); } };
    if (!quiet) document.addEventListener('visibilitychange', () => { if (document.hidden) push(true); else back(); });
    if (!quiet) setInterval(() => { if (!document.hidden) push(); }, EVERY);
    // Another tab put the online game in this browser: this page would write its old one over it.
    addEventListener('storage', e => { if (!quiet && e.key === KEY && e.newValue && JSON.parse(e.newValue).put !== JSON.parse(e.oldValue || '{}').put) { close(); location.reload(); } else if (e.key === KEY) render(); });

    render();
    const hello = greeting();
    if (hello) { show(); say(hello); }
    const query = new URLSearchParams(location.search);
    const arrives = !!button && query.has('state') && (query.has('code') || query.has('error'));
    if (arrives) arrive(query); else if (!quiet) back();
    const open = () => { say(''); show(); };
    PT.openLogin = open; // for the intro and the leaderboard. Without a login on this page it is not there
    return { open, arrives };
  };
})(globalThis);
