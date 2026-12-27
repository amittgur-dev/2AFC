// Real-browser flow test with Playwright (Chromium). It serves
// site/ over HTTP, calibrates at a known scale, answers every
// question by keyboard and mouse, checks timing and persistence, reloads
// mid-session to test recovery, shrinks the window to test the fit block,
// and inspects the completion/submission path. It cannot check physical size.
// Run: npm run test:browser
//   PLAYWRIGHT_MODULE=/path/to/playwright  (if not resolvable from here)
//   SCREENSHOTS=dir                        (optional: save trial screenshots)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {listen, hear, passSoundCheck} from './sound-check.mjs';

// The checks come in parts that do not depend on each other. Without PART every
// part runs, each in its own process, server and browser, at the same time.
const PARTS = ['study1', 'study1-live', 'study2', 'study3', 'study4', 'training', 'built'];
const PART = process.env.PART;
if (!PART) {
  const {spawn} = await import('node:child_process');
  const results = await Promise.all(PARTS.map(name => new Promise(done => {
    let output = ''; const child = spawn(process.execPath, [fileURLToPath(import.meta.url)], {env: {...process.env, PART: name}});
    child.stdout.on('data', d => { output += d; }); child.stderr.on('data', d => { output += d; });
    child.on('close', code => { console.log(code === 0 ? output.trim() : `FAILED ${name}\n${output}`); done(code === 0); });
  })));
  if (results.includes(false)) process.exit(1);
  console.log(`Passed all ${PARTS.length} parts of the real-browser flow.`);
  process.exit(0);
}
assert.ok(PARTS.includes(PART), 'PART is one of ' + PARTS.join(', '));
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../site');
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml'};
const posts = [];   // Netlify-style form posts
const firstBlockAsked = []; // session ids that asked which block comes first (study 2)
const sbPosts = []; // Supabase-style inserts: {table, query, apikey, auth, prefer, rows}
// The pilot config sends nothing; the main run is served a config that
// records to a fake Supabase on this server, with the download buttons and
// completion code on; the failure run uses the Netlify Forms path. (Served by
// the test server rather than Playwright routing, which would also intercept
// and drop the leaving-page sends.)
const configSource = fs.readFileSync(path.join(APP, '1/config.js'), 'utf8');
const configSource2 = fs.readFileSync(path.join(APP, '2/config.js'), 'utf8');
let configVariant2 = null; // study 2: null (deployed pilot config), 'supabase', or 'fast' (supabase, with a time limit of 250 ms)
const configSource3 = fs.readFileSync(path.join(APP, '3/config.js'), 'utf8');
let configVariant3 = null; // study 3: null (deployed config) or 'supabase' (pointed at this server's fake Supabase)
const configSource4 = fs.readFileSync(path.join(APP, '4/config.js'), 'utf8');
let configVariant4 = null; // study 4: as study 3
const REDIRECT4 = /redirectUrl: '([^']+)'/.exec(configSource4)[1];
const configFor2 = () => { const c = configSource2.replace(/supabase: \{url: '[^']*', anonKey: '[^']*'/, `supabase: {url: '${base}supabase/', anonKey: 'test-anon-key'`).replace('requireCode: false', 'requireCode: true').replace('interTrialIntervalMs: 500', 'interTrialIntervalMs: 60').replace('leadInMs: 1500', 'leadInMs: 100'); assert.notEqual(c, configSource2); return configVariant2 === 'fast' ? c.replace('responseWindowMs: 3000', 'responseWindowMs: 250').replace('requireCode: true', 'requireCode: false') : c; }; // study 2 run keeps exercising the typed code
// Variants: 'supabase' (deployed settings with the download buttons, code
// and session memory on, pointed at this server's fake Supabase), 'netlify'
// (Netlify Forms mode, for the failure path), 'deployed' (exactly the
// deployed config, only pointed at the fake Supabase).
let configVariant = 'supabase';
const fakeSupabase = c => c.replace(/supabase: \{url: '[^']*', anonKey: '[^']*'/, `supabase: {url: '${base}supabase/', anonKey: 'test-anon-key'`).replace(/redirectUrl: '[^']*'/, "redirectUrl: ''"); // no Prolific redirect in the test runs
const configFor = variant => {
  let c = configSource;
  if (variant === 'deployed') c = fakeSupabase(c);
  else {
    c = c.replace('allowDownload: false', 'allowDownload: true').replace('showCode: false', 'showCode: true').replace('rememberSession: false', 'rememberSession: true').replace('demographics: false', 'demographics: true').replace("responseMethods: ['keyboard']", "responseMethods: ['keyboard', 'pointer']"); // the test runs keep exercising the age and gender page
    c = variant === 'supabase' ? fakeSupabase(c) : c.replace("mode: 'supabase'", "mode: 'netlify-forms'");
  }
  assert.notEqual(c, configSource);
  return c;
};
const server = http.createServer((req, res) => {
  if (req.method === 'POST') {
    let body = ''; req.on('data', c => body += c); req.on('end', () => {
      const u = new URL(req.url, 'http://x');
      if (u.pathname === '/supabase/rest/v1/rpc/record_rows') { const b = JSON.parse(body); sbPosts.push({table: b.p_table, rows: b.p_rows, apikey: req.headers.apikey, auth: req.headers.authorization, prefer: req.headers.prefer}); res.writeHead(200, {'Content-Type': 'application/json'}); return res.end(String(b.p_rows.length)); }
      if (u.pathname === '/supabase/rest/v1/rpc/assign_similarity_with_rotation_first_block') { firstBlockAsked.push(JSON.parse(body).p_session_id); res.writeHead(200, {'Content-Type': 'application/json'}); return res.end('"four figurative parts"'); }
      if (u.pathname.startsWith('/supabase/')) { res.writeHead(404); return res.end('unexpected supabase path ' + u.pathname); }
      posts.push({url: req.url, body}); res.writeHead(200); res.end('ok');
    }); return;
  }
  if (req.url.split('?')[0] === '/1/config.js' && configVariant) { res.writeHead(200, {'Content-Type': 'text/javascript', 'Cache-Control': 'no-store'}); return res.end(configFor(configVariant)); }
  if (req.url.split('?')[0] === '/3/config.js' && configVariant3) { res.writeHead(200, {'Content-Type': 'text/javascript', 'Cache-Control': 'no-store'}); return res.end(fakeSupabase(configSource3)); }
  if (req.url.split('?')[0] === '/4/config.js' && configVariant4) { res.writeHead(200, {'Content-Type': 'text/javascript', 'Cache-Control': 'no-store'}); return res.end(fakeSupabase(configSource4).replace("redirectUrl: ''", `redirectUrl: '${REDIRECT4}'`)); } // study 4 keeps its deployed redirect, served by a stub below
  if (req.url.split('?')[0] === '/2/config.js' && configVariant2) { res.writeHead(200, {'Content-Type': 'text/javascript', 'Cache-Control': 'no-store'}); return res.end(configFor2()); }
  let file = path.join(APP, req.url.split('?')[0]);
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, {'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store'});
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}/`;
const exp1 = base + '1/'; // study 1 lives at /1/, study 2 at /2/
const browser = await chromium.launch();
const context = await browser.newContext({viewport: {width: 1300, height: 820}});
// Headless Chromium reports the viewport as the screen; pin it so a window
// resize is a resize, not a screen change.
await context.addInitScript(() => { Object.defineProperty(screen, 'width', {get: () => 1920}); Object.defineProperty(screen, 'height', {get: () => 1080}); });
const page = await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
const state = () => page.evaluate(() => lineSimilarityState());
// Gets a page from the first screen to calibration: code (when asked), consent (when shown), age and gender (when shown).
async function intro(p, {age = '34', gender = 'female'} = {}) {
  await p.click('#begin');
  if (await p.isVisible('#consent-page')) { assert.ok(await p.isDisabled('#consent-continue')); await p.check('#consent-agree'); await p.click('#consent-continue'); }
  if (await p.isVisible('#demographics')) { await p.fill('#age', age); await p.check(`input[name=gender][value=${gender}]`); await p.click('#demographics-continue'); }
}
// The final question: wait for it, pick an option (the first one named, or the study's true option), optionally fill the hidden field by script.
async function answerCheck(p, {option = 'Lines and simple figures', hidden = null} = {}) {
  await p.waitForFunction(() => lineSimilarityState().mode === 'check', null, {timeout: 30000});
  assert.ok(await p.isDisabled('#check-continue'), 'the final question must be answered');
  const shown = await p.$$eval('#check-options input', es => es.map(e => e.value));
  assert.equal(shown.length, 4);
  assert.ok((await p.$eval('.check-note', e => getComputedStyle(e).fontSize)) === '4px', 'the note for machines is not readable');
  if (hidden !== null) await p.evaluate(v => { document.getElementById('check-hidden').value = v; }, hidden);
  await p.click(`#check-options input[value="${option}"]`);
  await p.click('#check-continue');
}
const target = 5.11; let ppmm = Math.round(85.6 * target * 4) / 4 / 85.6; // the card slider snaps to 0.25 px; study1 checks this against the calibrated scale
const shots = process.env.SCREENSHOTS; if (shots) fs.mkdirSync(shots, {recursive: true});

const pilot = await browser.newContext({viewport: {width: 1300, height: 820}});
const countSounds = p => p.addInitScript(() => { globalThis.tones = 0; const start = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (...a) { globalThis.tones++; return start.apply(this, a); }; });

if (PART === 'study1') {
await page.goto(exp1 + '?pid=TEST-001&STUDY_ID=S1&reset=1');
assert.equal((await state()).mode, 'information');
assert.ok(await page.isHidden('#consent-row'), 'pilot has no consent checkbox');
assert.ok(await page.isHidden('#code-row'), 'a link with a participant id asks for no code');
const intro1 = await page.textContent('#information');
assert.ok(intro1.includes('This is a study in visual perception. You will see a series of images, each featuring a reference object (A) at the top') && intro1.includes('not an intelligence test') && intro1.includes('The data will be treated anonymously.') && intro1.includes('Before you start, if you agree to participate') && intro1.includes('The experiment will only take 3–5 minutes.') && intro1.includes('Questions about the experiment can be sent to Amit.Gur@UAntwerpen.be') && !intro1.includes('Amit.Gur@UAntwerpen.be.'), 'study 1 introduction');
assert.ok(await page.isHidden('#study-title'), 'no title on the first page of study 1');
assert.ok(!intro1.includes('PILOT STUDY'), 'no label above the first page text');
assert.ok(await page.isHidden('#version-line') && !(await page.evaluate(() => document.getElementById('information').innerText)).includes('Protocol '), 'no version line on the first page');
assert.ok(intro1.indexOf('Questions about the experiment') > intro1.indexOf('Continue'), 'contact line at the bottom');
await page.click('#begin');
// Consent page: text from the config, Continue only after agreeing.
assert.equal((await state()).mode, 'consent-page');
const consentText = await page.textContent('#consent-text');
assert.ok(consentText.startsWith('Dear participant,') && consentText.includes('for up to 10 years after the end of the study') && consentText.includes('Data that has already been collected can be used') && consentText.includes('Amit.Gur@UAntwerpen.be') && !consentText.includes('Amit.Gur@UAntwerpen.be..'), consentText.slice(0, 200));
assert.deepEqual(await page.$$eval('#consent-text .highlight', es => es.map(e => e.textContent)), [], 'nothing pending in the consent');
assert.ok(consentText.includes('reference SHW_2026_207, 14 December 2026'));
assert.equal(await page.textContent('#consent-page h1'), 'Participant information and consent');
assert.ok(await page.isDisabled('#consent-continue'));
await page.check('#consent-agree'); await page.click('#consent-continue');
// Age and gender, both required, age at least 18.
assert.equal((await state()).mode, 'demographics');
assert.ok(await page.isDisabled('#demographics-continue'));
await page.fill('#age', '17'); await page.check('input[name=gender][value=non-binary]');
assert.ok(await page.isDisabled('#demographics-continue'), 'age 17 is refused');
await page.fill('#age', '34');
assert.ok(!(await page.isDisabled('#demographics-continue')));
await page.check('input[name=gender][value=female]');
await page.click('#demographics-continue');
assert.equal((await state()).mode, 'calibration');
assert.deepEqual((await state()).demographics && [(await state()).demographics.age, (await state()).demographics.gender], [34, 'female']);
// Calibrate at 5.11 px/mm by setting the card width directly.
await page.evaluate(w => { const r = document.getElementById('card-size'); r.value = w; r.dispatchEvent(new Event('input')); }, 85.6 * target);
// Stimuli that cannot be downloaded leave a message and a retry, not a dead end.
await page.route('**/assets/*.svg', route => route.abort());
await page.click('#confirm-card');
assert.equal((await state()).mode, 'instructions');
assert.ok(Math.abs((await state()).pixelsPerMm - ppmm) < 1e-3, 'realised scale'); ppmm = (await state()).pixelsPerMm;
assert.ok(Math.abs(ppmm - target) < .01, 'calibration close to target: ' + ppmm);
await page.waitForFunction(() => /could not be loaded/.test(document.getElementById('instructions-notice').textContent));
assert.ok(!(await page.isDisabled('#start')), 'Start is usable again after a failed preload');
await page.unroute('**/assets/*.svg');
await page.click('#start');
await page.waitForFunction(() => lineSimilarityState().ready || document.getElementById('instructions-notice').textContent === '');
if ((await state()).mode === 'instructions') await page.click('#start');
await page.waitForFunction(() => lineSimilarityState().mode === 'experiment');
// Back to the instructions flow check from a clean session.
await page.goto(exp1 + '?pid=TEST-001&STUDY_ID=S1&reset=1');
await intro(page);
await page.evaluate(w => { const r = document.getElementById('card-size'); r.value = w; r.dispatchEvent(new Event('input')); }, 85.6 * target);
await page.click('#confirm-card');
assert.equal((await state()).mode, 'instructions');
await page.waitForSelector('#start:not([disabled])');
assert.equal(await page.textContent('#trial-count'), '33');
assert.ok((await page.textContent('#instructions')).includes('series of 33 screens') && (await page.textContent('#instructions')).includes('lasts 3 to 5 minutes'));
await page.click('#start');
await page.waitForFunction(() => lineSimilarityState().ready);
let s = await state();
assert.equal(s.mode, 'experiment'); assert.equal(s.total, 33); assert.equal(s.completed, 0);
// Rendered sizes equal physical mm × scale, for every object on the first screen.
const objects = await page.$$eval('#stage .object', els => els.map(e => ({w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height, wmm: +e.dataset.widthMm, hmm: +e.dataset.heightMm, label: e.querySelector('.label').textContent})));
assert.equal(objects.length, 3);
for (const o of objects) { assert.ok(Math.abs(o.w - o.wmm * ppmm) < .05 && Math.abs(o.h - o.hmm * ppmm) < .05, 'calibrated size for ' + o.label); }
assert.deepEqual(objects.map(o => o.label), ['A', 'B', 'C']);
const stage = await page.$eval('#stage', e => e.getBoundingClientRect());
assert.ok(Math.abs(stage.width - 240 * ppmm) < .05 && Math.abs(stage.height - 120 * ppmm) < .05);
if (shots) await page.screenshot({path: path.join(shots, 'trial-1.png')});
// Hiding the tab interrupts the trial; showing it again re-presents it and responses work.
await page.evaluate(() => { Object.defineProperty(document, 'hidden', {get: () => true, configurable: true}); Object.defineProperty(document, 'visibilityState', {get: () => 'hidden', configurable: true}); document.dispatchEvent(new Event('visibilitychange')); });
s = await state(); assert.equal(s.ready, false); assert.deepEqual(s.interruptions, ['hidden']);
assert.ok(await page.$eval('#stage', e => e.classList.contains('blank')), 'stimulus hidden while interrupted');
await page.evaluate(() => { Object.defineProperty(document, 'hidden', {get: () => false, configurable: true}); Object.defineProperty(document, 'visibilityState', {get: () => 'visible', configurable: true}); document.dispatchEvent(new Event('visibilitychange')); });
await page.waitForFunction(() => lineSimilarityState().ready);
assert.equal((await state()).attempts, 2);
// A response before the next screen is ready must be ignored; a double press counts once.
await page.waitForTimeout(300);
await page.keyboard.press('ArrowLeft');
await page.keyboard.press('ArrowLeft');
await page.waitForTimeout(100);
assert.equal((await state()).completed, 1);
assert.equal((await state()).ready, false, 'blank inter-trial interval');
await page.waitForFunction(() => lineSimilarityState().ready && lineSimilarityState().completed === 1);
await page.keyboard.press('ArrowRight');
await page.waitForFunction(() => lineSimilarityState().ready && lineSimilarityState().completed === 2);
// Mouse response on C.
await page.click('#stage .object[aria-label="Choose C"]');
await page.waitForFunction(() => lineSimilarityState().ready && lineSimilarityState().completed === 3);
let saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), 'line-similarity:session:v1');
assert.equal(saved.participant_id, 'TEST-001'); assert.deepEqual(saved.url_parameters, {STUDY_ID: 'S1'});
assert.equal(saved.trials.length, 3);
assert.deepEqual(saved.trials.map(t => t.chosen_side), ['left', 'right', 'right']);
assert.deepEqual(saved.trials.map(t => t.response_method), ['keyboard', 'keyboard', 'pointer']);
assert.equal(saved.trials[0].attempts, 2); assert.deepEqual(saved.trials[0].interruptions.map(i => i.type), ['hidden']);
assert.equal(saved.storage_available, true);
for (const t of saved.trials) {
  assert.ok(t.reaction_time_ms > 0 && t.reaction_time_ms < 5000, 'reaction time recorded: ' + t.reaction_time_ms);
  assert.equal(t.chosen_asset_id, t.chosen_side === 'left' ? t.left_asset_id : t.right_asset_id);
  assert.equal(t.chosen_condition, t.chosen_side === 'left' ? t.left_condition : t.right_condition);
  assert.equal(t.pixels_per_mm, saved.calibration.pixels_per_mm);
}
assert.ok(saved.trials[0].reaction_time_ms >= 300, 'timing starts at stimulus onset, not at the key press: ' + saved.trials[0].reaction_time_ms);
const sequenceBefore = saved.sequence.map(p => p.trial_id + p.side_assignment).join();

