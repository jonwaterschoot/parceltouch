/* Serves the game on this computer only, without a network. Run: npm run dev
   The port stays fixed, because the browser keeps saves and the MIDI permission per address. */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const ROOT = path.join(__dirname, '..'), PORT = +process.env.PORT || 8080;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.ico': 'image/x-icon' };

http.createServer((req, res) => {
  let file;
  try { file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); } catch { res.writeHead(400); return res.end(); }
  if (file === ROOT + path.sep) file = path.join(ROOT, 'index.html');
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    // no-store: a normal reload always shows the last edit.
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is in use. Stop the other server, or set PORT to another number.` : e.message);
  process.exit(1);
}).listen(PORT, '127.0.0.1', () => console.log(`ParcelTouch: http://localhost:${PORT}\nReload the page after an edit. Ctrl+C stops the server.`));
