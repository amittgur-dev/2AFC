// A page that was open before an update must show the new text after an
// ordinary reload. GitHub Pages lets browsers keep every file for ten minutes
// (cache-control: max-age=600), and a reload asks again only for the page
// itself, not for the scripts it loads: without a version in their addresses
// the consent text could stay the old one, or old and new files could mix.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'update-test-'));
const source = path.join(tmp, 'source'), out = path.join(tmp, 'pages');
const build = () => execFileSync('node', [path.join(source, 'tools/build_pages.mjs'), out], {stdio: 'ignore'});
for (const d of ['site', 'tools']) fs.cpSync(path.join(ROOT, d), path.join(source, d), {recursive: true});
for (const f of ['package.json']) fs.copyFileSync(path.join(ROOT, f), path.join(source, f));
build();
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json'};
const missing = [];
const server = http.createServer((req, res) => {
  let f = path.join(out, decodeURIComponent(req.url.split('?')[0]));
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { missing.push(req.url); res.writeHead(404); return res.end(); }
  res.writeHead(200, {'Content-Type': TYPES[path.extname(f)] ?? 'application/octet-stream', 'Cache-Control': 'max-age=600', 'Last-Modified': fs.statSync(f).mtime.toUTCString()});
  res.end(fs.readFileSync(f));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch(), errors = [];
try {
  const context = await browser.newContext({viewport: {width: 1300, height: 820}});
  const consent = async page => { if (await page.locator('#try-form').count()) await page.click('#try-form button'); await page.waitForSelector('#consent-page:not([hidden])'); return page.innerText('#consent-text'); };
  const open = async url => { const p = await context.newPage(); p.on('pageerror', e => errors.push(String(e))); await p.goto(base + url); return p; };
  const pages = [await open('2/'), await open('2-try/')];
  for (const p of pages) assert.ok((await consent(p)).includes('(reference SHW_2026_234, 14 December 2026)'));
  const config = path.join(source, 'site/2/config.js');
  fs.writeFileSync(config, fs.readFileSync(config, 'utf8').replace('(reference SHW_2026_234, 14 December 2026)', '(NEW TEXT)'));
  build();
  for (const p of pages) { await p.reload(); assert.ok((await consent(p)).includes('(NEW TEXT)'), `${new URL(p.url()).pathname}: an ordinary reload shows the updated consent text`); }
  assert.deepEqual(errors, []); assert.deepEqual(missing.filter(u => !u.includes('favicon')), []);
} finally { await browser.close(); server.close(); fs.rmSync(tmp, {recursive: true, force: true}); }
console.log('Passed: after an update an ordinary reload shows the new text, in study 2 and in the copy for colleagues.');
