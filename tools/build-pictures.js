/* Takes the pictures in img/ with an installed Chrome or Chromium. Run: npm run pictures, or npm run pictures guide-game for one.
   What is on them is in pictures.html. CHROME names the browser when it is not found.
   Needs internet, for the fonts and the browser build of the firmware. */
const { spawn, spawnSync } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const ROOT = path.join(__dirname, '..'), PORT = 8099; // not the port of npm run dev, so that can stay open
// Width, height, and screen pixels per pixel.
const SIZES = { game: [1360, 860, 2], studio: [1056, 360, 1], friend: [1056, 360, 1], standalone: [1360, 830, 2], 'guide-game': [1040, 880, 2], 'guide-standalone': [1040, 880, 2], social: [1280, 640, 1], pinball: [928, 592, 1] };
const PLACES = [process.env.CHROME, 'google-chrome', 'chromium', 'chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'];

const stop = text => { console.error(text); process.exit(1); };
const names = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(SIZES);
const wrong = names.find(n => !SIZES[n]);
if (wrong) stop(`No picture "${wrong}". Use one of: ${Object.keys(SIZES).join(', ')}.`);
// Chrome on Windows does not answer to --version, so a full path only has to exist.
const chrome = PLACES.find(c => c && (path.isAbsolute(c) ? fs.existsSync(c) : spawnSync(c, ['--version']).status === 0));
if (!chrome) stop('No Chrome found. Set CHROME to the path of Chrome or Chromium.');

const server = spawn(process.execPath, [path.join(__dirname, 'dev.js')], { env: { ...process.env, PORT } });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'parceltouch-')); // a new profile: no saves, no extensions
let browser;
process.on('exit', () => { server.kill(); browser?.kill(); try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 }); } catch {} });
server.on('exit', () => stop(`The server did not start. Is port ${PORT} in use?`));

server.stdout.once('data', async () => {
  // Chrome takes commands on pipe 3 and answers on pipe 4, each message ended by a zero byte.
  const flags = ['--headless', '--remote-debugging-pipe', `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', '--mute-audio'];
  browser = spawn(chrome, [...flags, ...(process.env.CHROME_FLAGS || '').split(' ').filter(Boolean)], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  browser.on('exit', () => stop('Chrome stopped. In a container it may need CHROME_FLAGS=--no-sandbox.'));
  browser.stdio[3].on('error', () => {});
  const waiting = new Map(), loaded = [];
  let id = 0, rest = '';
  browser.stdio[4].setEncoding('utf8').on('data', text => {
    const parts = (rest + text).split('\0');
    rest = parts.pop();
    for (const m of parts.map(p => JSON.parse(p))) {
      if (m.method === 'Page.loadEventFired') loaded.shift()?.();
      const w = waiting.get(m.id);
      if (w) { waiting.delete(m.id); m.error ? w.fail(new Error(m.error.message)) : w.done(m.result); }
    }
  });
  const ask = (method, params = {}, sessionId) => new Promise((done, fail) => {
    waiting.set(++id, { done, fail });
    browser.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  });

  try {
    for (const name of names) {
      const [width, height, deviceScaleFactor] = SIZES[name];
      const { targetId } = await ask('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await ask('Target.attachToTarget', { targetId, flatten: true });
      const page = (method, params) => ask(method, params, sessionId);
      await page('Page.enable');
      await page('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false });
      const done = new Promise(r => loaded.push(r));
      await page('Page.navigate', { url: `http://localhost:${PORT}/tools/pictures.html#${name}` });
      await done;
      const { exceptionDetails: failed } = await page('Runtime.evaluate', { expression: 'ready', awaitPromise: true });
      if (failed) throw new Error(`${name}: ${failed.exception?.description || failed.text}`);
      const { data } = await page('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(ROOT, 'img', name + '.png'), data, 'base64');
      console.log(`Wrote img/${name}.png`);
      await ask('Target.closeTarget', { targetId });
    }
    process.exit(0);
  } catch (e) { stop(e.message); }
});
