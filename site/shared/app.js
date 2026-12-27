// Shared experiment runner. An experiment folder calls run() with its own
// config, assets and trials (see site/1/main.js).
import {CARD, STAGE, LABEL, pixelsPerMm, dimensions, fits, requiredPixels, changedScreen, zoomSuspected, placeObjects} from './geometry.js';
import {buildDesign, allAssetIds, shuffle} from './design.js';
import {loadSession, saveSession, clearSession, storageAvailable, randomId, trialsToCsv, submitSession, beaconSession, download} from './storage.js';
import {assignFirstBlock} from './first-block.js';
import {unlockSound, gling} from './sound.js';
import {soundCheck} from './sound-check.js';

export function run({config, assets, trials}) {
const $ = id => document.getElementById(id);
const KEY = config.storage.localKey;
// The sound check and the pages between the parts of a study with blocks (see pagesBefore); 'stopped' ends a session whose training got no response twice.
const BETWEEN = ['sound', 'halfway', 'reminder', 'ready', 'retrain'];
const SECTIONS = ['information', 'consent-page', 'demographics', 'calibration', 'instructions', ...BETWEEN, 'stopped', 'experiment', 'check', 'complete'].filter(id => $(id));
// Object centres on the stage, in mm: the shared layout unless the study's config.layout.positions overrides them.
const positions = () => ({...STAGE.positions, ...(config.layout?.positions ?? {})});
// The letters A, B and C above the objects; config.layout.labels: false leaves them out.
const LETTERS = config.layout?.labels !== false;
// ---------- attention / automation signals (recorded only; nothing is blocked) ----------
// Counted from page load: trusted pointer moves and presses, synthetic
// (untrusted) input events, and whether the browser announces automation.
const behaviour = {auto_webdriver: navigator.webdriver === true, untrusted_events: 0, pointer_moves: 0, pointer_clicks: 0};
let lastTrustedPress = -Infinity;
for (const type of ['pointerdown', 'keydown', 'input', 'click', 'pointermove']) {
  window.addEventListener(type, e => {
    if (e.isTrusted) {
      if (type === 'pointermove') behaviour.pointer_moves++;
      else if (type === 'pointerdown') { behaviour.pointer_clicks++; lastTrustedPress = performance.now(); }
      else if (type === 'keydown') lastTrustedPress = performance.now();
    } else if (type === 'click') { if (performance.now() - lastTrustedPress > 1000) behaviour.untrusted_events++; }
    else if (type !== 'pointermove') behaviour.untrusted_events++;
  }, true);
}
const stageSize = () => ({width: config.layout?.stage?.width ?? STAGE.width, height: config.layout?.stage?.height ?? STAGE.height});
const now = () => new Date().toISOString();
const perf = () => (globalThis.performance?.now ? performance.now() : Date.now());
const DECODE_TIMEOUT_MS = 8000;  // a decode that never settles after the image has loaded is treated as a failure
const IMAGE_RETRY_MS = 1500;     // pause before re-presenting after a failed load

let mode = 'information';
let session = null;      // persisted record (see docs/EXPERIMENT_DATA.md)
let scale = 0;           // CSS pixels per millimetre from the card match
let fingerprint = null;  // reported screen/window properties at calibration
let current = null;      // the presentation on screen: {index, attempts, interruptions, onsetPerf, onsetIso, ready, token}
let resumeAfterCalibration = false;
let decodedAssets = null; // Promise resolving when every SVG is decoded
let itiTimer = 0;
let limitTimer = 0;      // runs out design.responseWindowMs after the onset of a trial
let soundTimer = 0;      // prepares the sound shortly before that
let callOffSound = () => {};
const SOUND_AHEAD_MS = 600, FRAME_MS = 16; // the sound is prepared ahead and heard when the emptied stage reaches the screen
function clearLimit() { clearTimeout(limitTimer); clearTimeout(soundTimer); callOffSound(); callOffSound = () => {}; }
let pagesRead = {index: -1, count: 0}; // how many of the pages before trial `index` the participant has read
let submitting = false;
let starting = false;
let calibrationGeneration = 0; // bumped by every calibrate(); lets start() notice a recalibration during preload

// ---------- environment & session records ----------
const snapshot = () => ({
  dpr: devicePixelRatio, screenWidth: screen.width, screenHeight: screen.height, visualScale: window.visualViewport?.scale ?? 1,
  innerWidth, outerWidth, fullscreen: !!document.fullscreenElement,
});
function environment() {
  const mq = q => (globalThis.matchMedia ? matchMedia(q).matches : null);
  return {
    timestamp: now(), device_pixel_ratio: devicePixelRatio,
    screen_width: screen.width, screen_height: screen.height, screen_avail_width: screen.availWidth, screen_avail_height: screen.availHeight,
    inner_width: innerWidth, inner_height: innerHeight, outer_width: outerWidth, outer_height: outerHeight,
    visual_viewport_scale: window.visualViewport?.scale ?? 1, fullscreen: !!document.fullscreenElement,
    user_agent: navigator.userAgent, language: navigator.language, color_depth: screen.colorDepth,
    max_touch_points: navigator.maxTouchPoints ?? null, pointer_coarse: mq('(pointer: coarse)'), hover_none: mq('(hover: none)'),
  };
}
function persist() { if (session) session.storage_available = saveSession(KEY, session); }
function logEvent(type, data = {}) {
  if (!session) return;
  session.events.push({type, at: now(), t: Math.round(perf()), presentation_index: current?.index ?? null, ...data});
  persist();
}
function urlIdentity() {
  const url = new URL(location.href);
  const participant_id = config.participant.idParams.map(k => url.searchParams.get(k)).find(Boolean) ?? null;
  const url_parameters = {};
  for (const k of config.participant.passthroughParams) if (url.searchParams.has(k)) url_parameters[k] = url.searchParams.get(k);
  return {participant_id, url_parameters};
}
function newSession() {
  const seed = (globalThis.crypto?.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0] : Math.floor(Math.random() * 2 ** 32)) >>> 0;
  const built = buildDesign(config.design, seed, trials);
  return {
    schema_version: 1, experiment_id: config.experiment.id, experiment_name: config.experiment.name, session_id: randomId(), ...urlIdentity(),
    protocol_version: config.protocolVersion, stimulus_set_version: config.stimulusSetVersion, layout_version: config.layoutVersion,
    consent_version: config.study.consentVersion,
    design: {...config.design, seed, interleaved: built.interleaved}, sequence: built.sequence,
    stage_mm: {...STAGE, ...stageSize(), positions: positions()}, label_mm: LABEL, card_mm: CARD,
    started_at: now(), consented_at: null, ended_at: null, completion_status: 'in_progress',
    storage_available: storageAvailable(),
    calibration: null, calibration_history: [], environment_at_start: environment(),
    trials: [], events: [], submissions: [], behaviour, check: null, ...(config.soundCheck ? {sound_check: {passed: false, attempts: []}} : {}),
  };
}
// A stored session may be continued only if it was produced by this exact
// configuration and belongs to the participant named in the URL.
function resumable(existing) {
  if (!existing || existing.schema_version !== 1) return false;
  if (existing.experiment_id !== config.experiment.id || existing.protocol_version !== config.protocolVersion || existing.stimulus_set_version !== config.stimulusSetVersion || existing.layout_version !== config.layoutVersion) return false;
  const stored = {...existing.design}; for (const k of ['seed', 'interleaved', 'first_block', 'first_block_source']) delete stored[k];
  if (JSON.stringify(stored) !== JSON.stringify(config.design)) return false;
  const {participant_id} = urlIdentity();
  if (participant_id && existing.participant_id !== participant_id) return false;
  return true;
}
const design = () => session?.design ?? config.design;