// Reload mid-session: the session resumes after recalibration with the same sequence.
await page.goto(exp1);
assert.equal((await state()).mode, 'information');
assert.ok(!(await page.isHidden('#resume-notice')));
assert.ok((await page.textContent('#resume-notice')).includes('3 of 33'));
await page.click('#begin');
assert.equal((await state()).mode, 'calibration', 'consent and demographics are not asked again on resume');
await page.evaluate(w => { const r = document.getElementById('card-size'); r.value = w; r.dispatchEvent(new Event('input')); }, 85.6 * target);
await page.click('#confirm-card');
await page.waitForFunction(() => lineSimilarityState().mode === 'experiment' && lineSimilarityState().ready);
s = await state(); assert.equal(s.completed, 3); assert.equal(s.session_id, saved.session_id);
assert.equal(s.presentation.presentation_index, 3);
saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), 'line-similarity:session:v1');
assert.equal(saved.sequence.map(p => p.trial_id + p.side_assignment).join(), sequenceBefore, 'assigned order survives reload');
assert.equal(saved.calibration_history.length, 2);

// Too little space: responses are blocked and the trial restarts when space returns.
await page.setViewportSize({width: 900, height: 820});
await page.waitForSelector('#fit-overlay:not([hidden])');
assert.ok((await page.textContent('#fit-message')).includes('1259 × 704'));
await page.keyboard.press('ArrowLeft');
assert.equal((await state()).completed, 3, 'blocked screen accepts no response');
await page.setViewportSize({width: 1300, height: 820});
await page.waitForFunction(() => document.getElementById('fit-overlay').hidden);
await page.waitForFunction(() => lineSimilarityState().ready);
assert.equal((await state()).attempts, 2);
if (shots) await page.screenshot({path: path.join(shots, 'trial-4-after-block.png')});

