/* What the optional OLED on a Simple Touch shows, as MIDI messages. The firmware draws it, in firmware/display/screen.cpp.
   Message numbers are listed in firmware/config.h. No browser calls. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const CONTROL = 0xb0, SLOTS = 70, SLOT = 71, TYPE = 72, WANTS = 73, PARCEL = 74, HELD = 75, STAGE = 76, MONEY = 77, DAYS = 78, STATE = 79, STOCK = 80, HINT = 81, NONE = 127;
  const TYPES = { rack: 0, van: 1, route: 2 }, PACKED = 4;
  const SORTING = 0, DONE = 1, BANKRUPT = 2, AT_DOOR = 3, STUDIO = 4;
  const ANY = 3 << 3; // stands in for the label where only the kind counts
  const top = n => Math.max(0, Math.min(127, Math.round(n)));

  PT.createOled = function (game) {
    const R = PT.rules, g = game.state;
    let send = null, sent = new Map();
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
      group('state', [[STATE, studio ? STUDIO : g.arrived ? AT_DOOR : g.bankrupt ? BANKRUPT : g.won ? DONE : SORTING]]);
      group('slots', [[SLOTS, studio ? Math.min(8, game.kept()) : last]]);
      group('stage', [[STAGE, g.level + 1]]);
      group('money', [[MONEY, top(s.money * 2)]]);
      group('days', [[DAYS, top(s.delay)]]);
      group('stock', [[STOCK, top(s.slots[last].items.length)]]);
      if (studio) return; // the racks wait as they are
      group('held', [[HELD, g.held < 0 ? NONE : Math.min(g.held, NONE)]]);
      s.slots.slice(0, last).forEach((x, i) => {
        const wants = x.type === 'van' ? x.only | ANY : x.type === 'route' ? s.route[s.at] ?? NONE : NONE;
        group(i, [[SLOT, i], [TYPE, TYPES[x.type] + (x.sealed ? PACKED : 0)], [WANTS, wants], ...x.items.map(p => [PARCEL, p])]);
      });
    }
    game.on(e => {
      sync();
      if (send && e.type === 'hint' && e.from < 8 && e.to < 8) send([CONTROL, HINT, e.from * 8 + e.to]);
    });
    // to: gives bytes to a connected Simple Touch, or null when it is gone.
    return { connect(to) { send = to; sent = new Map(); sync(); } };
  };
})(globalThis);
