/* USB MIDI from a Simple Touch with the firmware in firmware/. Message numbers are listed in firmware/config.h. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const NOTE = 36, POT = 20, SWITCH = 28, HAS_SOUND = 30, INSTRUMENT = 31, BYE = 118, ASK_ALL = 119;

  // An iPad calls itself a Mac, but no Mac has a touch screen.
  const nav = root.navigator || {}, apple = /iPhone|iPad|iPod/.test(nav.userAgent) || (/Mac/.test(nav.platform) && nav.maxTouchPoints > 1);

  // Two kinds of MIDI message have one byte less. A held key keeps its on or off in bit 6.
  const short = ([a, b, c]) => a >> 4 === 0xc ? [a, b] : a >> 4 === 0xd ? [a, b | c << 6] : [a, b, c];

  // follow: only show what the Simple Touch does. It keeps playing by itself, and also sends its screen, to device.oled(ram).
  PT.createMidi = function (device, show, follow) {
    const permission = { sysex: !!follow }, ram = new Uint8Array(512);
    let access = null, input = null, output = null, asking = 0;
    const ask = () => { if (output?.state === 'connected') output.send(PT.FOLLOW); };
    function receive({ data }) {
      const [status, a, b] = data;
      if (follow && status === 0xf0) { if (PT.oledPart(data, ram)) device.oled(ram); return; }
      const type = status & 0xf0;
      if (type === 0x90 || type === 0x80) { if (a >= NOTE && a < NOTE + 12) device.pad(a - NOTE, type === 0x90 && b > 0); }
      if (type !== 0xb0) return;
      if (a >= POT && a < POT + 8) device.pot(a - POT, b / 127);
      if (a === HAS_SOUND) device.canSound(bytes => { if (output?.state === 'connected') output.send(short(bytes)); }, b);
      if (follow && a === INSTRUMENT) device.instrument(b);
      if (a === SWITCH || a === SWITCH + 1) device.turnSwitch(a - SWITCH, b < 43 ? 0 : b < 85 ? 1 : 2);
    }
    // Runs after connecting and each time something is plugged in or out.
    function find() {
      // The first firmware called itself "Daisy Seed Built In", and Windows may keep showing that name after an update.
      const named = (ports, name) => [...ports.values()].find(p => name.test(p.name) && p.state === 'connected');
      const mine = ports => named(ports, /parceltouch/i) || named(ports, /daisy/i);
      const next = mine(access.inputs) || null;
      if (next === input) return;
      if (input) input.onmidimessage = null;
      input = next;
      clearInterval(asking);
      ram.fill(0);
      device.connected(!!input);
      if (!input) return show('Not found. Plug in the Simple Touch with the ParcelTouch firmware.');
      input.onmidimessage = receive;
      output = mine(access.outputs);
      if (follow) { ask(); asking = setInterval(ask, 1000); } // the firmware stops 10 s after the last one
      else output?.send([0xb0, ASK_ALL, 127]); // knobs and faders tell where they are
      show('Simple Touch connected.');
    }
    async function connect() {
      if (!navigator.requestMIDIAccess) return show(apple ? 'iPhones and iPads cannot connect. Open this page in Chrome on a PC or Mac, or on an Android phone.' : 'This browser has no MIDI. Use Chrome or Edge, on a computer or Android.');
      try { access = await navigator.requestMIDIAccess(permission); }
      catch { return show('MIDI is blocked. Allow it in the site settings of the browser, then connect again.'); }
      access.onstatechange = find;
      input = undefined; // so find() always reports
      find();
    }
    function close() {
      clearInterval(asking);
      if (access) access.onstatechange = null;
      if (input) input.onmidimessage = null;
      input = output = null;
      device.connected(false);
    }
    // The Simple Touch then plays by itself again.
    addEventListener('pagehide', () => { if (!follow && output?.state === 'connected') output.send([0xb0, BYE, 0]); });
    // A page that comes back from the browser's memory starts over.
    addEventListener('pageshow', e => { if (e.persisted && access?.onstatechange) { input = undefined; find(); } });
    // Reconnects without a question when it was allowed before.
    navigator.permissions?.query({ name: 'midi', ...permission }).then(p => { if (p.state === 'granted') connect(); }, () => {});
    return { connect, close, get on() { return !!input; } };
  };
})(globalThis);