// A zoom change (device pixel ratio) invalidates the calibration mid-trial.
await page.evaluate(() => { Object.defineProperty(window, 'devicePixelRatio', {get: () => 1.25, configurable: true}); window.dispatchEvent(new Event('resize')); });
assert.equal((await state()).mode, 'calibration');
assert.ok((await page.textContent('#calibration-notice')).includes('zoom changed'));
await page.evaluate(w => { const r = document.getElementById('card-size'); r.value = w; r.dispatchEvent(new Event('input')); }, 85.6 * target);
await page.click('#confirm-card');
await page.waitForFunction(() => lineSimilarityState().mode === 'experiment' && lineSimilarityState().ready);
assert.equal((await state()).completed, 3); assert.equal((await state()).attempts, 3);

// A stimulus that fails to load keeps the screen blank, is recorded, and the trial proceeds once it loads.
await page.waitForFunction(() => lineSimilarityState().ready && lineSimilarityState().completed === 3);
await page.route('**/assets/*.svg', route => route.abort());
await page.keyboard.press('ArrowLeft');
await page.waitForFunction(() => lineSimilarityState().completed === 4 && lineSimilarityState().interruptions.includes('image-error'));
assert.equal((await state()).ready, false);
assert.ok((await page.textContent('#trial-notice')).includes('Loading'));
assert.ok(await page.$eval('#stage', e => e.classList.contains('blank')));
await page.unroute('**/assets/*.svg');
await page.waitForFunction(() => lineSimilarityState().ready && lineSimilarityState().completed === 4);
assert.ok((await state()).attempts >= 2);
assert.equal(await page.textContent('#trial-notice'), '');
// Answer the remaining questions, screenshotting a few.
for (let i = 4; i < 33; i++) {
  await page.waitForFunction(n => lineSimilarityState().ready && lineSimilarityState().completed === n, i);
  if (shots && (i === 5 || i === 10 || i === 15)) await page.screenshot({path: path.join(shots, `trial-${i + 1}.png`)});
  await page.keyboard.press(i % 2 ? 'ArrowRight' : 'ArrowLeft');
}
await answerCheck(page);
await page.waitForFunction(() => lineSimilarityState().mode === 'complete');
await page.waitForFunction(() => /saved|could not/.test(document.getElementById('submit-status').textContent));
saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), 'line-similarity:session:v1');
assert.equal(saved.completion_status, 'complete'); assert.equal(saved.trials.length, 33);
assert.deepEqual(saved.trials.map(t => t.trial_id).sort(), saved.sequence.map(p => p.trial_id).sort());
assert.deepEqual(saved.trials[3].interruptions.map(i => i.type), ['insufficient-space', 'screen-change']);
assert.equal(saved.trials[3].attempts, 3);
assert.ok(saved.trials[4].interruptions.some(i => i.type === 'image-error'));
assert.equal(saved.calibration_history.length, 3);
assert.ok(saved.ended_at && saved.environment_at_end && saved.environment_at_end.max_touch_points !== undefined);
assert.ok(saved.events.some(e => e.type === 'resumed') && saved.events.some(e => e.type === 'consented'));
// Supabase: keepalive inserts when the page was left mid-session (an
// 'abandoned' session row and 3 essential trial rows), then the completion
// inserts (a 'complete' session row and all 33 full trial rows).
const sb = table => sbPosts.filter(p => p.table === table);
assert.equal(posts.length, 0, 'nothing went to Netlify');
assert.equal(sbPosts.length, 4, JSON.stringify(sbPosts.map(p => [p.table, p.rows.length])) + ' submissions: ' + JSON.stringify(saved.submissions));
for (const p of sbPosts) { assert.equal(p.apikey, 'test-anon-key'); assert.equal(p.auth, undefined, 'a non-JWT key is sent as apikey only'); assert.ok(Array.isArray(p.rows) && p.rows.length > 0); }
const [abandonedRow, completeRow] = sb('lines_with_edges_prolific_sessions').map(p => p.rows[0]);
assert.equal(abandonedRow.submitted_status, 'abandoned'); assert.equal(abandonedRow.trials_completed, 3); assert.equal(abandonedRow.attempt, 1); assert.ok(abandonedRow.record.compact);
assert.equal(completeRow.submitted_status, 'complete'); assert.equal(completeRow.completion_status, 'complete'); assert.equal(completeRow.trials_completed, 33); assert.equal(completeRow.attempt, 2);
assert.equal(completeRow.experiment_id, 'exp1-lines-with-edges'); assert.equal(completeRow.experiment_name, 'Lines with edges'); assert.equal(completeRow.participant_id, 'TEST-001');
assert.equal(completeRow.session_id, saved.session_id); assert.equal(completeRow.pixels_per_mm, saved.calibration.pixels_per_mm); assert.equal(completeRow.record.trials.length, 33); assert.ok(completeRow.design.seed !== undefined);
assert.equal(completeRow.age, 34); assert.equal(completeRow.gender, 'female');
assert.equal(completeRow.ai_check_answer, 'Lines and simple figures'); assert.equal(completeRow.hidden_field_value, ''); assert.equal(completeRow.auto_webdriver, true, 'headless automation announces itself');
assert.ok(Number.isInteger(completeRow.pointer_moves) && Number.isInteger(completeRow.untrusted_events) && completeRow.pointer_clicks >= 1, 'behaviour counters: ' + JSON.stringify([completeRow.pointer_moves, completeRow.pointer_clicks, completeRow.untrusted_events])); assert.deepEqual([abandonedRow.age, abandonedRow.gender], [34, 'female']);
assert.ok(saved.consented_at && saved.demographics.at && saved.events.some(e => e.type === 'demographics'));
const [partialTrials, fullTrials] = sb('lines_with_edges_prolific_trials').map(p => p.rows);
assert.equal(partialTrials.length, 3); assert.ok(!('viewport' in partialTrials[0]) && partialTrials[0].reaction_time_ms > 0 && partialTrials[0].trial_id);
assert.equal(fullTrials.length, 33);
assert.deepEqual(fullTrials.map(r => r.presentation_index), [...Array(33).keys()]);
assert.ok(fullTrials.every(r => r.session_id === saved.session_id && r.experiment_id === 'exp1-lines-with-edges' && r.reaction_time_ms > 0 && r.viewport && r.chosen_condition && r.left_condition !== r.right_condition && r.stimulus_onset_at && r.response_at));
assert.deepEqual(saved.submissions.map(s => s.status_sent), ['abandoned', 'complete']);
assert.equal(saved.submissions[0].status, 'keepalive-compact'); assert.equal(saved.submissions[0].ok, true); assert.equal(saved.submissions[0].unconfirmed, true);
assert.equal(saved.submissions[1].status, 'supabase'); assert.equal(saved.submissions[1].ok, true); assert.ok(saved.submissions[1].bytes > 10000);
assert.ok((await page.textContent('#completion-code')).includes(saved.session_id));
assert.ok(await page.isVisible('#download-csv'));
if (shots) await page.screenshot({path: path.join(shots, 'complete.png')});
// A zoom change on the completion page neither recalibrates nor resubmits.
await page.evaluate(() => { Object.defineProperty(window, 'devicePixelRatio', {get: () => 1.5, configurable: true}); window.dispatchEvent(new Event('resize')); });
assert.equal((await state()).mode, 'complete');
await page.waitForTimeout(200);
assert.equal(sbPosts.length, 4);
// Revisiting a completed session does not restart it.
await page.goto(exp1);
await page.waitForFunction(() => lineSimilarityState().mode === 'complete');
assert.ok((await page.textContent('#submit-status')).includes('already completed'));
assert.equal(sbPosts.length, 4, 'a confirmed send is not repeated on revisit');
// A different participant id in the URL starts a fresh session instead of showing the first participant's code.
await page.goto(exp1 + '?pid=TEST-002');
assert.equal((await state()).mode, 'information');
assert.equal((await state()).participant_id, 'TEST-002'); assert.equal((await state()).completed, 0);
assert.ok(await page.isHidden('#resume-notice'));
// Safari-style zoom (viewport width changes, window width does not) forces recalibration.
await intro(page);
await page.evaluate(w => { const r = document.getElementById('card-size'); r.value = w; r.dispatchEvent(new Event('input')); }, 85.6 * target);
await page.click('#confirm-card');
const outer = await page.evaluate(() => outerWidth);
if (outer > 0) {
  await page.evaluate(() => { Object.defineProperty(window, 'innerWidth', {get: () => 1180, configurable: true}); window.dispatchEvent(new Event('resize')); });
  assert.equal((await state()).mode, 'calibration');
  assert.ok((await page.textContent('#calibration-notice')).includes('zoom changed'));
} else console.log('note: outerWidth is 0 in this headless browser; Safari zoom check skipped');

