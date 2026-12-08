// Servidor estático para os protótipos + shim. Uso: node tools/dc-shim/serve.mjs [porta]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../poptime-handoff');
const logo = path.join(root, 'assets/logo-poptime-branco.png');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.css': 'text/css' };

export function start(port = 4599) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file;
    if (url.endsWith('/support.js')) file = path.join(here, 'support.js');
    else if (url.startsWith('/_blob/')) file = logo;
    else file = path.join(root, url);
    if (!file.startsWith(root) && !file.startsWith(here)) { res.writeHead(403).end(); return; }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
      res.end(buf);
    });
  });
  return new Promise((r) => server.listen(port, () => r(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2] || 4599);
  start(port).then(() => console.log(`dc-shim em http://localhost:${port}/design/app-mobile.dc.html`));
}
