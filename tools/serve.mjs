// Tiny static server for local preview: node tools/serve.mjs  → http://localhost:4321
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { gzipSync } from 'node:zlib';
const DIR = new URL('../dist/', import.meta.url).pathname, PORT = process.env.PORT || 4321;
const T = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.xml': 'application/xml', '.txt': 'text/plain', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
createServer(async (req, res) => {
  let p = join(DIR, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  try { if ((await stat(p)).isDirectory()) p = join(p, 'index.html'); } catch { p = join(DIR, '404.html'); res.statusCode = 404; }
  try { let b = await readFile(p); const t = T[extname(p)] || 'application/octet-stream'; res.setHeader('Content-Type', t);
    if (/text|json|svg|xml|javascript/.test(t) && /gzip/.test(req.headers['accept-encoding'] || '')) { b = gzipSync(b); res.setHeader('Content-Encoding', 'gzip'); }
    res.end(b); } catch { res.statusCode = 404; res.end('Not found'); }
}).listen(PORT, () => console.log(`http://localhost:${PORT}`));
