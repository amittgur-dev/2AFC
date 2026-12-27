// Screenshots of every page of the experiment, for the methodology document.
// Runs a study (1, 2, 3 or 4) in headless Chromium at a
// 1300 x 820 window, 2x device pixel ratio, calibrated at 5.11 px/mm, with the
// deployed configuration pointed at a fake Supabase endpoint on this machine so
// the completion page looks exactly as deployed.
// Run: PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node tools/screenshot_methodology.mjs <out-dir> [study]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {listen, passSoundCheck} from '../tests/sound-check.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'site');
const OUT = path.resolve(process.argv[2] ?? 'methodology-screens');
const STUDY = process.argv[3] ?? '1';
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml'};
let base = '';
const configs = Object.fromEntries(['1', '2', '3', '4'].map(n => [n, fs.readFileSync(path.join(APP, n, 'config.js'), 'utf8')]));
const fake = c => { const r = c.replace(/supabase: \{url: '[^']*'/, `supabase: {url: '${base}supabase/'`); if (r === c) throw new Error('config not rewritten'); return r; };
const server = http.createServer((req, res) => {
  const p = req.url.split('?')[0];
  if (req.method === 'POST') { let body = ''; req.on('data', c => body += c); req.on('end', () => { const n = p === '/supabase/rest/v1/rpc/record_rows' ? JSON.parse(body).p_rows.length : 0; res.writeHead(200, {'Content-Type': 'application/json'}); res.end(String(n)); }); return; }
  const m = /^\/([1234])\/config\.js$/.exec(p);
  if (m) { res.writeHead(200, {'Content-Type': 'text/javascript', 'Cache-Control': 'no-store'}); return res.end(fake(configs[m[1]])); }
  let file = path.join(APP, p);
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, {'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store'});
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, r));
base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();
const context = await browser.newContext({viewport: {width: 1300, height: 820}, deviceScaleFactor: 2});
await listen(context);
await context.addInitScript(() => { Object.defineProperty(screen, 'width', {get: () => 1920}); Object.defineProperty(screen, 'height', {get: () => 1080}); });
fs.mkdirSync(OUT, {recursive: true});
// A full-page screenshot resizes the viewport for a moment, which the app can
// take for a screen change and answer with a recalibration; after such a
// shot, match the card again if that happened.
const shot = async (page, name, opts = {}) => {
  await page.screenshot({path: path.join(OUT, name + '.png'), ...opts});
  if (opts.fullPage && await page.evaluate(() => typeof lineSimilarityState === 'function' && lineSimilarityState().mode === 'calibration' && document.getElementById('calibration-notice').textContent !== '')) {
    await page.evaluate(w => { const r = document.getElementById('card-size'); r.value = w; r.dispatchEvent(new Event('input')); }, 85.6 * 5.11);
    await page.click('#confirm-card');
    await page.waitForSelector('#start:not([disabled])');
  }
};
const state = page => page.evaluate(() => lineSimilarityState());

// Study 1: every page in order.
const page = await context.newPage();
page.on('pageerror', e => { throw e; });
await page.goto(`${base}${STUDY}/?reset=1`);
const consentStep = async () => {
  if (!await page.isVisible('#consent-page')) return;
  await shot(page, '02-consent', {fullPage: true});
  await page.check('#consent-agree'); await page.click('#consent-continue');
};
await consentStep(); // study 2 opens on it; the others show it after the welcome page
await shot(page, '01-first-page', {fullPage: true});
if (await page.isVisible('#code-row')) await page.fill('#participant-code', '12345678');
await page.click('#begin');
await consentStep();
if (await page.isVisible('#demographics')) { await shot(page, '03-age-gender', {fullPage: true}); await page.fill('#age', '34'); await page.check('input[name=gender][value=female]'); await page.click('#demographics-continue'); }
await shot(page, '04-calibration');
await page.evaluate(w => { const r = document.getElementById('card-size'); r.value = w; r.dispatchEvent(new Event('input')); }, 85.6 * 5.11);
await shot(page, '04b-calibration-matched');
await page.click('#confirm-card');
await page.waitForSelector('#start:not([disabled])');
await shot(page, '05-instructions', {fullPage: true});
await page.click('#start');
// Study 2: the pages between its parts, photographed as they come up.
const between = async () => { for (let m; ['halfway', 'reminder', 'ready'].includes(m = (await state(page)).mode);) { if (!fs.existsSync(path.join(OUT, `05-${m}.png`))) await shot(page, `05-${m}`); await page.click(`#${m} .page-read`); } };
if (STUDY === '2') { await page.waitForSelector('#sound:not([hidden])'); await shot(page, '05-sound'); await passSoundCheck(page); await page.waitForSelector('#reminder:not([hidden])'); await between(); }
const seen = new Set();
const n = (await state(page)).total ?? 19;
for (let i = 0; i < n; i++) {
  await page.waitForFunction(k => lineSimilarityState().completed === k && (lineSimilarityState().ready || ['halfway', 'ready'].includes(lineSimilarityState().mode)), i);
  if (!(await state(page)).ready) { await between(); await page.waitForFunction(() => lineSimilarityState().ready); }
  const s = await state(page);
  if (!seen.has(s.presentation.trial_id)) await page.waitForTimeout(150);
  if (!seen.has(s.presentation.trial_id)) await shot(page, `06-trial-${String(i + 1).padStart(2, '0')}-${s.presentation.trial_id}-${s.presentation.left_condition}-vs-${s.presentation.right_condition}`);
  seen.add(s.presentation.trial_id);
  if (i === 0) { await page.waitForTimeout(100); }
  await page.keyboard.press(i % 2 ? 'ArrowRight' : 'ArrowLeft');
  if (i === 0) { await page.waitForTimeout(120); await shot(page, '06b-between-trials'); }
}
await page.waitForFunction(() => lineSimilarityState().mode === 'check');
await shot(page, '06c-final-question');
{ const options = await page.$$eval('#check-options input', es => es.map(e => e.value)); await page.click(`#check-options input[value="${options.find(o => !['Short videos', 'Written stories', 'Maths problems'].includes(o))}"]`); await page.click('#check-continue'); }
await page.waitForFunction(() => lineSimilarityState().mode === 'complete' && lineSimilarityState().submitted, null, {timeout: 60000});
await shot(page, '07-finished');
if (STUDY === '2') for (const id of ['retrain', 'stopped']) { // shown only to participants who do not respond in the training
  await page.evaluate(id => { for (const s of document.querySelectorAll('#app > section')) s.hidden = s.id !== id; }, id);
  await shot(page, `05-${id}`);
}
await page.close();

// The participant information and consent page prepared for the ethics application.
const consent = await context.newPage();
await consent.goto('file://' + path.join(ROOT, 'docs/methodology', STUDY === '1' ? 'consent-page.html' : `consent-page-${STUDY}.html`));
await consent.waitForTimeout(200);
await shot(consent, '02-consent-information', {fullPage: true});
await browser.close(); server.close();
console.log(fs.readdirSync(OUT).sort().join('\n'));
