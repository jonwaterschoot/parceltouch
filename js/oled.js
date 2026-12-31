/* What the optional OLED on a Simple Touch shows, as MIDI messages. The firmware draws it, in firmware/display/screen.cpp.
   Message numbers are listed in firmware/config.h. No browser calls. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const CONTROL = 0xb0, SLOTS = 70, SLOT = 71, TYPE = 72, WANTS = 73, PARCEL = 74, HELD = 75, STAGE = 76, MONEY = 77, DAYS = 78, STATE = 79, STOCK = 80, HINT = 81, DESK = 82, NONE = 127;
  const TYPES = { rack: 0, van: 1, route: 2 }, PACKED = 4;
  const SORTING = 0, DONE = 1, BANKRUPT = 2, AT_DOOR = 3, STUDIO = 4, FRIEND = 5, HUNT = 6, THROW = 7, PINBALL = 8;
  const ANY = 3 << 3; // stands in for the label where only the kind counts
  const top = n => Math.max(0, Math.min(127, Math.round(n)));

  // The other way round: the firmware sends what is on the screen, 64 columns of 8 rows at a time, and this puts
  // them in ram as the OLED has them. The format is in firmware/display/oled.h. False when it is another message.
  PT.FOLLOW = [0xf0, 0x7d, 0x50, 0x54, 0x01, 0x7e, 0xf7]; // asks for it, kFollow in firmware/config.h
  PT.oledPart = function (data, ram) {
    if (![0xf0, 0x7d, 0x53, 0x4f, 0x01].every((b, i) => data[i] === b)) return false;
    let at = data[5] * 128 + data[6];
    for (let i = 7; i < data.length - 1; i += 8)
      for (let j = 0; j < 7 && i + 1 + j < data.length - 1; j++, at++) if (at < ram.length) ram[at] = data[i + 1 + j] | (data[i] >> j & 1) << 7;
    return true;
  };

  PT.createOled = function (game) {
    const R = PT.rules, g = game.state;
    let send = null, names = false, hunts = false, balls = false, sent = new Map();
    // Sends a group of messages when it differs from the last one with that name.
    function group(name, list) {
      const text = list.join();
      if (sent.get(name) === text) return;
      sent.set(name, text);
      for (const [a, b] of list) send([CONTROL, a, b]);
    }
    function sync() {
      if (!send) return;
      const s = g.state, last = R.stockOf(s), studio = g.home || g.unwrapped;
      if (PT.music) group('desk', [[DESK, 1]]); // endless autoplay: S31 to S34 are the knobs of the owl's desk
      group('state', [[STATE, g.ducks && hunts ? THROW : g.hunt && hunts ? g.hunt === 'throw' ? THROW : g.hunt === 'pinball' && balls ? PINBALL : HUNT : studio ? g.friend && names ? FRIEND : STUDIO : g.arrived ? AT_DOOR : g.bankrupt ? BANKRUPT : g.won ? DONE : SORTING]]);
      group('slots', [[SLOTS, studio ? g.mine < 0 ? 0 : 7 : last]]);
      group('stage', [[STAGE, g.level + 1]]);
      group('money', [[MONEY, top(s.money * 2)]]);
      group('days', [[DAYS, top(s.delay)]]);
      group('stock', [[STOCK, top(s.slots[last].items.length)]]);
      if (studio) return; // the racks wait as they are
      group('held', [[HELD, g.held < 0 ? NONE : Math.min(g.held, NONE)]]);
      s.slots.slice(0, last).forEach((x, i) => {
        const wants = x.line ? x.line[0]?.parcel ?? NONE : x.type === 'van' ? x.only | ANY : x.type === 'route' ? s.route[s.at] ?? NONE : NONE;
        group(i, [[SLOT, i], [TYPE, TYPES[x.type] + (x.boxes.length ? PACKED : 0)], [WANTS, wants], ...(x.boxes.length ? x.boxes.map(b => b.kind | b.label << 3) : x.items).map(p => [PARCEL, p])]);
      });
    }
    // The LED panel of the pinball table: 512 bytes, 4 rows of 128 columns with 8 dots, bit 0 on top. Sends the columns that
    // changed, and a few others each time, because a message that got lost over USB is not reported. See kPictureChannel in firmware/config.h.
    const MOST = 128, AGAIN = 4, was = new Int16Array(512);
    let next = 0, again = 0;
    function picture(ram) {
      if (!send || !balls) return;
      const one = i => { was[i] = ram[i]; send([0xa1 + (i >> 7) + (ram[i] >> 7) * 4, i & 127, ram[i] & 127]); };
      for (let k = 0; k < AGAIN; k++) { one(again); again = (again + 1) % 512; }
      let n = 0;
      for (let k = 0; k < 512 && n < MOST; k++) { const i = (next + k) % 512; if (ram[i] !== was[i]) { one(i); n++; if (n === MOST) next = i + 1; } }
    }
    game.on(e => {
      sync();
      if (send && e.type === 'hint' && e.from < 8 && e.to < 8) send([CONTROL, HINT, e.from * 8 + e.to]);
    });
    // to: gives bytes to a connected Simple Touch, or null when it is gone.
    // version: what its firmware knows, kSoundVersion in firmware/config.h. 3: the friend's studio. 4: the bug hunt, g.hunt is 'hunt' or 'throw', and the ducks between two stages. 5: also 'pinball', with picture().
    return { picture, connect(to, version = 0) { send = to; names = version > 2; hunts = version > 3; balls = version > 4; sent = new Map(); was.fill(-1); sync(); } };
  };
})(globalThis);