// ---------- screens ----------
function show(next) {
  mode = next;
  for (const id of SECTIONS) $(id).hidden = id !== next;
  checkFit();
}
// The notice element of the screen the participant is looking at.
function notice(text) {
  const target = {calibration: 'calibration-notice', instructions: 'instructions-notice', experiment: 'fit-message'}[mode];
  if (target) $(target).textContent = text;
}
function updateCard(value) {
  const max = Math.min(850, innerWidth - 40);
  const w = Math.max(100, Math.min(max, Number(value) || 324));
  $('card-size').max = max; $('card-size').min = Math.min(180, max); $('card-size').value = w;
  $('card').style.width = w + 'px';
  $('card').style.height = w * CARD.height / CARD.width + 'px';
  $('card').style.borderRadius = w * 3.18 / CARD.width + 'px';
}
function calibrate(message = '', reason = 'recalibration') {
  if (BETWEEN.includes(mode)) resumeAfterCalibration = true;
  if (mode === 'experiment') { resumeAfterCalibration = true; interrupt(reason); }
  calibrationGeneration++;
  clearTimeout(itiTimer);
  fingerprint = null;
  $('calibration-notice').textContent = message;
  show('calibration');
  updateCard($('card-size').value);
}
// A card match can be shared between studies served from one site (the
// colleagues' preview: config.calibration.shared). It is reused only on the
// same screen at the same zoom; a recalibration replaces it.
const SHARED_CALIBRATION_KEY = 'line-similarity:shared-calibration:v1';
function sharedCalibration() {
  if (!config.calibration?.shared) return null;
  try {
    const saved = JSON.parse(localStorage.getItem(SHARED_CALIBRATION_KEY) ?? 'null');
    if (!saved?.card_width_px || !saved.fingerprint) return null;
    const current = snapshot();
    if (changedScreen(saved.fingerprint, current) || zoomSuspected(saved.fingerprint, current) || saved.card_width_px > innerWidth - 40) return null;
    return saved;
  } catch { return null; }
}
function confirmCard() {
  const width = $('card').getBoundingClientRect().width;
  scale = pixelsPerMm(width);
  fingerprint = snapshot();
  const record = {card_width_px: width, pixels_per_mm: scale, at: now(), environment: environment()};
  session.calibration = record; session.calibration_history.push(record); persist();
  if (config.calibration?.shared) { try { localStorage.setItem(SHARED_CALIBRATION_KEY, JSON.stringify({card_width_px: width, fingerprint, at: record.at})); } catch {} }
  if (resumeAfterCalibration || session.trials.length) start();
  else { show('instructions'); preload(); }
}
function describeFit() {
  const need = requiredPixels(scale, stageSize());
  return 'Available space: ' + Math.floor(innerWidth) + ' × ' + Math.floor(innerHeight) + ' pixels. At your calibration the study needs ' + need.width + ' × ' + need.height + '.';
}
function checkFit() {
  const blockedBefore = !$('fit-overlay').hidden;
  const blocked = mode === 'experiment' && !fits(scale, innerWidth, innerHeight, stageSize());
  $('fit-overlay').hidden = !blocked;
  $('experiment').inert = blocked;
  if (blocked) {
    $('fit-message').textContent = describeFit() + ' ' + (document.fullscreenElement ? 'You are already in full screen. If the card match is correct, a larger display is needed.' : 'Try full screen, or make the browser window larger.');
    if (!blockedBefore) interrupt('insufficient-space');
  } else if (blockedBefore && mode === 'experiment' && current) {
    represent();
  }
  if (mode === 'instructions') $('instructions-notice').textContent = scale && !fits(scale, innerWidth, innerHeight, stageSize()) ? describeFit() + ' Use full screen or a larger window before starting; the objects are never shrunk to fit.' : '';
  document.querySelectorAll('.fullscreen').forEach(b => { b.disabled = !!document.fullscreenElement; b.textContent = document.fullscreenElement ? 'Already full screen' : 'Full screen'; });
}
async function fullscreen() {
  try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen(); }
  catch {
    const mac = /Mac|iPad|iPhone/.test(navigator.platform || '') || /Macintosh/.test(navigator.userAgent);
    const text = 'Full screen is unavailable here. Use your browser’s full-screen command' + (mac ? '' : ' (often F11)') + ' or open this page in its own tab.';
    notice(mode === 'experiment' ? describeFit() + ' ' + text : text);
  }
}
// Calibration is invalidated by a zoom or screen change. Chrome, Edge and
// Firefox change devicePixelRatio on page zoom; Safari does not, so a change
// of the viewport width at an unchanged window width is also treated as zoom.
function environmentChanged() {
  if (fingerprint) {
    const after = snapshot();
    if (changedScreen(fingerprint, after) || zoomSuspected(fingerprint, after)) {
      if (['instructions', ...BETWEEN, 'experiment'].includes(mode)) calibrate('The screen or zoom changed. Please match the card again.', 'screen-change');
      else fingerprint = null;
      return;
    }
    fingerprint = {...fingerprint, innerWidth: after.innerWidth, outerWidth: after.outerWidth, fullscreen: after.fullscreen};
  }
  if (mode === 'calibration') updateCard($('card-size').value);
  checkFit();
}

