// Runs AFFIE from this folder with no internet:   node tools/serve.mjs
// then open http://localhost:8000 in Chrome or Edge. (localhost is allowed to use the camera and mic.)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT || 8000);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.bin': 'application/octet-stream' };
http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  let file = path.join(root, url === '/' ? 'index.html' : url);
  // never serve hidden files or folders (.env holds the ElevenLabs key) or the voice tools
  const parts = path.relative(root, file).split(path.sep);
  if (!file.startsWith(root + path.sep) && file !== root || parts.some(p => p.startsWith('.')) || parts[0] === 'voice_gen' || parts[0] === 'node_modules') { res.writeHead(403); return res.end('forbidden'); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}).listen(port, '127.0.0.1', () => console.log(`AFFIE is running: open http://localhost:${port}  (Ctrl+C to stop)`));
