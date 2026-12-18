#!/usr/bin/env node
/**
 * One command that checks the whole project before a deploy.
 *   node tools/check-all.mjs [--skip-build]
 * Runs: typecheck, statistics tests, Google Sheets tests, research validation, the site build,
 * and a crawl of the assembled site for broken links, missing files and console errors.
 */
import { execFileSync, execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skipBuild = process.argv.includes('--skip-build');
const results = [];
const has = (p) => fs.existsSync(path.join(root, p));

function step(name, fn, { optional = false, reason = '' } = {}) {
  process.stdout.write(`\n── ${name}\n`);
  if (optional && reason) { console.log(`   skipped: ${reason}`); results.push([name, 'skipped']); return; }
  try {
    const out = fn();
    if (out) console.log(String(out).trim().split('\n').slice(-6).join('\n'));
    results.push([name, 'ok']);
  } catch (e) {
    const out = (e.stdout ? String(e.stdout) : '') + (e.stderr ? String(e.stderr) : '') || String(e.message);
    console.log(out.trim().split('\n').slice(-20).join('\n'));
    results.push([name, 'FAILED']);
  }
}
const run = (cmd, args) => execFileSync(cmd, args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32' });

step('typecheck (new prototype)', () => run('npx', ['tsc', '--noEmit']) || 'no type errors');
step('statistics tests', () => run('node', ['site/assets/stats.test.js']));
step('Google Sheets tests', () => run('node', ['--test', 'tools/google-sheets/test/']), { optional: !has('tools/google-sheets/test'), reason: 'tools/google-sheets/test not present' });
step('desk research validation', () => run('node', ['tools/research/validate.mjs']), { optional: !has('tools/research/out/narrative.json'), reason: 'research output not present' });
step('research data file is current', () => {
  if (!has('tools/research/out/narrative.json')) throw new Error('skip');
  return run('node', ['tools/research/build-research.mjs']);
}, { optional: !has('tools/research/out/narrative.json'), reason: 'research output not present' });
step('build the site', () => run('node', ['tools/build-site.mjs', ...(skipBuild ? ['--skip-export'] : [])]));
step('site contents', () => {
  const need = ['index.html', 'prototype.html', 'test.html', 'results.html', 'submit.html', 'sheets.html', '404.html', '.nojekyll', 'new/index.html', 'old/index.html', 'assets/stats.js', 'assets/config.js'];
  const missing = need.filter((f) => !has(path.join('dist', f)));
  const leaked = fs.readdirSync(path.join(root, 'dist')).filter((f) => f.startsWith('_') || f.endsWith('.test.js'));
  const fixture = has('dist/data.csv') || has('dist/report-fixture.csv');
  const problems = [...missing.map((f) => 'missing ' + f), ...leaked.map((f) => 'should not be deployed: ' + f), ...(fixture ? ['fixture data was deployed'] : [])];
  if (problems.length) throw new Error(problems.join('\n'));
  return `all expected files present (${need.length} checked), nothing extra`;
});
step('crawl the assembled site', () => {
  const pages = fs.readdirSync(path.join(root, 'dist')).filter((f) => f.endsWith('.html') && !f.startsWith('_') && f !== '404.html');
  const port = 4199;
  const server = spawn(process.execPath, ['tools/serve-site.mjs', '--port', String(port)], { cwd: root, stdio: 'ignore', detached: false });
  try {
    const base = `http://localhost:${port}/watsons-tw-redesign`;
    const deadline = Date.now() + 15000;
    for (;;) {
      try { execSync(`node -e "fetch('${base}/index.html').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"`, { cwd: root, stdio: 'ignore' }); break; }
      catch { if (Date.now() > deadline) throw new Error('the local server did not start'); }
    }
    return execFileSync(process.execPath, ['tools/qa/site-links.mjs', ...pages], {
      cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, APP_URL: base },
    });
  } finally { server.kill(); }
}, { optional: !has('dist/index.html'), reason: 'the site was not built' });

step('no mention of Figma on the site', () => {
  const hits = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (!['new', 'img', 'sheets'].includes(e.name)) walk(p); continue; }
      if (!/\.(html|js|css|md|csv)$/.test(e.name)) continue;
      if (/figma/i.test(fs.readFileSync(p, 'utf8'))) hits.push(path.relative(root, p));
    }
  })(path.join(root, 'site'));
  if (hits.length) throw new Error('Figma is mentioned in: ' + hits.join(', '));
  return 'not mentioned';
});

console.log('\n' + '─'.repeat(60));
for (const [name, status] of results) console.log(`${status === 'ok' ? '  ok    ' : status === 'skipped' ? '  --    ' : '  FAIL  '}${name}`);
const failed = results.filter(([, s]) => s === 'FAILED').length;
console.log(failed ? `\n${failed} step(s) failed.` : '\nEverything passed. Serve it with: node tools/serve-site.mjs');
process.exit(failed ? 1 : 0);