// Failed submission path (Netlify Forms mode): a server that rejects the post leaves a retry and download.
configVariant = 'netlify';
const page2 = await context.newPage();
page2.on('pageerror', e => errors.push(String(e)));
await page2.route('**/*', route => route.request().method() === 'POST' ? route.fulfill({status: 500, body: 'no'}) : route.continue());
await page2.goto(exp1 + '?reset=1&pid=TEST-FAIL');
await intro(page2);
await page2.evaluate(w => { const r = document.getElementById('card-size'); r.value = w; r.dispatchEvent(new Event('input')); }, 85.6 * target);
await page2.click('#confirm-card');
await page2.waitForSelector('#start:not([disabled])'); await page2.click('#start');
for (let i = 0; i < 33; i++) { await page2.waitForFunction(n => lineSimilarityState().ready && lineSimilarityState().completed === n, i); await page2.keyboard.press('b'); }
await answerCheck(page2, {option: 'Written stories', hidden: 'filled by script'});
await page2.waitForFunction(() => /could not be sent/.test(document.getElementById('submit-status').textContent));
assert.ok(await page2.isVisible('#retry-submit') && await page2.isVisible('#download-json'));
const [downloadEvent] = await Promise.all([page2.waitForEvent('download'), page2.click('#download-csv')]);
const csvText = fs.readFileSync(await downloadEvent.path(), 'utf8');
assert.equal(csvText.trim().split('\n').length, 34);
assert.ok(csvText.startsWith('experiment_id,session_id,participant_id'));
const saved2 = await page2.evaluate(k => JSON.parse(localStorage.getItem(k)), 'line-similarity:session:v1');
assert.ok(saved2.trials.every(t => t.chosen_side === 'left' && t.response_method === 'keyboard'));
assert.ok(saved2.submissions.some(s => s.ok === false));
assert.deepEqual([saved2.check.answer, saved2.check.hidden_field_value, saved2.check.options_shown.length], ['Written stories', 'filled by script', 4], 'the trap answer and the scripted hidden field are recorded');

}

if (PART === 'study1-live') {
// The deployed config (pointed at the fake Supabase): the run is recorded and the final page says only thank you.
configVariant = 'deployed';
const page3 = await pilot.newPage();
page3.on('pageerror', e => errors.push(String(e)));
const before = sbPosts.length;
await page3.goto(exp1 + '?reset=1');
assert.equal(await page3.textContent('#study-title'), 'Similarity judgment');
assert.ok((await page3.textContent('#information')).includes('series of images'));
// Prolific recruitment: no participant id in the link asks for no code (the Prolific link carries PROLIFIC_PID).
assert.ok(await page3.isHidden('#code-row'), 'study 1 asks for no code');
assert.ok(!(await page3.isDisabled('#begin')));
await intro(page3, {age: '41', gender: 'male'});
assert.equal((await page3.evaluate(() => lineSimilarityState())).participant_id ?? null, null, 'no code, no participant id');
await page3.evaluate(w => { const r = document.getElementById('card-size'); r.value = w; r.dispatchEvent(new Event('input')); }, 85.6 * target);
await page3.click('#confirm-card');
assert.equal((await page3.evaluate(() => lineSimilarityState())).mode, 'instructions');
await page3.waitForSelector('#start:not([disabled])'); await page3.click('#start');
// Deployed setting: arrow keys only; a click on an object is ignored.
await page3.waitForFunction(() => lineSimilarityState().ready);
await page3.click('#stage .object[aria-label="Choose B"]'); await page3.waitForTimeout(150);
assert.equal((await page3.evaluate(() => lineSimilarityState())).completed, 0, 'clicks are ignored when only the keyboard is allowed');
for (let i = 0; i < 33; i++) { await page3.waitForFunction(n => lineSimilarityState().ready && lineSimilarityState().completed === n, i); await page3.keyboard.press('ArrowRight'); }
await answerCheck(page3);
await page3.waitForFunction(() => lineSimilarityState().mode === 'complete' && lineSimilarityState().submitted);
assert.equal((await page3.evaluate(() => document.getElementById('complete').innerText)).replace(/\s+/g, ' ').trim(), 'FINISHED The study is now completed. Thank you very much for your participation, which will contribute to enhancing our understanding of how similarity works. For questions, you can email Amit.Gur@UAntwerpen.be.', 'a successful save shows the thank-you text and the Prolific note');
assert.ok(await page3.isHidden('#completion-code') && await page3.isHidden('#download-csv'));
const pilotSaved = await page3.evaluate(k => JSON.parse(localStorage.getItem(k)), 'line-similarity:session:v1');
assert.equal(pilotSaved.experiment_id, 'exp1-lines-with-edges'); assert.equal(pilotSaved.trials.length, 33);
assert.equal(pilotSaved.participant_id ?? null, null);
assert.deepEqual(sbPosts.slice(before).map(p => [p.table, p.rows.length]), [['lines_with_edges_prolific_sessions', 1], ['lines_with_edges_prolific_trials', 33]], 'the deployed config records the run');
assert.equal(sbPosts[before].rows[0].participant_id, null); assert.deepEqual([sbPosts[before].rows[0].age, sbPosts[before].rows[0].gender], [null, null], 'deployed: no age or gender page');
await page3.goto(exp1);
assert.equal(sbPosts.length, before + 2, 'a confirmed save is not re-sent on the next visit');
assert.equal((await page3.evaluate(() => lineSimilarityState())).mode, 'information', 'a pilot visit always starts afresh');
assert.notEqual((await page3.evaluate(() => lineSimilarityState())).session_id, pilotSaved.session_id);

}