// ---------- images ----------
// Resolves true when the image has loaded and decoded, false on a load error
// or when decoding does not settle. The network fetch itself is not timed:
// slow connections just take longer.
function loadImage(img) {
  return new Promise(resolve => {
    let settled = false, timer = 0;
    const done = ok => { if (!settled) { settled = true; clearTimeout(timer); resolve(ok); } };
    const decode = () => {
      timer = setTimeout(() => done(false), DECODE_TIMEOUT_MS);
      (img.decode ? img.decode() : Promise.resolve()).then(() => done(true), () => done(false));
    };
    img.addEventListener('error', () => done(false), {once: true});
    if (img.complete && img.naturalWidth !== 0) decode();
    else img.addEventListener('load', decode, {once: true});
  });
}
// Loads and decodes every stimulus once. Resolves true on success; on failure
// the message is shown on the visible screen and the participant can retry.
function preload() {
  if (decodedAssets) return decodedAssets;
  // The status goes to the notice of the page that started the load, and only
  // that element is cleared afterwards, so a message shown meanwhile on
  // another page (e.g. "zoom changed" on calibration) survives.
  const target = {calibration: 'calibration-notice', instructions: 'instructions-notice'}[mode] ?? 'instructions-notice';
  $(target).textContent = 'Loading objects…';
  $('start').disabled = true;
  decodedAssets = Promise.all(allAssetIds(assets).map(id => { const img = new Image(); img.src = assets[id].src; return loadImage(img).then(ok => ok ? null : id); })).then(results => {
    const failed = results.filter(Boolean);
    $('start').disabled = false;
    if (failed.length) { $(target).textContent = 'Some objects could not be loaded. Check your connection, then press ' + (target === 'instructions-notice' ? $('start').textContent : 'The edges match') + ' to try again.'; logEvent('preload-failed', {failed}); decodedAssets = null; return false; }
    if ($(target).textContent === 'Loading objects…') $(target).textContent = '';
    return true;
  });
  return decodedAssets;
}

