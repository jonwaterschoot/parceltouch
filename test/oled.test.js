/* Checks what js/oled.js tells the OLED: a model of the firmware's side must end up with the racks of the game,
   and the message numbers and scale names must match the firmware. Run: node test/oled.test.js */
const assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
for (const f of ['rules', 'solver', 'deal', 'levels', 'scales', 'collection', 'game', 'oled']) require(path.join(__dirname, '..', 'js', f + '.js'));
const { rules: R, levels, solve, createGame, createOled, SCALES, FOLLOW, oledPart } = globalThis.PT;
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const names = read('firmware/config.h').match(/enum Show : uint8_t \{([^}]*)\}/)[1].replace(/\/\/.*/g, '').match(/kShow\w+/g);
const js = Object.fromEntries([...read('js/oled.js').matchAll(/([A-Z]+) = (\d+)(?=[,;])/g)].map(m => [m[1], +m[2]]));
names.forEach((n, i) => assert.equal(js[n.slice(5).toUpperCase()], 70 + i, `${n} differs between firmware/config.h and js/oled.js`));
const shown = read('firmware/display/screen.cpp').match(/kScaleNames\[\] = \{([^}]*)\}/)[1].match(/"[^"]+"/g).map(x => x.slice(1, -1));
assert.deepEqual(shown, SCALES.map(s => s.name), 'the scale names differ between screen.cpp and js/scales.js');
const asks = read('firmware/config.h').match(/kFollow\[5\] = \{([^}]*)\}/)[1].split(',').map(Number);
assert.deepEqual(FOLLOW, [0xf0, ...asks, 0xf7], 'the request for the screen differs between firmware/config.h and js/oled.js');

// A part of the screen, packed as in Oled::Frame(): the right half of the second row.
const half = Array.from({ length: 64 }, (_, i) => i * 37 & 255), ram = new Uint8Array(512), part = [0xf0, 0x7d, 0x53, 0x4f, 0x01, 1, 64];
for (let i = 0; i < 64; i += 7) { const g = half.slice(i, i + 7); part.push(g.reduce((t, b, j) => t | b >> 7 << j, 0), ...g.map(b => b & 127)); }
assert(oledPart([...part, 0xf7], ram) && !oledPart(FOLLOW, ram));
assert.deepEqual([...ram], [...Array(192).fill(0), ...half, ...Array(256).fill(0)], 'a part of the screen');

// The firmware's side, as in Screen::Message().
const screen = { slots: [], at: 0 };
let sent = 0;
function receive([status, a, b]) {
  sent++;
  assert(status === 0xb0 && Number.isInteger(b) && b >= 0 && b <= 127, `not a MIDI message: ${status} ${a} ${b}`);
  const name = names[a - 70], s = screen.slots[screen.at];
  if (name === 'kShowSlot') { screen.at = b; screen.slots[b] = { items: [] }; }
  else if (name === 'kShowParcel') s.items.push(b);
  else if (name === 'kShowType') s.type = b;
  else if (name === 'kShowWants') s.wants = b;
  else screen[name] = b;
}
const game = createGame(levels), g = game.state, oled = createOled(game);
function same(what) {
  const last = R.stockOf(g.state);
  assert.equal(screen.kShowSlots, last, what);
  g.state.slots.slice(0, last).forEach((x, i) => {
    assert.deepEqual(screen.slots[i].items, x.boxes.length ? x.boxes.map(b => b.kind | b.label << 3) : x.items, `${what}: slot ${i + 1}`);
    assert.equal(screen.slots[i].type >= 4, x.boxes.length > 0, `${what}: packed, slot ${i + 1}`);
    assert(x.items.length <= 5, `${what}: more parcels than the OLED can draw`);
  });
  assert.equal(screen.kShowHeld, g.held < 0 ? 127 : g.held, what);
  assert.equal(screen.kShowMoney, g.state.money * 2, what);
}
oled.connect(receive);
let most = 0;
levels.forEach((l, n) => {
  same(l.name);
  for (const [, a, b] of solve(g.state)) for (const i of [a, b]) { sent = 0; game.send('press', i); most = Math.max(most, sent); same(l.name); }
  assert.equal(screen.kShowState, 1, 'a finished stage');
  game.send('next');
});
assert.equal(screen.kShowState, 3, 'at the door');
game.send('next');
assert(screen.kShowState === 4 && screen.kShowSlots === 7, 'the studio with the notes of an instrument');
game.send('next');
same('a new run');
game.send('press', 0); game.send('throwOut');
assert.equal(screen.kShowStock, 1);
oled.connect(null); sent = 0; game.send('undo');
assert.equal(sent, 0, 'nothing is sent without a Simple Touch');
console.log(`ok  the OLED follows the game through all stages, at most ${most} messages per tap`);

// The bug hunt: its own screens, only on firmware that has them.
{
  const seen = {}, hunting = createGame(levels), o = createOled(hunting);
  for (const [version, mode, state] of [[3, 'hunt', 0], [4, 'hunt', 6], [4, 'throw', 7], [4, 'pinball', 6], [5, 'pinball', 8], [4, undefined, 0]]) {
    hunting.state.hunt = mode;
    o.connect(([, a, b]) => { seen[a] = b; }, version);
    assert.equal(seen[79], state, `firmware ${version}, ${mode}`);
  }
}

// The LED panel of the pinball table: the firmware must end up with every dot, also after lost messages, and in parts that its queue of 256 can hold.
{
  const table = createGame(levels), o = createOled(table), there = new Uint8Array(512).fill(0x55), want = Uint8Array.from({ length: 512 }, (_, i) => i * 73 + (i >> 3) & 255);
  const first = +read('firmware/config.h').match(/kPictureChannel = (\d+)/)[1] - 1;
  let n = 0, lose = false;
  const wire = ([s, a, b]) => {
    if (s >> 4 !== 0xa) return;
    n++;
    assert(a < 128 && b < 128);
    if (lose && n % 9 === 0) return;
    const row = (s & 15) - first;
    assert(row >= 0 && row < 8);
    there[(row & 3) * 128 + a] = b | (row >> 2) << 7; // as in ControllerUI::_receive()
  };
  table.state.hunt = 'pinball';
  o.connect(wire, 4); o.picture(want); assert.equal(n, 0, 'older firmware gets no picture');
  o.connect(wire, 5);
  for (let i = 0; i < 6; i++) { n = 0; o.picture(want); assert(n <= 140, `${n} messages at once`); }
  assert.deepEqual(there, want);
  lose = true; want.reverse(); for (let i = 0; i < 6; i++) o.picture(want);
  lose = false; for (let i = 0; i < 128; i++) o.picture(want);
  assert.deepEqual(there, want, 'a lost column comes back');
  console.log('ok  the OLED shows the LED panel of the pinball table');
}