if (PART === 'study2') {
// Experiment 2: 24 questions, 42.64 mm images, consent page, and registration into its own tables.
configVariant2 = 'supabase';
const sbBefore = sbPosts.length;
const page4 = await pilot.newPage(); await listen(page4);
page4.on('pageerror', e => errors.push(String(e)));
await countSounds(page4);
await page4.goto(base + '2/?reset=1');
// With requireCode on (test variant): without an id in the link a code is required before continuing.
// Consent comes first; nothing moves on without the tick.
assert.equal((await page4.evaluate(() => lineSimilarityState())).mode, 'consent-page', 'study 2 opens on its consent page');
assert.ok(await page4.isDisabled('#consent-continue'));
await page4.check('#consent-agree'); await page4.click('#consent-continue');
assert.equal((await page4.evaluate(() => lineSimilarityState())).mode, 'information', 'the welcome page follows the consent page');
assert.ok(await page4.isVisible('#code-row'));
assert.ok(await page4.isDisabled('#begin'));
assert.ok((await page4.textContent('#code-row')).includes('make up an 8-digit number'));
await page4.fill('#participant-code', '1234567');
assert.ok(await page4.isDisabled('#begin'), 'seven digits is not a valid code');
await page4.fill('#participant-code', 'K7P3QM');
assert.ok(await page4.isDisabled('#begin'), 'letters are not a valid code');
await page4.fill('#participant-code', ' 12345678 ');
assert.ok(!(await page4.isDisabled('#begin')));
await page4.evaluate(() => document.activeElement.blur()); await page4.keyboard.press('Space');
assert.equal((await page4.evaluate(() => lineSimilarityState())).mode, 'information', 'the pages move on with their buttons, not with SPACE');
await page4.click('#begin');
assert.equal((await page4.evaluate(() => lineSimilarityState())).mode, 'calibration', 'study 2 has no demographics page');
await page4.evaluate(w => { const r = document.getElementById('card-size'); r.value = w; r.dispatchEvent(new Event('input')); }, 85.6 * target);
await page4.click('#confirm-card');
await page4.waitForSelector('#start:not([disabled])');
const st4 = () => page4.evaluate(() => lineSimilarityState());
const at4 = (mode, completed) => page4.waitForFunction(([m, n]) => lineSimilarityState().mode === m && lineSimilarityState().completed === n, [mode, completed], {timeout: 15000});
await page4.click('#start');
// The sound check: the numbers are not on the page; a wrong answer gives new numbers; the right one goes on.
await at4('sound', 0);
assert.equal(firstBlockAsked.length, 0, 'the first block is not assigned before the sound check is passed');
assert.ok(await page4.isDisabled('#sound-continue'), 'nothing to answer before the numbers are played');
{ const first = await hear(page4);
  assert.ok(/^[1-9]{4}$/.test(first), first);
  const stored = () => page4.evaluate(() => JSON.stringify(lineSimilarityState()) + document.body.innerText + JSON.stringify(localStorage));
  assert.ok(!(await stored()).includes(first), 'the numbers are nowhere to be read');
  await page4.waitForFunction(() => !document.getElementById('sound-play').disabled);
  assert.equal(await hear(page4), first, 'the same numbers can be played again');
  await page4.fill('#sound-answer', first === '1234' ? '1235' : '1234'); await page4.click('#sound-continue');
  await page4.waitForFunction(() => document.getElementById('sound-notice').textContent !== '');
  assert.equal((await st4()).mode, 'sound'); assert.equal(await page4.inputValue('#sound-answer'), '');
  assert.ok(await page4.isHidden('#sound-help'));
  const second = await hear(page4); assert.notEqual(second, first, 'new numbers after a wrong answer');
  await page4.fill('#sound-answer', second.split('').join(' ')); await page4.press('#sound-answer', 'Enter'); }
// A screen of its own with the keys before the training; the arrow keys do nothing there.
await at4('reminder', 0);
assert.equal(firstBlockAsked.length, 1, 'the server is asked once which block comes first');
await page4.keyboard.press('ArrowLeft'); assert.equal((await st4()).mode, 'reminder');
assert.ok((await page4.innerText('#reminder')).includes('Press the LEFT arrow key if the left object is more similar.'));
await page4.click('#reminder .page-read');
await page4.waitForFunction(() => lineSimilarityState().ready);
const s4 = await st4();
assert.equal(s4.total, 108, '96 trials and two trainings of 6'); assert.ok(['sub', 'whole', 'shape'].includes(s4.presentation.left_condition));
assert.deepEqual([s4.presentation.block, s4.presentation.phase, s4.presentation.group], [1, 'training', 'four figurative parts'], 'the training comes from the block the server chose');
for (const k of ['b', 'B', 'c', 'C']) await page4.keyboard.press(k);
await page4.click('#stage .object[aria-label="Left object"]', {force: true}); await page4.waitForTimeout(150);
assert.equal((await st4()).completed, 0, 'study 2: only the left and right arrow keys answer');
// The objects do not look clickable: no hand cursor over them, and a click neither answers nor selects one.
assert.deepEqual(await page4.$$eval('#stage .object', els => els.map(e => { const r = e.getBoundingClientRect(), over = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return [getComputedStyle(over).cursor === 'pointer', !!over.closest('.object')]; })), [[false, false], [false, false], [false, false]]);
{ const r = await page4.$eval('#stage .object:nth-child(2)', e => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
  await page4.mouse.click(...r); assert.deepEqual([(await st4()).completed, await page4.evaluate(() => document.activeElement.closest('.object') === null)], [0, true]); }
const objs4 = await page4.$$eval('#stage .object', els => els.map(e => ({w: e.getBoundingClientRect().width, src: e.querySelector('img').currentSrc, text: e.textContent, x: e.getBoundingClientRect().x, y: e.getBoundingClientRect().y})));
assert.equal(objs4.length, 3);
for (const o of objs4) { assert.ok(Math.abs(o.w - 42.64 * ppmm) < .1); assert.ok(/\/2\/assets\/S\d{3}\.svg$/.test(o.src), o.src); assert.equal(o.text, '', 'no letters'); }
assert.ok(objs4[0].y < objs4[1].y && objs4[1].x < objs4[0].x && objs4[2].x > objs4[0].x, 'reference above, comparison objects left and right');
assert.equal((await page4.innerText('#experiment')).trim(), 'Which is more similar to the upper object?', 'nothing else is written on a trial: no counter, no buttons, no letters');
if (shots) await page4.screenshot({path: path.join(shots, 'rotation-trial-1.png')});
// No answer: after 3 s the sound plays and the next trial comes.
assert.equal(await page4.evaluate(() => tones), 0);
await at4('experiment', 1);
assert.ok(await page4.evaluate(() => tones) > 0, 'the sound tells that the time is up');
// Hidden for longer than the limit: the clock stops, and the trial is shown again with its full time.
await page4.waitForFunction(() => lineSimilarityState().ready && lineSimilarityState().completed === 1);
await page4.evaluate(() => { Object.defineProperty(document, 'hidden', {get: () => true, configurable: true}); document.dispatchEvent(new Event('visibilitychange')); });
await page4.waitForTimeout(3300); assert.equal((await st4()).completed, 1, 'no time runs out while the page is hidden');
await page4.evaluate(() => { Object.defineProperty(document, 'hidden', {get: () => false, configurable: true}); document.dispatchEvent(new Event('visibilitychange')); });
const pages4 = [], ready4 = [];
for (let i = 1; i < 108; i++) {
  if ([6, 54, 60].includes(i)) {
    await page4.waitForFunction(n => lineSimilarityState().mode !== 'experiment' && lineSimilarityState().completed === n, i);
    for (let m; (m = (await st4()).mode) !== 'experiment';) { pages4.push([i, m]); if (m === 'ready') ready4.push(await page4.innerText('#ready p:visible')); await page4.click(`#${m} .page-read`); }
  }
  await page4.waitForFunction(n => lineSimilarityState().ready && lineSimilarityState().completed === n, i); await page4.keyboard.press(i % 3 ? 'ArrowLeft' : 'ArrowRight');
}
assert.deepEqual(pages4, [[6, 'ready'], [54, 'halfway'], [54, 'reminder'], [60, 'ready']], 'the pages between the parts');
assert.deepEqual(ready4, ['Press Start to start the experiment.', 'Press Start to continue the experiment.'], 'the second stage continues the experiment');
await answerCheck(page4, {option: 'Figures made of small squares'});
await page4.waitForFunction(() => lineSimilarityState().mode === 'complete' && lineSimilarityState().submitted, null, {timeout: 60000})
  .catch(async e => { throw new Error('study 2 completion wait failed: state=' + JSON.stringify(await page4.evaluate(() => lineSimilarityState())) + ' status="' + await page4.textContent('#submit-status') + '" sbPosts=' + JSON.stringify(sbPosts.slice(sbBefore).map(p => [p.table, p.rows.length])) + ' ' + e.message); });
assert.ok(!(await page4.evaluate(() => document.getElementById('complete').innerText)).includes('redirected to Prolific'), 'the test configs carry no completion URL, so no redirect is promised'); assert.ok(await page4.isHidden('#redirect-note'));
const rotSaved = await page4.evaluate(() => JSON.parse(localStorage.getItem('line-similarity:rotation:session:v1')));
assert.equal(rotSaved.experiment_id, 'exp2-similarity-with-rotation'); assert.equal(rotSaved.experiment_name, 'Similarity with rotation'); assert.equal(rotSaved.trials.length, 108); assert.deepEqual([rotSaved.design.first_block, rotSaved.design.first_block_source], ['four figurative parts', 'server']);
assert.equal(rotSaved.submissions.at(-1).status, 'supabase'); assert.equal(rotSaved.submissions.at(-1).ok, true);
const rotPosts = sbPosts.slice(sbBefore);
assert.deepEqual(rotPosts.map(p => p.table), ['similarity_with_rotation_prolific_sessions', 'similarity_with_rotation_prolific_trials'], 'study 2 writes to its own tables');
assert.equal(rotPosts[0].rows[0].ai_check_answer, 'Figures made of small squares');
assert.equal(rotPosts[0].rows[0].submitted_status, 'complete'); assert.equal(rotPosts[0].rows[0].trials_completed, 108); assert.equal(rotPosts[0].rows[0].first_block, 'four figurative parts'); assert.equal(rotPosts[0].rows[0].experiment_name, 'Similarity with rotation'); assert.equal(rotPosts[0].rows[0].participant_id, '12345678');
const rows4 = rotPosts[1].rows;
assert.deepEqual([rotPosts[0].rows[0].sound_check, rotPosts[0].rows[0].sound_check_attempts, rotPosts[0].rows[0].record.sound_check.attempts.map(a => [a.played.length, a.plays, a.typed === a.played])], ['passed', 2, [[4, 2, false], [4, 1, true]]]);
assert.equal(rows4.length, 108);
assert.deepEqual([rows4[0].response_status, rows4[0].chosen_side, rows4[0].chosen_condition, rows4[0].reaction_time_ms, rows4[0].response_at, rows4[0].time_limit_ms], ['no response', null, null, null, null, 3000], 'the missed trial is in the table, marked');
assert.equal(rows4[1].attempts, 2); assert.deepEqual(rows4[1].interruptions.map(i => i.type), ['hidden']);
assert.ok(rows4.slice(1).every(r => r.response_status === 'answered' && ['sub', 'whole', 'shape'].includes(r.chosen_condition) && r.family_name && r.reaction_time_ms > 0 && r.participant_id === '12345678' && r.experiment_id === 'exp2-similarity-with-rotation'));
const main4 = rows4.filter(r => r.phase === 'main');
assert.deepEqual([main4.length, main4.filter(r => r.block_number === 1).length, new Set(main4.map(r => r.trial_id + r.left_condition)).size], [96, 48, 48], '96 trials, 48 a block, every question both ways round');
configVariant2 = null;
assert.equal(rotSaved.participant_id, '12345678', 'typed code is trimmed'); assert.equal(rotSaved.participant_id_source, 'typed');
assert.ok(rotSaved.design.randomizeTrialOrder && rotSaved.design.sideAssignment === 'both' && rotSaved.design.controlPosition === 'random');

}

if (PART === 'study3') {
// Study 3 (Lines with edges 2) is study 1's flow with the handoff's 39
// screens and its own tables: Prolific link, consent page, calibration,
// arrow keys, final question, completion.
configVariant3 = 'supabase';
const {assets: assets3, trials: trials3} = await import(path.join(APP, '3/stimuli.js'));
const sb3 = sbPosts.length;
const pageS3 = await pilot.newPage();
pageS3.on('pageerror', e => errors.push(String(e)));
await pageS3.goto(base + '3/?PROLIFIC_PID=5f3b2c9d8e7a6b5c4d3e2f1b&reset=1');
assert.ok(await pageS3.isHidden('#code-row'), 'study 3 asks for no code');
assert.ok((await pageS3.textContent('#information')).includes('desktop or laptop computer'));
await pageS3.click('#begin');
assert.equal((await pageS3.evaluate(() => lineSimilarityState())).mode, 'consent-page', 'study 3 has a consent page');
assert.ok((await pageS3.textContent('#consent-page')).includes('39 screens'));
await pageS3.check('#consent-agree'); await pageS3.click('#consent-continue');
assert.equal((await pageS3.evaluate(() => lineSimilarityState())).mode, 'calibration', 'no age and gender page');
await pageS3.evaluate(w => { const r = document.getElementById('card-size'); r.value = w; r.dispatchEvent(new Event('input')); }, 85.6 * target);
await pageS3.click('#confirm-card');
await pageS3.waitForSelector('#start:not([disabled])'); await pageS3.click('#start');
await pageS3.waitForFunction(() => lineSimilarityState().ready);
const sS3 = await pageS3.evaluate(() => lineSimilarityState());
assert.equal(sS3.total, 39); assert.ok(sS3.presentation.family_id >= 9 && sS3.presentation.family_id <= 17, 'a handoff family: ' + sS3.presentation.family_id);
const objsS3 = await pageS3.$$eval('#stage .object', els => els.map(e => ({w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height, src: e.querySelector('img').currentSrc})));
assert.equal(objsS3.length, 3);
for (const [i, label] of [['reference', 'A'], ['left', 'B'], ['right', 'C']]) {
  const id = sS3.presentation[i + '_asset_id'] ?? `${sS3.presentation.family_id}-${sS3.presentation[i + '_condition'] ?? 'A'}`;
  const o = objsS3[['A', 'B', 'C'].indexOf(label)];
  assert.ok(Math.abs(o.w - assets3[id].widthMm * ppmm) < .5 && Math.abs(o.h - assets3[id].heightMm * ppmm) < .5, `${id} drawn at its size: ${o.w} x ${o.h} px`);
  assert.ok(o.src.endsWith(`/3/assets/${id}.svg`), o.src);
}
if (shots) await pageS3.screenshot({path: path.join(shots, 'study3-trial-1.png')});
for (let i = 0; i < 39; i++) { await pageS3.waitForFunction(n => lineSimilarityState().ready && lineSimilarityState().completed === n, i); await pageS3.keyboard.press(i % 3 ? 'ArrowLeft' : 'ArrowRight'); }
await answerCheck(pageS3);
await pageS3.waitForFunction(() => lineSimilarityState().mode === 'complete' && lineSimilarityState().submitted, null, {timeout: 60000})
  .catch(async e => { throw new Error('study 3 completion wait failed: state=' + JSON.stringify(await pageS3.evaluate(() => lineSimilarityState())) + ' status="' + await pageS3.textContent('#submit-status') + '" ' + e.message); });
assert.ok(await pageS3.isHidden('#redirect-note'), 'no redirect note without a completion URL (the deployed config has one)');
const posts3 = sbPosts.slice(sb3);
assert.deepEqual(posts3.map(p => p.table), ['lines_with_edges_study_2_prolific_sessions', 'lines_with_edges_study_2_prolific_trials'], 'study 3 writes to its own tables');
const sess3 = posts3[0].rows[0];
assert.equal(sess3.experiment_id, 'exp2-lines-with-edges'); assert.equal(sess3.experiment_name, 'Lines with edges 2'); assert.equal(sess3.participant_id, '5f3b2c9d8e7a6b5c4d3e2f1b');
assert.equal(sess3.submitted_status, 'complete'); assert.equal(sess3.trials_completed, 39); assert.equal(sess3.trials_total, 39); assert.equal(sess3.ai_check_answer, 'Lines and simple figures');
assert.equal(posts3[1].rows.length, 39);
assert.equal(new Set(posts3[1].rows.map(r => r.trial_id)).size, 39, 'every one of the 39 questions answered once');
assert.deepEqual([...new Set(posts3[1].rows.map(r => r.family_id))].sort((a, b) => a - b), [9, 10, 11, 12, 13, 14, 15, 16, 17]);
assert.ok(posts3[1].rows.every(r => r.experiment_id === 'exp2-lines-with-edges' && r.response_method === 'keyboard' && [r.left_condition, r.right_condition].includes(r.chosen_condition) && r.reaction_time_ms > 0));
for (const r of posts3[1].rows) { const t = trials3.find(t => t.id === r.trial_id); assert.ok(t && r.family_name === t.name && r.group_name === t.group && Math.abs(r.reference_width_mm - assets3[`${t.family}-A`].widthMm) < .01, r.trial_id); }
assert.ok(posts3[1].rows.some(r => r.side_assignment === 'reversed') && posts3[1].rows.some(r => r.side_assignment === 'canonical'), 'both side assignments occur');
configVariant3 = null;
await pageS3.close();

}

if (PART === 'study4') {
// Study 4 (Lines with edges 3): 32 screens, families 5-7 (study 1's files) and
// 18-22, its own tables; every screen checked for the placement rules (objects
// inside the stage, the street lamps standing on one ground line).
configVariant4 = 'supabase';
const {assets: assets4, trials: trials4} = await import(path.join(APP, '4/stimuli.js'));
const sb4 = sbPosts.length;
const pageS4 = await pilot.newPage();
pageS4.on('pageerror', e => errors.push(String(e)));
// Prolific's completion page is stubbed so the redirect can be seen without the network.
let redirectedAt4 = 0; await pageS4.route('https://app.prolific.com/**', r => { redirectedAt4 = Date.now(); r.fulfill({status: 200, contentType: 'text/html', body: '<title>Prolific stub</title>submission complete'}); });
await pageS4.goto(base + '4/?PROLIFIC_PID=5f3b2c9d8e7a6b5c4d3e2f1c&reset=1');
assert.ok(await pageS4.isHidden('#code-row'), 'study 4 asks for no code');
assert.ok((await pageS4.textContent('#information')).includes('desktop or laptop computer'));
await pageS4.click('#begin');
assert.equal((await pageS4.evaluate(() => lineSimilarityState())).mode, 'consent-page', 'study 4 has a consent page');
assert.ok((await pageS4.textContent('#consent-page')).includes('32 screens'));
await pageS4.check('#consent-agree'); await pageS4.click('#consent-continue');
assert.equal((await pageS4.evaluate(() => lineSimilarityState())).mode, 'calibration', 'no age and gender page');
await pageS4.evaluate(w => { const r = document.getElementById('card-size'); r.value = w; r.dispatchEvent(new Event('input')); }, 85.6 * target);
await pageS4.click('#confirm-card');
await pageS4.waitForSelector('#start:not([disabled])'); await pageS4.click('#start');
await pageS4.waitForFunction(() => lineSimilarityState().ready);
const sS4 = await pageS4.evaluate(() => lineSimilarityState());
assert.equal(sS4.total, 32); assert.ok([5, 6, 7, 18, 19, 20, 21, 22].includes(sS4.presentation.family_id), 'a study-4 family: ' + sS4.presentation.family_id);
const objsS4 = await pageS4.$$eval('#stage .object', els => els.map(e => ({w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height, src: e.querySelector('img').currentSrc})));
assert.equal(objsS4.length, 3);
for (const [i, label] of [['reference', 'A'], ['left', 'B'], ['right', 'C']]) {
  const id = sS4.presentation[i + '_asset_id'] ?? `${sS4.presentation.family_id}-${sS4.presentation[i + '_condition'] ?? 'A'}`;
  const o = objsS4[['A', 'B', 'C'].indexOf(label)];
  assert.ok(Math.abs(o.w - assets4[id].widthMm * ppmm) < .5 && Math.abs(o.h - assets4[id].heightMm * ppmm) < .5, `${id} drawn at its size: ${o.w} x ${o.h} px`);
  assert.ok(o.src.endsWith(`/4/assets/${id}.svg`), o.src);
}
if (shots) await pageS4.screenshot({path: path.join(shots, 'study4-trial-1.png')});
const seen4 = {moved: 0, lamps: 0};
for (let i = 0; i < 32; i++) {
  await pageS4.waitForFunction(n => lineSimilarityState().ready && lineSimilarityState().completed === n, i);
  const st = await pageS4.evaluate(() => lineSimilarityState());
  const geo = await pageS4.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return {stage: {l: r.left, t: r.top, r: r.right, b: r.bottom}, objs: [...document.querySelectorAll('#stage .object')].map(e => { const b = e.getBoundingClientRect(); return {l: b.left, t: b.top, r: b.right, b: b.bottom}; })}; });
  for (const o of geo.objs) assert.ok(o.l >= geo.stage.l - .5 && o.r <= geo.stage.r + .5 && o.t >= geo.stage.t - .5 && o.b <= geo.stage.b + .5, `${st.presentation.trial_id}: object inside the stage ${JSON.stringify(o)} vs ${JSON.stringify(geo.stage)}`);
  assert.ok(geo.objs[2].l - geo.objs[1].r >= 40 * ppmm - 1, `${st.presentation.trial_id}: at least 40 mm between B and C`);
  const bC = Math.abs((geo.objs[1].l + geo.objs[1].r) / 2 - (geo.stage.l + 55 * ppmm)) > 1;
  if (st.presentation.family_id === 19 && ['L', 'P'].some(c => [st.presentation.left_condition, st.presentation.right_condition].includes(c))) { assert.ok(bC, st.presentation.trial_id + ': the pair is re-centred'); seen4.moved++; }
  else assert.ok(!bC, st.presentation.trial_id + ': B at its fixed centre');
  if (st.presentation.family_id === 22) { assert.ok(Math.abs(geo.objs[1].b - geo.objs[2].b) < 1 && Math.abs(geo.objs[1].b - (geo.stage.t + 116 * ppmm)) < 1, st.presentation.trial_id + ': lamps stand on the ground line 116 mm'); seen4.lamps++; }
  await pageS4.keyboard.press(i % 3 ? 'ArrowLeft' : 'ArrowRight');
}
assert.deepEqual(seen4, {moved: 4, lamps: 3}, 'the four family-19 screens with a 126 mm option and the three street-lamp screens were checked');
await answerCheck(pageS4);
await pageS4.waitForFunction(() => lineSimilarityState().mode === 'complete' && lineSimilarityState().submitted, null, {timeout: 60000})
  .catch(async e => { throw new Error('study 4 completion wait failed: state=' + JSON.stringify(await pageS4.evaluate(() => lineSimilarityState())) + ' status="' + await pageS4.textContent('#submit-status') + '" ' + e.message); });