// ---------- trials ----------
function object(assetId, label, at) {
  const asset = assets[assetId];
  const size = dimensions(asset, scale);
  const el = document.createElement(label === 'A' ? 'div' : 'button');
  el.className = 'object' + (label === 'A' ? ' reference' : '');
  el.style.width = size.width + 'px'; el.style.height = size.height + 'px';
  const [x, y] = at;
  el.style.left = x * scale + 'px'; el.style.top = y * scale + 'px';
  el.dataset.asset = assetId; el.dataset.widthMm = asset.widthMm; el.dataset.heightMm = asset.heightMm;
  const img = document.createElement('img');
  img.src = asset.src; img.alt = ''; img.draggable = false;
  if (LETTERS) {
    const text = document.createElement('span');
    text.className = 'label'; text.textContent = label;
    text.style.top = -LABEL.offsetAboveMm * scale + 'px'; text.style.fontSize = LABEL.fontSizeMm * scale + 'px';
    el.append(text);
  }
  el.append(img);
  if (label === 'A') el.setAttribute('aria-label', LETTERS ? 'Reference A' : 'Reference object');
  else {
    el.type = 'button'; el.tabIndex = -1; // keyboard responses go through the arrow keys only
    el.setAttribute('aria-label', LETTERS ? 'Choose ' + label : (label === 'B' ? 'Left' : 'Right') + ' object');
    el.addEventListener('click', e => {
      const method = e.detail === 0 ? 'keyboard' : 'pointer';
      if (!(config.design.responseMethods ?? ['keyboard', 'pointer']).includes(method)) return; // e.g. arrow keys only
      choose(label === 'B' ? 'left' : 'right', method);
    });
  }
  return el;
}
function interrupt(type) {
  clearLimit();
  if (!current) return;
  current.interruptions.push({type, at: now(), after_onset_ms: current.ready ? Math.round(perf() - current.onsetPerf) : null});
  current.ready = false;
  $('stage').classList.add('blank');
  logEvent('interruption', {interruption: type});
}
// The pages shown before trial `index` in a study with blocks: the reminder of
// the task before each training, preceded in the later blocks by the page that
// says a stage is passed, and a page between the training and its block.
function pagesBefore(index) {
  if (!design().blocks) return [];
  const p = session.sequence[index], before = session.sequence[index - 1];
  if (before && before.block === p.block && before.phase === p.phase) return [];
  if (p.phase !== 'training') return trainingRun(index).every(t => t.response_status === 'no response') ? ['retrain'] : ['ready'];
  return p.block > 1 ? ['halfway', 'reminder'] : ['reminder'];
}
// The training trials just done before trial `index` (the last run only).
function trainingRun(index) {
  const last = session.trials[index - 1];
  return session.trials.slice(0, index).filter(t => t.phase === 'training' && t.block === last.block && t.repetition_index === last.repetition_index);
}
// Nobody answered in the training: the same training is put in once more
// (repetition_index 1), before the block.
function repeatTraining(index) {
  const again = session.sequence.slice(index - trainingRun(index).length, index).map(p => ({...p, repetition_index: 1}));
  session.sequence.splice(index, 0, ...again);
  session.sequence.forEach((p, i) => { p.presentation_index = i; });
  logEvent('training-repeated'); persist();
}
// No answer in the repeated training either: the study ends here. The record
// is sent as an unfinished one, without the return to the recruitment platform.
async function stop() {
  show('stopped');
  if (session.stopped) return;
  session.stopped = 'no response in the training, twice';
  logEvent('stopped'); persist();
  const result = await submitSession(session, config, {status: 'abandoned'});
  session.submissions.push({...result, status_sent: 'abandoned', attempt: session.submissions.length + 1, at: now()});
  persist();
}
function pageRead() {
  if (mode === 'retrain') repeatTraining(pagesRead.index);
  pagesRead.count++;
  if (pagesRead.count < pagesBefore(pagesRead.index).length) return present();
  // On to the trials, after a blank moment to move the hand from the mouse to the arrow keys.
  unlockSound();
  $('stage').replaceChildren();
  show('experiment');
  clearTimeout(itiTimer);
  itiTimer = setTimeout(present, design().leadInMs ?? 0);
}
// Draw the presentation at session.trials.length. Response timing starts in
// the animation frame that first paints the objects, after every image has
// loaded and decoded.
async function present() {
  clearTimeout(itiTimer); clearLimit();
  const index = session.trials.length;
  if (index >= session.sequence.length) return config.check?.enabled && !session.check ? showCheck() : finish();
  const pages = pagesBefore(index);
  if (pagesRead.index !== index) pagesRead = {index, count: 0};
  if (pagesRead.count < pages.length) {
    current = null;
    const page = pages[pagesRead.count];
    if (page === 'retrain' && session.trials[index - 1].repetition_index > 0) return stop();
    document.querySelectorAll('.first-stage-only').forEach(e => { e.hidden = session.sequence[index].block > 1; });
    document.querySelectorAll('.later-stage-only').forEach(e => { e.hidden = session.sequence[index].block === 1; });
    return show(page);
  }
  const p = session.sequence[index];
  if (!current || current.index !== index) current = {index, attempts: 0, interruptions: [], ready: false};
  current.attempts++; current.ready = false;
  const token = current.token = Symbol();
  const stage = $('stage');
  stage.replaceChildren();
  stage.classList.add('blank');
  stage.style.width = stageSize().width * scale + 'px'; stage.style.height = stageSize().height * scale + 'px';
  // Centres for this screen: the layout's positions, unless an option would cross the stage's edge or stands on the ground line (see geometry.js).
  const at = placeObjects({A: assets[p.reference_asset_id], B: assets[p.left_asset_id], C: assets[p.right_asset_id]}, {...config.layout, stage: stageSize(), positions: positions()});
  const nodes = [object(p.reference_asset_id, 'A', at.A), object(p.left_asset_id, 'B', at.B), object(p.right_asset_id, 'C', at.C)];
  stage.append(...nodes);
  if ($('progress')) $('progress').textContent = `${index + 1} / ${session.sequence.length}`;
  $('trial-notice').textContent = '';
  const wasBlocked = !$('fit-overlay').hidden; // a block that began during the inter-trial blank, when nothing could record it
  show('experiment');
  if (!$('fit-overlay').hidden) { if (wasBlocked) interrupt('insufficient-space'); return; }
  const loaded = await Promise.all(nodes.map(n => loadImage(n.querySelector('img'))));
  if (current?.token !== token || mode !== 'experiment' || !$('fit-overlay').hidden) return;
  if (loaded.some(ok => !ok)) {
    interrupt('image-error');
    $('trial-notice').textContent = 'Loading objects… If this message stays, check your connection.';
    itiTimer = setTimeout(present, IMAGE_RETRY_MS);
    return;
  }
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  if (current?.token !== token || mode !== 'experiment' || !$('fit-overlay').hidden) return;
  stage.classList.remove('blank');
  requestAnimationFrame(() => {
    if (current?.token !== token) return;
    current.onsetPerf = perf(); current.onsetIso = now(); current.ready = true;
    const limit = design().responseWindowMs;
    if (!limit) return;
    const end = current.onsetPerf + limit;
    limitTimer = setTimeout(() => { if (current?.token === token && current.ready) record(null, null, perf()); }, limit);
    soundTimer = setTimeout(() => { if (current?.token === token && current.ready) callOffSound = gling(end + FRAME_MS); }, Math.max(0, limit - SOUND_AHEAD_MS));
  });
}
function represent() { if (current) present(); }
function choose(side, method) {
  if (mode !== 'experiment' || !current?.ready || !$('fit-overlay').hidden) return;
  const responsePerf = perf();
  if (design().responseWindowMs && responsePerf - current.onsetPerf >= design().responseWindowMs) return; // too late: the timer is about to record it as missed
  record(side, method, responsePerf);
}
// Stores the trial on screen and moves on. side null: the time ran out
// without an answer; the trial is kept with empty choice and reaction time,
// marked 'no response', and the sound tells the participant.
function record(side, method, at) {
  if (side) clearLimit(); else { $('stage').classList.add('blank'); callOffSound = () => {}; } // time is up: the objects go as the prepared sound is heard
  const p = session.sequence[current.index];
  const mm = id => assets[id];
  session.trials.push({
    ...p,
    ...(design().responseWindowMs ? {response_status: side ? 'answered' : 'no response'} : {}),
    chosen_side: side, chosen_label: !side || !LETTERS ? null : side === 'left' ? 'B' : 'C', chosen_condition: !side ? null : side === 'left' ? p.left_condition : p.right_condition,
    chosen_asset_id: !side ? null : side === 'left' ? p.left_asset_id : p.right_asset_id,
    response_method: method,
    reaction_time_ms: side ? Math.round((at - current.onsetPerf) * 10) / 10 : null,
    stimulus_onset_iso: current.onsetIso, response_iso: side ? now() : null,
    attempts: current.attempts, interruptions: current.interruptions,
    pixels_per_mm: scale, viewport: {inner_width: innerWidth, inner_height: innerHeight, fullscreen: !!document.fullscreenElement},
    reference_width_mm: mm(p.reference_asset_id).widthMm, reference_height_mm: mm(p.reference_asset_id).heightMm,
    left_width_mm: mm(p.left_asset_id).widthMm, left_height_mm: mm(p.left_asset_id).heightMm,
    right_width_mm: mm(p.right_asset_id).widthMm, right_height_mm: mm(p.right_asset_id).heightMm,
  });
  current = null;
  if (session.trials.length >= session.sequence.length) markComplete();
  persist();
  $('stage').classList.add('blank');
  itiTimer = setTimeout(present, design().interTrialIntervalMs);
}
// Which block comes first: assigned by the server so that half of the
// participants get each order, by a coin flip when the server gives no answer.
// The order of the trials is then drawn (reproducible from design.seed and
// design.first_block).
async function chooseFirstBlock() {
  $('start').disabled = true;
  const assigned = await assignFirstBlock(session, config);
  $('start').disabled = false;
  const groups = config.design.blocks.groups;
  session.design.first_block = assigned ?? groups[Math.floor(Math.random() * groups.length)];
  session.design.first_block_source = assigned ? 'server' : 'random';
  const built = buildDesign(session.design, session.design.seed, trials);
  session.sequence = built.sequence; session.design.interleaved = built.interleaved;
  persist();
}
const sounds = config.soundCheck && $('sound') ? soundCheck(config.soundCheck, {
  onAnswer: attempt => { session.sound_check.attempts.push({...attempt, at: now()}); persist(); },
  onPass: () => { session.sound_check.passed = true; persist(); start(); },
}) : null;
async function start() {
  if (starting) return;
  if (!fingerprint || changedScreen(fingerprint, snapshot())) return calibrate('The screen or zoom changed. Please match the card again.', 'screen-change');
  starting = true;
  const generation = calibrationGeneration;
  $('confirm-card').disabled = true;
  let loaded = false;
  unlockSound();
  const listening = config.soundCheck && !session.sound_check.passed && !session.trials.length;
  try { loaded = await preload(); if (loaded && !listening && design().blocks && !design().first_block) await chooseFirstBlock(); } finally { starting = false; $('confirm-card').disabled = false; }
  if (generation !== calibrationGeneration) return; // the participant recalibrated while loading
  if (!loaded) return;
  resumeAfterCalibration = false;
  if (listening) { sounds.open(); return show('sound'); }
  if (!session.first_trial_at) { session.first_trial_at = now(); persist(); }
  present();
}

