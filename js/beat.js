/* "Beat my score": a pinball game as a link, and as a picture of the table with its numbers. Nothing of it is on the server.
   The link is pinball.html#beat=score-ramps-parcels-multiballs-extra balls-nickname, and the nickname may be left out.
   pack() and unpack() make no browser calls. draw() needs js/cabinet.js and js/dots.js. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const NUMBERS = ['score', 'ramps', 'hops', 'multi', 'extra'], MOST = [99999999, 9999, 999, 999, 9];
  const NAMES = [['ramps', 'Ramps'], ['hops', 'Parcels delivered'], ['multi', 'Multiballs'], ['extra', 'Extra balls']];
  const number = n => n.toLocaleString('en');
  const W = 928, H = 592;

  const pack = run => [...NUMBERS.map(k => run[k]), ...(PT.isName(run.name) ? [encodeURIComponent(run.name)] : [])].join('-');
  // A link comes from a stranger, so only whole numbers and a real nickname get through. null when it is not a score.
  function unpack(text) {
    const m = /^(\d{1,8})-(\d{1,4})-(\d{1,3})-(\d{1,3})-(\d)(?:-(.{1,200}))?$/.exec(text);
    if (!m) return null;
    const run = Object.fromEntries(NUMBERS.map((k, i) => [k, +m[i + 1]]));
    if (!run.score || NUMBERS.some((k, i) => run[k] > MOST[i])) return null;
    let name = '';
    try { name = decodeURIComponent(m[6] || ''); } catch {}
    return { ...run, name: PT.isName(name) ? name : '' };
  }

  // The bot plays until three balls are spread over the table. Always the same game, so every card has the same picture.
  let pose = null;
  function table() {
    if (pose) return pose;
    for (let seed = 1; ; seed++) {
      const ball = PT.createPinball(seed), g = ball.state;
      ball.send('start');
      while (g.phase !== 'over') {
        ball.think(); ball.tick();
        const ys = g.balls.map(b => b.y).sort((a, b) => a - b);
        if (g.multi && ys.length > 2 && ys[0] > 20 && ys[2] < 215 && ys.every((y, i) => !i || y - ys[i - 1] > 35)) return pose = g;
      }
    }
  }

  // run: from unpack(), or none for the picture that goes with a link to the page itself.
  async function draw(canvas, run) {
    const C = PT.art.colours, c = canvas.getContext('2d'), small = document.createElement('canvas'), led = document.createElement('canvas');
    await Promise.all(['700 60px "Pixelify Sans"', '500 30px "DM Mono"'].map(f => document.fonts.load(f).catch(() => {})));
    Object.assign(small, { width: PT.PINBALL.W, height: PT.PINBALL.H });
    Object.assign(canvas, { width: W, height: H });
    const box = (x, y, w, h, k) => { c.fillStyle = C[k]; c.fillRect(x, y, w, h); };
    const write = (text, x, y, font, k, most = 512) => { c.font = font; c.fillStyle = C[k]; c.fillText(text, x, y, most); };
    c.imageSmoothingEnabled = false;
    box(0, 0, W, H, 'l'); box(4, 4, W - 8, H - 8, 'd');
    PT.createTable(small, { still: true }).draw(table());
    box(13, 13, 366, 566, 'm'); c.drawImage(small, 16, 16, 360, 560);
    const dots = PT.createDots(led);
    dots.say(run ? [number(run.score)] : ['BEAT THIS', 'PARCEL PINBALL']);
    dots.draw(table(), 0);
    box(397, 13, 518, 134, 'm'); c.drawImage(led, 400, 16);
    const TITLE = '700 60px "Pixelify Sans",monospace', TEXT = '500 30px "DM Mono",monospace';
    write(run?.name ? `Beat ${run.name}` : 'Beat my score', 400, 220, TITLE, 'l');
    if (run) NAMES.forEach(([k, label], i) => {
      const y = 290 + i * 54;
      write(label, 400, y, TEXT, 'b', 400); c.textAlign = 'right'; write(number(run[k]), 912, y, TEXT, 'o', 110); c.textAlign = 'left';
      box(400, y + 15, 512, 3, 'n');
    }); else ['Ramps, a pocket, multiball,', 'and an owl that runs.'].forEach((t, i) => write(t, 400, 290 + i * 44, TEXT, 'b'));
    write('ParcelTouch pinball', 400, 530, TEXT, 'g');
    write('jonwaterschoot.github.io/parceltouch', 400, 566, '500 23px "DM Mono",monospace', 'b');
  }
  PT.BEAT = { pack, unpack, draw, names: NAMES };
})(globalThis);