const savedAt4 = Date.now();
assert.ok((await pageS4.evaluate(() => document.getElementById('complete').innerText)).includes('redirected to Prolific'), 'study 4 promises the return to Prolific');
await pageS4.waitForURL(REDIRECT4, {timeout: 15000});
assert.equal(pageS4.url(), 'https://app.prolific.com/submissions/complete?cc=C130AK86', 'study 4 returns participants to its Prolific study');
assert.ok(redirectedAt4 - savedAt4 >= 4000 && redirectedAt4 - savedAt4 < 12000, 'the redirect follows the save after the 5 s delay (' + (redirectedAt4 - savedAt4) + ' ms)');
const posts4 = sbPosts.slice(sb4);
assert.deepEqual(posts4.map(p => p.table), ['lines_with_edges_study_3_prolific_sessions', 'lines_with_edges_study_3_prolific_trials'], 'study 4 writes to its own tables');
const sess4 = posts4[0].rows[0];
assert.equal(sess4.experiment_id, 'exp3-lines-with-edges'); assert.equal(sess4.experiment_name, 'Lines with edges 3'); assert.equal(sess4.participant_id, '5f3b2c9d8e7a6b5c4d3e2f1c');
assert.equal(sess4.submitted_status, 'complete'); assert.equal(sess4.trials_completed, 32); assert.equal(sess4.trials_total, 32); assert.equal(sess4.ai_check_answer, 'Lines and simple figures');
assert.equal(posts4[1].rows.length, 32);
assert.equal(new Set(posts4[1].rows.map(r => r.trial_id)).size, 32, 'every one of the 32 questions answered once');
assert.deepEqual([...new Set(posts4[1].rows.map(r => r.family_id))].sort((a, b) => a - b), [5, 6, 7, 18, 19, 20, 21, 22]);
assert.ok(posts4[1].rows.every(r => r.experiment_id === 'exp3-lines-with-edges' && r.response_method === 'keyboard' && [r.left_condition, r.right_condition].includes(r.chosen_condition) && r.reaction_time_ms > 0));
for (const r of posts4[1].rows) { const t = trials4.find(t => t.id === r.trial_id); assert.ok(t && r.family_name === t.name && r.group_name === t.group && Math.abs(r.reference_width_mm - assets4[`${t.family}-A`].widthMm) < .01, r.trial_id); }
assert.ok(posts4[1].rows.some(r => r.side_assignment === 'reversed') && posts4[1].rows.some(r => r.side_assignment === 'canonical'), 'both side assignments occur');
configVariant4 = null;
await pageS4.close();

}

