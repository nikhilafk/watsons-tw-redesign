#!/usr/bin/env node
/**
 * Serves the site the way GitHub Pages does: under the repository path, with /404.html for unknown paths.
 * Usage:  node tools/serve-site.mjs [--port 4173] [--live]
 *   default  serves the assembled dist/ (run tools/build-site.mjs first): exactly what gets deployed
 *   --live   serves site/ directly (edit and reload, no rebuild) and /new/ from dist-app/
 * Then open http://localhost:4173/watsons-tw-redesign/
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, 'dist');
const appJson = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
const base = (appJson.expo?.experiments?.baseUrl ?? '/new').replace(/\/new$/, '');
const live = process.argv.includes('--live');
const SITE = path.join(root, 'site');
const APP = path.join(root, 'dist-app');
const pi = process.argv.indexOf('--port');
const port = pi > -1 ? Number(process.argv[pi + 1]) : Number(process.env.PORT || 4173);

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.csv': 'text/csv; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.txt': 'text/plain; charset=utf-8',
  '.gs': 'text/plain; charset=utf-8', '.map': 'application/json', '.pdf': 'application/pdf', '.webmanifest': 'application/manifest+json',
};

const send = (res, status, file) => {
  res.writeHead(status, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
};

http.createServer((req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); return res.end('bad request'); }
  if (pathname === '/' || pathname === base) { res.writeHead(302, { Location: base + '/' }); return res.end(); }
  if (!pathname.startsWith(base + '/')) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end(`Nothing here. The site lives at ${base}/`); }
  let rel = pathname.slice(base.length + 1);
  // In live mode the two sources are stitched together the same way tools/build-site.mjs lays out dist/.
  let dir = OUT;
  if (live) {
    if (rel === 'new' || rel.startsWith('new/')) { dir = APP; rel = rel.slice(4); if (pathname === base + '/new') { res.writeHead(301, { Location: pathname + '/' }); return res.end(); } }
    else dir = SITE;
  }
  const file = path.resolve(dir, rel);
  if (file !== dir && !file.startsWith(dir + path.sep)) { res.writeHead(403); return res.end('forbidden'); }
  if (fs.existsSync(file)) {
    const st = fs.statSync(file);
    if (st.isFile()) return send(res, 200, file);
    if (st.isDirectory()) {
      if (!pathname.endsWith('/')) { res.writeHead(301, { Location: pathname + '/' }); return res.end(); }
      const index = path.join(file, 'index.html');
      if (fs.existsSync(index)) return send(res, 200, index);
    }
  }
  if (live) {
    // Same page tools/build-site.mjs writes as 404.html: the app shell behind a guard for non-/new/ paths.
    const shellFile = path.join(APP, 'index.html');
    if (!fs.existsSync(shellFile)) { res.writeHead(404); return res.end('not found (no dist-app/ yet: run expo export)'); }
    const guard = `<script>(function(){var b=${JSON.stringify(base)},p=location.pathname;if(p===b+'/new'||p.indexOf(b+'/new/')===0)return;var rest=p.indexOf(b+'/')===0?p.slice(b.length):'/';var last=rest.split('/').pop();location.replace(last.indexOf('.')===-1&&rest!=='/'?b+'/new'+rest+location.search+location.hash:b+'/');})();</script>`;
    res.writeHead(404, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-store' });
    return res.end(fs.readFileSync(shellFile, 'utf8').replace('<head>', '<head>' + guard));
  }
  const notFound = path.join(OUT, '404.html');
  if (fs.existsSync(notFound)) return send(res, 404, notFound);
  res.writeHead(404); res.end('not found');
}).listen(port, () => console.log(`Serving ${live ? 'site/ + dist-app/ (live)' : 'dist/'} at http://localhost:${port}${base}/  (Ctrl+C to stop)`));
