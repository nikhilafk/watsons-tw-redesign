#!/usr/bin/env node
/**
 * Assembles the one project website into dist/:
 *
 *   /            project site (design-thinking process 00-05, testing kit, results, submission)  <- site/
 *   /old/        old-version prototype (baseline)                                              <- site/old/
 *   /new/        new-version prototype (Expo web export)                                       <- dist-app/
 *   /404.html    app shell for /new/ deep links; any other missing path goes back to the home page
 *
 * Usage:  node tools/build-site.mjs [--skip-export]
 *   --skip-export  reuse the existing dist-app/ instead of running `expo export` again
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = new Set(process.argv.slice(2));
const appJson = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
const appBase = appJson.expo?.experiments?.baseUrl ?? '';
if (!appBase.endsWith('/new')) throw new Error(`app.json experiments.baseUrl must end with "/new" (got "${appBase}")`);
const siteBase = appBase.slice(0, -'/new'.length); // '/watsons-tw-redesign'

const SITE = path.join(root, 'site');
const APP = path.join(root, 'dist-app');
const OUT = path.join(root, 'dist');
if (!fs.existsSync(path.join(SITE, 'index.html'))) throw new Error('site/index.html not found');

if (!args.has('--skip-export')) {
  fs.rmSync(APP, { recursive: true, force: true });
  execSync('npx expo export --platform web --output-dir dist-app', { cwd: root, stdio: 'inherit' });
}
if (!fs.existsSync(path.join(APP, 'index.html'))) throw new Error('dist-app/index.html not found: run without --skip-export');

// Authoring-only files never ship: partials (_name.html), unit tests, notes.
const devOnly = (name) => name.startsWith('_') || name.endsWith('.test.js') || name.endsWith('.test.mjs') || name.toLowerCase() === 'readme.md';

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(SITE, OUT, { recursive: true, filter: (src) => !devOnly(path.basename(src)) });
fs.cpSync(APP, path.join(OUT, 'new'), { recursive: true });

// GitHub Pages serves /404.html for every unknown path of the site. Deep links into the new prototype
// (/new/need/acne ...) must boot the app; links to the prototype's old address (it used to live at the
// site root) are forwarded into /new/; anything else returns to the home page.
const shell = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const guard = `<script>(function(){var b=${JSON.stringify(siteBase)},p=location.pathname;if(p===b+'/new'||p.indexOf(b+'/new/')===0)return;var rest=p.indexOf(b+'/')===0?p.slice(b.length):'/';var last=rest.split('/').pop();location.replace(last.indexOf('.')===-1&&rest!=='/'?b+'/new'+rest+location.search+location.hash:b+'/');})();</script>`;
if (!shell.includes('<head>')) throw new Error('unexpected app shell: no <head>');
fs.writeFileSync(path.join(OUT, '404.html'), shell.replace('<head>', '<head>' + guard));
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');

const size = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? size(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).size), 0);
const mb = (n) => (n / 1048576).toFixed(1) + ' MB';
console.log(`\nSite assembled in dist/ for ${siteBase}/`);
console.log(`  project site  ${mb(size(OUT) - size(path.join(OUT, 'new')) - (fs.existsSync(path.join(OUT, 'old')) ? size(path.join(OUT, 'old')) : 0))}`);
if (fs.existsSync(path.join(OUT, 'old'))) console.log(`  /old/         ${mb(size(path.join(OUT, 'old')))}`);
console.log(`  /new/         ${mb(size(path.join(OUT, 'new')))}`);
console.log(`Preview it exactly as GitHub Pages serves it:  node tools/serve-site.mjs`);