// ---------- completion & submission ----------
// A leaving-page send's delivery cannot be observed (it is flagged
// unconfirmed), so only a send with a response counts as confirmed.
const confirmedSend = () => session.submissions.some(s => s.ok && !s.unconfirmed);
function markComplete() {
  if (session.completion_status === 'complete') return;
  session.completion_status = 'complete'; session.ended_at = now(); session.environment_at_end = environment();
}
// The final question (a check that a person did the study: one trivial
// multiple-choice question, options in random order, plus a field no person
// sees). The answer is only recorded; the server classifies it.
function showCheck() {
  current = null;
  const c = config.check;
  $('check-question').textContent = c.question;
  const options = shuffle([...c.options], Math.random);
  $('check-options').replaceChildren(...options.map(o => {
    const l = document.createElement('label'); l.className = 'choice';
    const i = document.createElement('input'); i.type = 'radio'; i.name = 'ai-check'; i.value = o;
    l.append(i, ' ' + o); return l;
  }));
  $('check-continue').disabled = true;
  show('check');
}
$('check-options').addEventListener('change', () => { $('check-continue').disabled = !$('check-options').querySelector('input:checked'); });
$('check-continue').onclick = () => {
  const chosen = $('check-options').querySelector('input:checked');
  if (!chosen) return;
  session.check = {answer: chosen.value, hidden_field_value: String($('check-hidden').value ?? '').slice(0, 50), options_shown: [...$('check-options').querySelectorAll('input')].map(i => i.value), at: now()};
  logEvent('check'); persist();
  finish();
};
async function finish() {
  current = null;
  markComplete(); persist();
  show('complete');
  if (confirmedSend()) showSaved(); else await submit('complete');
}
function showSaved(alreadyDone = false) {
  const code = config.completion.code || session.session_id;
  const local = config.storage.mode === 'local';
  // With nothing to show (no code, no download), a successful save ends on
  // the bare "Finished. Thank you." page.
  const quiet = !config.completion.showCode && !config.storage.allowDownload;
  $('submit-status').textContent = quiet ? '' : alreadyDone ? (local ? '' : 'You have already completed this study. Thank you.')
    : local ? (config.storage.allowDownload ? 'Your responses are complete. Please download the file below and send it to the researcher.' : '') : 'Your responses have been saved.';
  $('completion-code').hidden = !config.completion.showCode;
  $('completion-code').textContent = 'Completion code: ' + code;
  // Automatic return to the recruitment platform (Prolific): a note on the
  // page and, when a URL is configured, the redirect after a short delay.
  const note = $('redirect-note');
  if (note) note.hidden = !config.completion.redirectUrl; // only promise a redirect when one is configured
  if (config.completion.redirectUrl && config.completion.redirectDelayMs > 0) setTimeout(() => location.assign(config.completion.redirectUrl), config.completion.redirectDelayMs);
  else if (config.completion.redirectUrl) { $('redirect-link').hidden = false; $('redirect-link').href = config.completion.redirectUrl; }
  $('complete-note').textContent = quiet || (local && !config.storage.allowDownload) ? '' : 'You can close this page.';
  $('retry-submit').hidden = true;
  $('download-json').hidden = $('download-csv').hidden = !config.storage.allowDownload;
}
async function submit(status) {
  if (submitting) return;
  submitting = true;
  $('retry-submit').disabled = true;
  $('download-json').hidden = true; $('download-csv').hidden = true; $('redirect-link').hidden = true; $('completion-code').hidden = true;
  $('submit-status').textContent = config.storage.mode === 'local' ? '' : 'Saving your responses…';
  const result = await submitSession(session, config, {status});
  session.submissions.push({...result, status_sent: status, attempt: session.submissions.length + 1, at: now()});
  persist();
  submitting = false;
  $('retry-submit').disabled = false;
  if (result.ok) { showSaved(); return; }
  $('completion-code').hidden = !config.completion.showCode;
  if ($('redirect-note')) $('redirect-note').hidden = true;
  $('submit-status').textContent = 'Your responses could not be sent (' + result.status + '). Please try again, or download the file and send it to the researcher' + (config.study.contactEmail ? ' at ' + config.study.contactEmail : '') + '.';
  $('retry-submit').hidden = false;
  $('download-json').hidden = false; $('download-csv').hidden = false;
  $('complete-note').textContent = session.storage_available ? 'Your responses remain stored in this browser until they have been sent.' : 'This browser cannot store the responses, so please download the file before closing the page.';
}
// Interim record on leaving mid-study (only after at least one response; a
// completed record is sent as 'complete' if the final send has not happened).
function leaving() {
  if (!session || !config.storage.submitPartialOnLeave) return;
  if (session.trials.length === 0 || confirmedSend()) return;
  const status = session.completion_status === 'complete' ? 'complete' : 'abandoned';
  const result = beaconSession(session, config, status);
  session.submissions.push({...result, status_sent: status, attempt: session.submissions.length + 1, at: now()});
  persist();
}

