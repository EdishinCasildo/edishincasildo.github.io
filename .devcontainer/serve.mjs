// Serves the site on port 8000 for a private preview. Sends videos in parts, so they start at once and can be skipped through.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4' };
const port = Number(process.env.PORT || 8000);

http.createServer((req, res) => {
  let file;
  try { file = path.join(root, decodeURIComponent(req.url.split('?')[0])); } catch { res.writeHead(400).end(); return; }
  if (file.endsWith(path.sep)) file += 'index.html';
  const type = types[path.extname(file)];
  if (!file.startsWith(root) || path.relative(root, file).startsWith('.') || !type || !fs.existsSync(file)) { res.writeHead(404).end('Not found'); return; }
  const size = fs.statSync(file).size;
  const head = { 'content-type': type, 'accept-ranges': 'bytes', 'cache-control': 'no-cache' };
  const part = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  const from = part ? Number(part[1]) : 0;
  const to = part && part[2] ? Math.min(Number(part[2]), size - 1) : size - 1;
  if (from > to) { res.writeHead(416, { 'content-range': `bytes */${size}` }).end(); return; }
  if (part) head['content-range'] = `bytes ${from}-${to}/${size}`;
  res.writeHead(part ? 206 : 200, { ...head, 'content-length': to - from + 1 });
  fs.createReadStream(file, { start: from, end: to }).on('error', () => res.destroy()).pipe(res);
}).listen(port, () => console.log(`Portfolio running on port ${port}`));
