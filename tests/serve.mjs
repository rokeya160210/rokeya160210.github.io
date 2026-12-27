// Serves dist/ the way GitHub Pages does: at a folder, with 404.html for unknown addresses.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain' };
export function serve(port, base = '/', dir = 'dist') {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.startsWith(base) ? normalize(path.slice(base.length)) : null;
    const name = file === '.' || file === '' ? 'index.html' : file;
    try { if (!name || name.startsWith('..')) throw 0; const body = await readFile(join(dir, name)); res.writeHead(200, { 'Content-Type': types[extname(name)] ?? 'application/octet-stream' }).end(body); }
    catch { res.writeHead(404, { 'Content-Type': 'text/html' }).end(await readFile(join(dir, '404.html'))); }
  });
  return new Promise((ok) => server.listen(port, () => ok(server)));
}
if (process.argv[2]) { await serve(Number(process.argv[2]), process.argv[3] ?? '/'); console.log(`http://localhost:${process.argv[2]}${process.argv[3] ?? '/'}`); }
