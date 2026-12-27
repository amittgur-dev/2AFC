// Real-browser test of the colleagues' copy of study 2 (site/2-try), served
// from the Pages build: the time per trial can be changed, the run uses it,
// nothing is sent, and a second try skips the card match.
// Run: PLAYWRIGHT_MODULE=... node tests/try-test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {listen, passSoundCheck} from './sound-check.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png'};
const built = fs.mkdtempSync(path.join(os.tmpdir(), 'try-'));
execFileSync('node', [path.join(ROOT, 'tools/build_pages.mjs'), built]);
const server = http.createServer((req, res) => {
  let file = path.join(built, req.url.split('?')[0]);
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, {'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store'});
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}/2-try/`;
const browser = await chromium.launch();
const context = await browser.newContext({viewport: {width: 1300, height: 820}});
await context.addInitScript(() => { Object.defineProperty(screen, 'width', {get: () => 1920}); Object.defineProperty(screen, 'height', {get: () => 1080}); });
await listen(context);
const outside = [], errors = [];
context.on('request', r => { if (r.method() !== 'GET' || !r.url().startsWith(new URL(base).origin)) outside.push(r.method() + ' ' + r.url()); });
const page = await context.newPage();
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
const state = () => page.evaluate(() => lineSimilarityState());

await page.goto(base);
assert.equal(await page.inputValue('#limit'), '3000', 'starts from the experiment\'s own limit');
assert.equal((await page.innerText('#try')).replace(/\s+/g, ' ').trim(), 'Maximum time per trial, in milliseconds = 3 seconds Start To try another time, reload this page. You only need to match the card to the screen once.', 'nothing else is written on the first page');
assert.ok(!/rotation/i.test(await page.title()));
await page.fill('#limit', '10'); await page.click('#try-form button');
assert.ok(await page.isVisible('#limit'), 'a value out of range is not accepted');
await page.fill('#limit', '900');
assert.equal(await page.textContent('#limit-seconds'), '= 0.9 seconds');
await page.click('#try-form button');
await page.waitForFunction(() => globalThis.lineSimilarityState?.().mode === 'consent-page');
assert.equal(new URL(page.url()).searchParams.get('limit'), '900', 'the link carries the chosen time');
assert.ok((await page.innerText('#consent-text')).includes('at most 0.9 seconds'));
assert.ok(await page.$$eval('.brand img', imgs => Promise.all(imgs.map(i => i.decode().then(() => i.naturalWidth > 0)))).then(a => a.length === 2 && a.every(Boolean)), 'logos load');
const toInstructions = async card => {
  await page.check('#consent-agree'); await page.click('#consent-continue'); await page.click('#begin');
  assert.equal((await state()).mode, card ? 'calibration' : 'instructions', card ? 'the card is matched once' : 'and not again');
  if (card) { await page.evaluate(w => { const r = document.getElementById('card-size'); r.value = w; r.dispatchEvent(new Event('input')); }, 85.6 * 5.11); await page.click('#confirm-card'); }
};
await toInstructions(true);
assert.ok((await page.innerText('#instructions')).includes('at most 0.9 seconds'));
await page.waitForSelector('#start:not([disabled])'); await page.click('#start');
await passSoundCheck(page);
await page.waitForSelector('#reminder:not([hidden])');
await page.click('#reminder .page-read');
await page.waitForFunction(() => lineSimilarityState().ready);
const waited = await page.evaluate(() => new Promise(done => { const t0 = performance.now(); const tick = () => lineSimilarityState().completed === 1 ? done(performance.now() - t0) : setTimeout(tick, 5); tick(); }));
assert.ok(waited > 500 && waited < 1100, 'a trial ends after the chosen time: ' + waited);
// To the end, answering at once, then the way back to the first page.
for (let i = 1; i < 108; i++) {
  if ([6, 54, 60].includes(i)) { await page.waitForFunction(() => lineSimilarityState().mode !== 'experiment'); for (let m; (m = (await state()).mode) !== 'experiment';) await page.click(`#${m} .page-read`); }
  await page.waitForFunction(n => lineSimilarityState().completed > n || lineSimilarityState().ready && lineSimilarityState().completed === n, i, {polling: 10}); await page.keyboard.press('ArrowLeft');
  if ((await state()).completed > i) i = (await state()).completed - 1;
}
await page.waitForFunction(() => lineSimilarityState().mode === 'check');
await page.click('#check-options input[value="Figures made of small squares"]'); await page.click('#check-continue');
await page.waitForFunction(() => lineSimilarityState().mode === 'complete');
await page.click('#complete a:has-text("change the time")');
await page.waitForSelector('#limit');
assert.equal(await page.inputValue('#limit'), '900', 'the last choice is filled in');
await page.fill('#limit', '5000'); await page.click('#try-form button');
await page.waitForFunction(() => globalThis.lineSimilarityState?.().mode === 'consent-page');
await toInstructions(false);
assert.ok((await page.innerText('#instructions')).includes('at most 5 seconds'));
assert.deepEqual(outside, [], 'nothing is sent anywhere');
assert.deepEqual(errors, []);
await browser.close(); server.close(); fs.rmSync(built, {recursive: true, force: true});
console.log('Passed: the colleagues\' copy of study 2 (changed time limit in every text and in the trials, full run, nothing sent, card matched once).');
