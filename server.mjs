import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolveResponse } from './steam-resolver.mjs';

const assets = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']]
]);
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method !== 'GET') { res.writeHead(405).end(); return; }
    if (url.pathname === '/api/resolve-steam') {
      const response = await resolveResponse(new Request(url), process.env.STEAM_WEB_API_KEY);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(await response.text());
      return;
    }
    const asset = assets.get(url.pathname) ||
      (/^\/assets\/ranks\/rank_icon_[1-8]\.png$/.test(url.pathname)
        ? [url.pathname.slice(1), 'image/png'] : null);
    if (!asset) { res.writeHead(404).end(); return; }
    const body = await readFile(new URL(asset[0], import.meta.url));
    res.writeHead(200, { 'Content-Type': asset[1] }).end(body);
  } catch {
    res.writeHead(500).end();
  }
});
server.listen(Number(process.env.PORT || 3000), '127.0.0.1', () => {
  console.log('bakarditos: http://127.0.0.1:' + server.address().port);
});
