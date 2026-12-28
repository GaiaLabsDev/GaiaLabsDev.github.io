// Serves dist/ on this computer: npm run preview, then open http://localhost:4173
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

const dist = resolve(import.meta.dirname, '../dist'), port = +(process.env.PORT ?? 4173);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.wasm': 'application/wasm' };
createServer((request, response) => {
    let path;
    try { path = resolve(join(dist, decodeURIComponent(new URL(request.url, 'http://x').pathname))); } catch { path = dist; }
    if (path !== dist && !path.startsWith(dist + sep)) { response.writeHead(403).end(); return; }
    if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
    const found = existsSync(path);
    if (!found) path = join(dist, '404.html');
    response.writeHead(found ? 200 : 404, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    createReadStream(path).pipe(response);
}).listen(port, 'localhost', () => console.log(`http://localhost:${port}`));