// ---------- wiring ----------
function init() {
  const url = new URL(location.href);
  if (url.searchParams.get('reset') === '1' || !config.participant.rememberSession) clearSession(KEY);
  const existing = loadSession(KEY);
  if (resumable(existing)) {
    session = existing;
    session.storage_available = storageAvailable();
    session.behaviour = behaviour; // counters start again after a reload
    if (session.completion_status === 'complete') {
      show('complete');
      if (confirmedSend()) showSaved(true); else submit('complete');
      return;
    }
    $('resume-notice').hidden = false;
    $('resume-notice').textContent = `Welcome back. You have answered ${session.trials.length} of ${session.sequence.length} screens. Continue to carry on where you left off; your screen needs to be matched again first.`;
    $('consent').checked = true;
    logEvent('resumed');
  } else {
    session = newSession();
    persist();
  }
  $('study-title').textContent = config.study.title; document.title = config.study.title;
  if ($('trial-count')) $('trial-count').textContent = String(session.sequence.length);
  if (config.design.responseWindowMs) document.querySelectorAll('.time-limit').forEach(e => { const s = config.design.responseWindowMs / 1000; e.textContent = s + (s === 1 ? ' second' : ' seconds'); });
  $('pid-note').textContent = session.participant_id ? ' Your responses are stored under the participant identifier in your study link.' : '';
  $('storage-note').textContent = session.storage_available ? '' : 'This browser does not allow the page to store progress, so please do not reload or close it until you have finished.';
  $('consent-row').hidden = !config.study.requireConsentCheckbox;
  $('code-row').hidden = !(config.participant.requireCode && !session.participant_id);
  updateBegin();
  const contact = [config.study.researcher, config.study.institution].filter(Boolean).join(', ');
  $('contact-line').textContent = [contact && 'This study is run by ' + contact + '.', config.study.ethicsReference && 'Ethics reference: ' + config.study.ethicsReference + '.', config.study.contactEmail && 'Questions about the experiment can be sent to ' + config.study.contactEmail].filter(Boolean).join(' ');
  $('version-line').textContent = 'Protocol ' + config.protocolVersion + ' · stimulus set ' + config.stimulusSetVersion;
  updateCard(324);
  // study.consentFirst: the consent page opens the study and the welcome page
  // (#information) follows it; otherwise the welcome page comes first.
  if (config.study.consentFirst && !consentReady()) { renderConsent(); show('consent-page'); }
  else show('information');
}

