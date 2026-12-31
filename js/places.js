/* The header of every page: the switch between the pages, and the Menu button, always at the right end.
   Every button is at the same place on every page, so nothing jumps when you switch.
   PLACES is the only list of pages. A page names its own file in data-page of nav.swap.
   A page without a #menu dialog gets a short one here. Runs before full.js. */
{
  // The games come first. more: not a game, so it stands apart after them. A new game goes before those.
  // name is for the header, play for the Menu and the studio. icon: the shape on a grid of 12, and what is cut out of it.
  const PLACES = [
    { file: 'index.html', name: 'Parcels', play: 'Play parcel sorting', icon: ['M1 3h10v8H1zM3 1h6v1H3z', 'M5 3h2v3H5z'] },
    { file: 'bugs.html', name: 'Bug hunt', play: 'Play bug hunt', icon: ['M2 0h2v2H2zM8 0h2v2H8zM4 2h4v2H4zM3 4h6v7H3zM0 3h1v2h2v1H0zM12 3h-1v2H9v1h3zM0 8h3v1H1v2H0zM12 8H9v1h2v2h1z', 'M4 5h1v2H4zM7 5h1v2H7zM5 8h2v1H5z'] },
    { file: 'playground.html', name: 'Playground', play: 'Pick one level', icon: ['M0 1h12v2H0zM0 3h2v9H0zM10 3h2v9h-2zM4 3h1v6H4zM7 3h1v6H7zM3 9h6v2H3z', ''] },
    { more: true, file: 'shop.html', name: 'Shop', play: 'Visit the shop', icon: ['M1 1h10v4H1zM2 5h8v7H2z', 'M2 5h8v1H2zM3 4h1v1H3zM6 4h1v1H6zM9 4h1v1H9zM3 7h2v2H3zM7 7h2v5H7z'] },
    { more: true, file: 'standalone.html', name: 'Standalone', play: 'Play standalone', icon: ['M2 0h8v12H2z', 'M3 2h2v2H3zM7 2h2v2H7zM3 6h2v5H3zM6 6h3v2H6zM6 9h3v2H6z'] },
  ];
  const PT = globalThis.PT = globalThis.PT || {};
  PT.BOARD = 'https://parceltouch.jonwtr.workers.dev'; // server/worker.mjs: the leaderboard and the counter. Empty: neither of them
  if (location.hostname === 'localhost') PT.BOARD = 'http://localhost:8787'; // npm run board
  PT.pages = PLACES; // the studio gets its computer and link once bugs.html is in the list
  // ?play=3 in the address: level 3 of that page, from the playground. The pages keep nothing of it.
  PT.trial = +(/^[1-9]$/.exec(new URLSearchParams(location.search).get('play')) || 0);
  // ?play=music: endless autoplay, see js/music.js. It keeps nothing either. from=bugs: the way back is to the bug hunt.
  // The parcel game opens the bug hunt in a frame. By itself that page would have no cones, so it goes there.
  const asked = new URLSearchParams(location.search);
  PT.music = asked.get('play') === 'music';
  if (PT.music && document.body.classList.contains('hunt')) { if (self === top || !parent.PT?.loop) location.replace('index.html?play=music&from=bugs'); else document.head.append(Object.assign(document.createElement('base'), { target: '_top' })); }
  const header = document.querySelector('header'), swap = header.querySelector('.swap');
  if (PT.trial) {
    swap.dataset.page = 'playground.html';
    document.body.classList.add('trial');
    document.querySelector('.over h2').insertAdjacentHTML('afterend', '<a class="back" href="playground.html">Back to the playground</a>');
  }
  if (PT.music) {
    document.body.classList.add('trial', 'music');
    const bugs = (parent.PT?.loop?.from || asked.get('from')) === 'bugs';
    document.querySelector('.over h2').insertAdjacentHTML('afterend', `<a class="back" href="${bugs ? 'bugs.html">Back to your bug hunt' : 'index.html">Back to your game'}</a>`);
  }
  const links = text => PLACES.map(({ file, [text]: name, icon, more }) => `<a href="${file}"${more ? ' class="more-of"' : ''} title="${name}" aria-label="${name}"${file === swap.dataset.page ? ' aria-current="page"' : ''}><svg viewBox="0 0 12 12" aria-hidden="true"><path d="${icon[0]}"/><path class="in" d="${icon[1]}"/></svg><span>${name}</span></a>`).join('');
  swap.innerHTML = links('name');
  if (!header.querySelector('.stats')) swap.insertAdjacentHTML('afterend', '<p class="stats"></p>'); // it keeps the buttons after it at the right
  let menu = document.getElementById('menu');
  const own = !!menu;
  if (!own) {
    document.body.insertAdjacentHTML('beforeend', `<dialog id="menu" aria-labelledby="menuTitle"><div class="sheet">
      <div class="bar"><h2 id="menuTitle">Menu</h2><button id="close" aria-label="Close">Close</button></div>
      <nav class="places" aria-label="Pages"></nav>
      <a class="install" href="https://jonwaterschoot.github.io/simple-touch-labels/player.html?repo=https://github.com/jonwaterschoot/parceltouch" target="_blank" rel="noopener">Install firmware ↗</a>
      <small>Press <b>Upload to device</b> in the library that opens, in Chrome or Edge on a computer.</small>
      <a class="install" href="https://github.com/jonwaterschoot/parceltouch" target="_blank" rel="noopener">Source on GitHub ↗</a>
    </div></dialog>`);
    menu = document.getElementById('menu');
    menu.addEventListener('click', e => { if (e.target === menu || e.target.closest('#close')) menu.close(); }); // the backdrop too
  }
  menu.querySelector('.places').innerHTML = links('play');
  // The game opens its own menu, through js/input.js.
  header.insertAdjacentHTML('beforeend', `<button id="open-menu"${own ? ' data-cmd="menu"' : ''} aria-haspopup="dialog">Menu <kbd>M</kbd></button>`);
  if (!own) {
    document.getElementById('open-menu').addEventListener('click', () => menu.showModal());
    addEventListener('keydown', e => { if (e.key.toLowerCase() === 'm' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.repeat && !document.querySelector('dialog[open]')) menu.showModal(); });
  }
}
