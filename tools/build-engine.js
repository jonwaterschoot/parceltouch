/* Builds engine/ for the browser, into js/engine-wasm.js. Run after every change in engine/: npm run engine
   Needs clang with WebAssembly: wasi-sdk in ~/.wasi-sdk (the same one simple-touch-web uses), WASI_SDK_PATH, or CLANG. */
const { execFileSync } = require('node:child_process'), { createHash } = require('node:crypto');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const ENGINE = path.join(__dirname, '../engine'), OUT = path.join(__dirname, '../js/engine-wasm.js');

// The test compares this with the sources, so an engine that was not rebuilt fails. Line ends differ on Windows.
exports.sources = () => createHash('sha256').update(fs.readdirSync(ENGINE).filter(f => /\.(h|cpp)$/.test(f)).sort()
  .map(f => f + '\n' + fs.readFileSync(path.join(ENGINE, f), 'utf8').replace(/\r\n/g, '\n')).join('\n')).digest('hex').slice(0, 16);

function clang() {
  if (process.env.CLANG) return process.env.CLANG;
  const home = path.join(os.homedir(), '.wasi-sdk'), exe = process.platform === 'win32' ? 'clang++.exe' : 'clang++';
  const inside = fs.existsSync(home) ? fs.readdirSync(home).map(d => path.join(home, d)) : [];
  return [process.env.WASI_SDK_PATH, home, ...inside].filter(Boolean).map(d => path.join(d, 'bin', exe)).find(f => fs.existsSync(f)) || 'clang++';
}

if (require.main === module) {
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'parceltouch-')), 'engine.wasm');
  try {
    // Freestanding: the engine uses no C library, so none is linked.
    execFileSync(clang(), ['--target=wasm32-unknown-unknown', '-std=c++17', '-O3', '-Wall', '-Wextra', '-ffreestanding', '-nostdlib', 
      '-fno-exceptions', '-fno-rtti', '-fno-math-errno', '-fno-ident', '-Wl,--no-entry', '-Wl,--strip-all', '-o', tmp,
      path.join(ENGINE, 'engine.cpp'), path.join(ENGINE, 'web.cpp')], { stdio: 'inherit' });
  } catch (e) {
    console.error(e.code === 'ENOENT' ? 'No clang found. Install wasi-sdk, see engine/README.md.' : 'The engine did not compile.');
    process.exit(1);
  }
  const wasm = fs.readFileSync(tmp);
  fs.writeFileSync(OUT, `/* Built from engine/ by tools/build-engine.js, do not edit. As text, so the game also opens from a file. */
(function (root) {
  const PT = root.PT = root.PT || {};
  PT.ENGINE = { sources: '${exports.sources()}', wasm: '${wasm.toString('base64')}' };
})(globalThis);
`);
  fs.rmSync(path.dirname(tmp), { recursive: true });
  console.log(`js/engine-wasm.js: ${(wasm.length / 1024).toFixed(1)} KB of WebAssembly`);
}