if (PART === 'training') {
// Study 2, a training without a single answer: the participant is told and does it again; without an answer the second time the study ends there.
configVariant2 = 'fast';
{
  const start = async id => {
    const p = await pilot.newPage(); await listen(p); p.on('pageerror', e => errors.push(String(e)));
    await p.goto(base + '2/?reset=1&PROLIFIC_PID=' + id);
    await p.check('#consent-agree'); await p.click('#consent-continue'); await p.click('#begin');
    await p.evaluate(w => { const r = document.getElementById('card-size'); r.value = w; r.dispatchEvent(new Event('input')); }, 85.6 * target);
    await p.click('#confirm-card'); await p.waitForSelector('#start:not([disabled])'); await p.click('#start');
    await passSoundCheck(p); await p.waitForSelector('#reminder:not([hidden])'); return p;
  };
  const at = (p, mode, n) => p.waitForFunction(([m, k]) => lineSimilarityState().mode === m && lineSimilarityState().completed === k, [mode, n], {timeout: 40000});
  const [a, b] = await Promise.all([start('silent'), start('second')]);
  assert.ok(await a.isVisible('#reminder .first-stage-only'));
  const before = sbPosts.length;
  await Promise.all([(async () => {
    await a.click('#reminder .page-read'); await at(a, 'retrain', 6);
    assert.ok((await a.innerText('#retrain')).includes('We did not receive any response during the training.'));
    await a.click('#retrain .page-read'); await at(a, 'stopped', 12);
    assert.ok((await a.innerText('#stopped')).includes('you cannot continue with the experiment'));
    assert.equal(await a.$$eval('#stopped button', bs => bs.length), 0, 'no way on');
    await a.waitForFunction(() => lineSimilarityState().submitted);
    await a.waitForTimeout(700); assert.equal((await a.evaluate(() => lineSimilarityState())).mode, 'stopped');
    await a.close();
  })(), (async () => {
    await b.click('#reminder .page-read'); await at(b, 'retrain', 6);
    await b.click('#retrain .page-read');
    await b.waitForFunction(() => lineSimilarityState().ready && lineSimilarityState().completed >= 6, null, {polling: 5}); await b.keyboard.press('ArrowLeft');
    await at(b, 'ready', 12); // one answer is enough to go on
    assert.equal((await b.evaluate(() => lineSimilarityState())).total, 114);
    await b.click('#ready .page-read'); await at(b, 'halfway', 60);
    await b.click('#halfway .page-read'); assert.ok(await b.isHidden('#reminder .first-stage-only'), 'the second reminder does not announce two stages again');
    await b.click('#reminder .page-read'); await at(b, 'retrain', 66);
    const s = await b.evaluate(() => JSON.parse(localStorage.getItem('line-similarity:rotation:session:v1')));
    assert.deepEqual(s.trials.map(t => t.presentation_index), [...Array(66).keys()]);
    assert.deepEqual(s.trials.slice(0, 12).map(t => [t.phase, t.repetition_index]), [...Array(6).fill(['training', 0]), ...Array(6).fill(['training', 1])]);
    assert.deepEqual(s.trials.slice(6, 12).map(t => t.trial_id), s.trials.slice(0, 6).map(t => t.trial_id));
    assert.ok(s.trials.slice(12, 60).every(t => t.phase === 'main' && t.block === 1));
  })()]);
  const sent = sbPosts.slice(before).filter(p => p.rows[0].participant_id === 'silent');
  assert.deepEqual(sent.map(p => [p.table, p.rows.length]), [['similarity_with_rotation_prolific_sessions', 1], ['similarity_with_rotation_prolific_trials', 12]], 'the stopped session is recorded once');
  assert.deepEqual([sent[0].rows[0].submitted_status, sent[0].rows[0].completion_status, sent[0].rows[0].record.stopped], ['abandoned', 'in_progress', 'no response in the training, twice']);
  await b.close();
}
configVariant2 = null;

// Study 2: every screen shares one style (font, text and heading size, column).
{
  const u = await pilot.newPage(); await u.setViewportSize({width: 1300, height: 820});
  await u.goto(base + '2/'); await u.waitForFunction(() => globalThis.lineSimilarityState?.().mode);
  const styles = await u.evaluate(() => {
    const ids = ['consent-page', 'information', 'calibration', 'instructions', 'sound', 'halfway', 'reminder', 'ready', 'retrain', 'stopped', 'check', 'complete'], out = {};
    const px = (el, k) => parseFloat(getComputedStyle(el)[k]);
    for (const id of ids) {
      for (const s of document.querySelectorAll('#app > section')) s.hidden = s.id !== id;
      const shown = [...document.querySelectorAll(`#${id} p, #${id} label.consent, #${id} .choices`)].filter(e => e.getClientRects().length && (e.matches('.choices') || e.textContent.trim()) && !e.closest('.check-note, .check-field, details, .hint, .notice'));
      const h = document.querySelector(`#${id} h1`);
      out[id] = {text: [...new Set(shown.map(e => px(e, 'fontSize')))], heading: px(h, 'fontSize'), left: h.getBoundingClientRect().left, width: document.getElementById(id).getBoundingClientRect().width, family: [...new Set([...shown, h].map(e => getComputedStyle(e).fontFamily))].length,
        small: [...new Set([...document.querySelectorAll(`#${id} .hint, #${id} summary, #${id} #card span`)].filter(e => e.getClientRects().length && e.textContent.trim()).map(e => px(e, 'fontSize')))]};
    }
    const note = document.querySelector('.check-note'); document.getElementById('check').hidden = false; document.getElementById('complete').hidden = true;
    out.note = [px(note, 'fontSize'), getComputedStyle(note).opacity, px(note, 'marginTop')];
    document.getElementById('experiment').hidden = false;
    out.trial = ['.trial-footer span'].map(q => px(document.querySelector(q), 'fontSize'));
    out.bars = ['#question', '.trial-footer'].map(q => document.querySelector(q).getBoundingClientRect().height);
    return out;
  });
  const {note, trial, bars, ...screens} = styles, first = screens['consent-page'];
  for (const [id, s] of Object.entries(screens)) {
    assert.deepEqual([s.text, s.heading, s.left, s.width, s.family], [[19], id === 'reminder' ? 19 : 32, first.left, first.width, 1], 'study 2, ' + id + ': same text, heading and column as the consent page: ' + JSON.stringify(s));
    assert.ok(s.small.every(v => v === 15), 'study 2, ' + id + ': one size for small print: ' + s.small);
  }
  assert.deepEqual(note, [4, '0.01', 0], 'the note for automated agents stays invisible to people');
  assert.deepEqual(trial, [15], 'trial screens use the same small print');
  assert.deepEqual(bars, [28, 28], 'the space around the images is unchanged');
  await u.close();
}

}