// The code typed on the first page (when the link carried none) becomes the
// participant id; it is normalised to upper case.
const codeValid = () => new RegExp(config.participant.codePattern ?? '^.{1,}$').test($('participant-code').value.trim());
function updateBegin() {
  const needsConsent = config.study.requireConsentCheckbox && !$('consent').checked;
  const needsCode = !$('code-row').hidden && !codeValid();
  $('participant-code').setAttribute('aria-invalid', String(!$('code-row').hidden && $('participant-code').value.trim() !== '' && !codeValid()));
  $('begin').disabled = needsConsent || needsCode;
}
$('consent').addEventListener('change', updateBegin);
$('participant-code').addEventListener('input', updateBegin);
$('participant-code').addEventListener('keydown', e => { if (e.key === 'Enter' && !$('begin').disabled) $('begin').click(); });
// Pages between the first page and calibration: consent form (once) and
// demographics (once), each only when the study asks for it.
function consentReady() { return !config.study.consentPage || !!session.consented_at; }
function demographicsReady() { return !config.study.demographics || !!(session.demographics && session.demographics.age && session.demographics.gender); }
function nextIntroStep() {
  if (!consentReady()) { renderConsent(); show('consent-page'); return; }
  if (!demographicsReady()) { updateDemographics(); show('demographics'); return; }
  const shared = sharedCalibration();
  if (shared) { show('calibration'); updateCard(shared.card_width_px); logEvent('shared-calibration'); confirmCard(); return; }
  calibrate();
}
function renderConsent() {
  const contact = [config.study.researcher, config.study.institution].filter(Boolean).join(', ');
  const who = contact ? 'please contact ' + contact + (config.study.contactEmail ? ' at ' + config.study.contactEmail : '') + '.' : config.study.contactEmail ? 'please contact ' + config.study.contactEmail + '.' : 'please contact the researcher who sent you this link.';
  const fill = text => text.replace('DURATION', String(config.study.durationMinutes)).replace('COUNT', String(session.sequence.length)).replace('CONTACT', who);
  $('consent-text').replaceChildren(...(config.study.consentText ?? []).map(item => {
    const p = document.createElement('p');
    if (typeof item === 'string') { p.textContent = fill(item); return p; }
    // {title, text, highlight}: a bold lead-in, and a phrase set off in red (e.g. a pending ethics reference).
    if (item.title) { const b = document.createElement('strong'); b.textContent = item.title + '. '; p.append(b); }
    const text = fill(item.text);
    const at = item.highlight ? text.indexOf(item.highlight) : -1;
    if (at < 0) p.append(text);
    else { const mark = document.createElement('span'); mark.className = 'highlight'; mark.textContent = item.highlight; p.append(text.slice(0, at), mark, text.slice(at + item.highlight.length)); }
    return p;
  }));
  $('consent-agree').checked = false; $('consent-continue').disabled = true;
}
function demographicsValues() {
  const age = Number($('age').value);
  const gender = document.querySelector('input[name=gender]:checked')?.value ?? null;
  const ageOk = Number.isInteger(age) && age >= (config.study.minAge ?? 1) && age <= (config.study.maxAge ?? 120);
  return {age, gender, valid: ageOk && !!gender};
}
function updateDemographics() { $('demographics-continue').disabled = !demographicsValues().valid; }
$('begin').onclick = () => {
  if (!$('code-row').hidden) { session.participant_id = $('participant-code').value.trim().toUpperCase(); session.participant_id_source = 'typed'; }
  else if (session.participant_id && !session.participant_id_source) session.participant_id_source = 'url';
  if (!config.study.consentPage && !session.consented_at) { session.consented_at = now(); logEvent('consented'); }
  persist();
  nextIntroStep();
};
$('consent-agree').addEventListener('change', e => { $('consent-continue').disabled = !e.target.checked; });
$('consent-continue').onclick = () => { if (!$('consent-agree').checked) return; session.consented_at = now(); logEvent('consented'); persist(); if (config.study.consentFirst) show('information'); else nextIntroStep(); };
$('age').addEventListener('input', updateDemographics);
document.querySelectorAll('input[name=gender]').forEach(r => r.addEventListener('change', updateDemographics));
$('demographics-continue').onclick = () => { const d = demographicsValues(); if (!d.valid) return; session.demographics = {age: d.age, gender: d.gender, at: now()}; logEvent('demographics'); persist(); nextIntroStep(); };
$('card-size').addEventListener('input', e => updateCard(e.target.value));
$('smaller').onclick = () => updateCard(Number($('card-size').value) - 1);
$('larger').onclick = () => updateCard(Number($('card-size').value) + 1);
$('confirm-card').onclick = confirmCard;
if ($('adjust-again')) $('adjust-again').onclick = () => calibrate();
$('start').onclick = start;
if ($('recalibrate')) $('recalibrate').onclick = () => calibrate();
document.querySelectorAll('.page-read').forEach(b => b.onclick = pageRead);
$('fit-calibrate').onclick = () => calibrate();
$('retry-submit').onclick = () => submit('complete');
$('download-json').onclick = () => download(`line-similarity-${session.session_id}.json`, JSON.stringify(session, null, 2), 'application/json');
$('download-csv').onclick = () => download(`line-similarity-${session.session_id}.csv`, trialsToCsv(session), 'text/csv');
document.querySelectorAll('.fullscreen').forEach(b => b.onclick = fullscreen);
window.addEventListener('resize', environmentChanged);
window.visualViewport?.addEventListener('resize', environmentChanged);
document.addEventListener('fullscreenchange', environmentChanged);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (mode === 'experiment') interrupt('hidden'); return; }
  const token = current?.token;
  environmentChanged(); // may itself re-present when a fit block has just cleared
  if (mode === 'experiment' && current && !current.ready && current.token === token && $('fit-overlay').hidden) represent();
});
window.addEventListener('focus', environmentChanged);
window.addEventListener('pagehide', leaving);
document.addEventListener('keydown', e => {
  if (mode !== 'experiment' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const {left, right} = design().keys;
  if (left.includes(e.key)) { e.preventDefault(); choose('left', 'keyboard'); }
  else if (right.includes(e.key)) { e.preventDefault(); choose('right', 'keyboard'); }
});
// Read-only view of the running state for tests and debugging. It cannot
// calibrate the screen or answer a question.
globalThis.lineSimilarityState = () => ({
  mode, calibrated: !!fingerprint, pixelsPerMm: scale || null,
  session_id: session?.session_id, participant_id: session?.participant_id, completed: session?.trials.length ?? 0, total: session?.sequence.length ?? 0,
  presentation: current ? session.sequence[current.index] : null, ready: !!current?.ready, attempts: current?.attempts ?? 0,
  interruptions: current?.interruptions.map(i => i.type) ?? [], storage_available: session?.storage_available ?? null,
  submitted: !!session?.submissions.some(s => s.ok && !s.unconfirmed), submissions: session?.submissions.length ?? 0,
  demographics: session?.demographics ?? null,
});
try { init(); }
catch (e) {
  $('resume-notice').hidden = false;
  $('resume-notice').textContent = 'This study is not configured correctly: ' + (e?.message ?? e) + '. Please tell the researcher.';
  $('begin').disabled = true;
  show('information');
}
}