if (PART === 'built') {
// The deployed form of a study: built into its own folder and served at the root.
const {execFileSync} = await import('node:child_process');
const os = await import('node:os');
const built = fs.mkdtempSync(path.join(os.tmpdir(), 'study2-'));
execFileSync('node', [path.join(APP, '../tools/build_site.mjs'), '2', built]);
const server2 = http.createServer((req, res) => {
  let file = path.join(built, req.url.split('?')[0]);
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, {'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store'});
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server2.listen(0, r));
const page5 = await pilot.newPage(); await listen(page5);
// Notes when each sound will be heard, when the objects disappear, and whether a sound was called off.
await page5.addInitScript(() => {
  globalThis.sounds = []; globalThis.blanks = []; globalThis.awake = 0;
  const start = OscillatorNode.prototype.start, stop = OscillatorNode.prototype.stop, constant = ConstantSourceNode.prototype.start;
  OscillatorNode.prototype.start = function (when) { sounds.push({asked: performance.now(), heard: performance.now() + (when - this.context.currentTime + (this.context.outputLatency || this.context.baseLatency || 0)) * 1000}); return start.call(this, when); };
  OscillatorNode.prototype.stop = function (when) { if (when === undefined) sounds.cancelled = (sounds.cancelled ?? 0) + 1; return stop.call(this, when); };
  ConstantSourceNode.prototype.start = function (...a) { awake++; return constant.apply(this, a); };
  addEventListener('DOMContentLoaded', () => new MutationObserver(() => { const b = document.getElementById('stage').classList.contains('blank'); if (b && !globalThis.wasBlank) blanks.push(performance.now()); globalThis.wasBlank = b; }).observe(document.getElementById('stage'), {attributes: true}));
});
page5.on('pageerror', e => errors.push(String(e)));
await page5.route(/supabase\.co/, r => r.abort()); // the deployed config names the real database; nothing from a test may reach it
await page5.goto(`http://127.0.0.1:${server2.address().port}/?pid=BUILT1`);
assert.equal(await page5.textContent('#study-title'), 'Similarity judgment');
await page5.check('#consent-agree'); await page5.click('#consent-continue');
await page5.click('#begin');
await page5.evaluate(w => { const r = document.getElementById('card-size'); r.value = w; r.dispatchEvent(new Event('input')); }, 85.6 * target);
await page5.click('#confirm-card');
await page5.waitForSelector('#start:not([disabled])'); await page5.click('#start');
await passSoundCheck(page5);
await page5.waitForSelector('#reminder:not([hidden])'); await page5.click('#reminder .page-read'); // the server gave no first block: a coin flip, and the study goes on
await page5.waitForFunction(() => lineSimilarityState().ready);
const s5 = await page5.evaluate(() => lineSimilarityState());
assert.equal(s5.total, 108); assert.equal(s5.participant_id, 'BUILT1');
const srcs5 = await page5.$$eval('#stage img', els => els.map(e => new URL(e.currentSrc).pathname));
assert.ok(srcs5.length === 3 && srcs5.every(p => /^\/assets\/S\d{3}\.svg$/.test(p)), 'a built study serves its assets at the root: ' + srcs5.join());
// The deployed time limit, measured: 3 s of display, then the next trial.
const onset5 = await page5.evaluate(() => new Promise(done => { const t0 = performance.now(); const tick = () => lineSimilarityState().completed === 1 ? done(performance.now() - t0) : setTimeout(tick, 5); tick(); }));
assert.ok(onset5 > 2000 && onset5 < 3200, 'a trial without an answer ends by itself: ' + onset5);
await page5.waitForFunction(() => lineSimilarityState().ready && lineSimilarityState().completed === 1);
const onset5b = await page5.evaluate(() => new Promise(done => { const t0 = performance.now(); const tick = () => lineSimilarityState().completed === 2 ? done(performance.now() - t0) : setTimeout(tick, 5); tick(); }));
assert.ok(onset5b > 2850 && onset5b < 3200, 'after 3 s: ' + onset5b);
// The sound is heard as the objects disappear: it is prepared beforehand, and the audio output is kept awake for it.
{ const {sounds, end, awake} = await page5.evaluate(() => ({sounds: globalThis.sounds, end: blanks.at(-1), awake}));
  const heard = Math.min(...sounds.filter(s => s.asked > end - 1500).map(s => s.heard));
  assert.ok(sounds.at(-1).asked < end - 100, 'prepared before the time is up'); assert.equal(awake, 1);
  assert.ok(Math.abs(heard - end) < 40, 'sound and disappearance together: ' + (heard - end)); }
// An answer in the last moments calls the prepared sound off.
await page5.waitForFunction(() => lineSimilarityState().ready && lineSimilarityState().completed === 2);
{ const before = await page5.evaluate(() => sounds.length); await page5.waitForFunction(n => sounds.length > n, before, {polling: 5, timeout: 5000});
  await page5.keyboard.press('ArrowLeft'); await page5.waitForFunction(() => lineSimilarityState().completed === 3);
  assert.ok(await page5.evaluate(() => sounds.cancelled) > 0, 'no sound after an answer'); }
server2.close(); fs.rmSync(built, {recursive: true, force: true});
const built1 = fs.mkdtempSync(path.join(os.tmpdir(), 'study1-'));
execFileSync('node', [path.join(APP, '../tools/build_site.mjs'), '1', built1]);
const server1 = http.createServer((req, res) => {
  let file = path.join(built1, req.url.split('?')[0]);
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, {'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store'});
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server1.listen(0, r));
const page6 = await pilot.newPage();
page6.on('pageerror', e => errors.push(String(e)));
await page6.goto(`http://127.0.0.1:${server1.address().port}/?pid=BUILT2`);
await intro(page6);
await page6.evaluate(w => { const r = document.getElementById('card-size'); r.value = w; r.dispatchEvent(new Event('input')); }, 85.6 * target);
await page6.click('#confirm-card');
await page6.waitForSelector('#start:not([disabled])'); await page6.click('#start');
await page6.waitForFunction(() => lineSimilarityState().ready);
const s6 = await page6.evaluate(() => lineSimilarityState());
assert.equal(s6.total, 33); assert.equal(s6.participant_id, 'BUILT2');
const srcs6 = await page6.$$eval('#stage img', els => els.map(e => new URL(e.currentSrc).pathname));
assert.ok(srcs6.length === 3 && srcs6.every(p => /^\/assets\/\d-[A-Z]\.svg$/.test(p)), 'built study 1 serves its assets at the root: ' + srcs6.join());
server1.close(); fs.rmSync(built1, {recursive: true, force: true});
}

assert.deepEqual(errors.filter(e => !/Failed to load resource/.test(e)), [], 'no page errors beyond the deliberately aborted image loads');
await browser.close(); server.close();
console.log('Passed real-browser flow, part ' + PART);
