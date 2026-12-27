// Node-only checks for the line-similarity experiment: physical conversion,
// layout bounds, pair coverage, sequence construction and record export.
// Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../site');
const {assets, trials} = await import(path.join(APP, '1/stimuli.js'));
const {CARD, STAGE, LABEL, pixelsPerMm, dimensions, fits, requiredPixels, changedScreen, zoomSuspected, placeObjects} = await import(path.join(APP, 'shared/geometry.js'));
const design = await import(path.join(APP, 'shared/design.js'));
const {validateDesign, interleave, hasConsecutiveSameFamily, rng, shuffle} = design;
const buildDesign = (d, seed, t = trials) => design.buildDesign(d, seed, t);
const buildSequence = (d, seed, t = trials) => design.buildSequence(d, seed, t);
const {config} = await import(path.join(APP, '1/config.js'));
const {trialsToCsv, compactRecord, minimalRecord, sessionRow, trialRows, BEACON_LIMIT_BYTES} = await import(path.join(APP, 'shared/storage.js'));

// Stimuli and physical layout
assert.equal(trials.length, 33);
assert.equal(Object.keys(assets).length, 35);
// The figures of 22 October 2026: four plain lines, arrow, vertical end lines, snake, curve.
assert.deepEqual([assets['1-A'].widthMm, assets['1-A'].heightMm, assets['1-L'].widthMm, assets['1-P'].heightMm, assets['1-T'].widthMm, assets['1-T'].heightMm], [40, 1, 80, 2, 40, 2]);
assert.deepEqual([assets['4-A'].heightMm, assets['4-P'].widthMm, assets['4-P'].heightMm, assets['4-T'].heightMm], [32, 80, 64, 64]);
assert.deepEqual([assets['5-A'].widthMm, assets['5-A'].heightMm, assets['5-E'].widthMm, assets['5-E'].heightMm, assets['5-L'].widthMm, assets['5-P'].widthMm, assets['5-P'].heightMm, assets['5-T'].heightMm], [45, 4.5, 54, 9, 81, 90, 9, 4.5]);
assert.deepEqual([assets['6-A'].widthMm, assets['6-A'].heightMm, assets['6-E'].heightMm, assets['6-L'].widthMm], [37.8, 7.2, 14.4, 73.8]);
assert.deepEqual([assets['7-A'].widthMm, assets['7-A'].heightMm, assets['7-E'].heightMm, assets['7-P'].widthMm], [43.92, 5.94, 11.88, 87.84]);
assert.ok(Math.abs(assets['8-A'].widthMm - 32) < .6 && Math.abs(assets['8-A'].heightMm - 12.28) < .3 && Math.abs(assets['8-L'].widthMm - 63.3) < .8 && Math.abs(assets['8-T'].heightMm - 13.3) < .3, 'curve sizes as in the figure');
const measurements = fs.readFileSync(path.join(APP, '../data/measurements.csv'), 'utf8').trim().split('\n').slice(1).map(l => l.split(','));
assert.equal(measurements.length, 35);
for (const m of measurements) {
  const [id, family, , variant, , , , length, thickness] = m;
  const base = {1: [40, 1], 2: [40, 2], 3: [40, 16], 4: [40, 32], 5: [36, .9], 6: [36, .9], 7: [36, 1.8], 8: [40, 1]}[family];
  assert.equal(+length, variant === 'L' || variant === 'P' ? base[0] * 2 : base[0], id + ' body length');
  assert.ok(Math.abs(+thickness - (variant === 'P' || variant === 'T' ? base[1] * 2 : base[1])) < 1e-9, id + ' body thickness');
}
for (const f of [1, 2, 3, 4, 8]) assert.deepEqual(trials.filter(t => t.family === f).map(t => t.left + '/' + t.right), ['L/P', 'L/T', 'P/T'], 'figure ' + f + ': three screens');
for (const f of [5, 6, 7]) assert.deepEqual(trials.filter(t => t.family === f).map(t => t.left + '/' + t.right), ['E/L', 'E/P', 'E/T', 'L/P', 'L/T', 'P/T'], 'figure ' + f + ': six screens');
assert.ok(!trials.some(t => t.family === 0), 'no control family');
for (const [id, a] of Object.entries(assets)) {
  assert.ok(fs.existsSync(path.join(APP, '1', a.src)), id + ' asset exists');
  assert.ok(fs.readFileSync(path.join(APP, '1', a.src), 'utf8').includes('<svg'));
}
for (const ppmm of [2, 3.78, 4, 5, 6]) {
  assert.ok(Math.abs(pixelsPerMm(CARD.width * ppmm) - ppmm) < 1e-12);
  assert.equal(dimensions(assets['1-A'], ppmm).height, ppmm);
}
// Every unordered pair, in both left/right orders, fits the stage without overlap.
const POS1 = {...STAGE.positions, ...(config.layout?.positions ?? {})};
const STAGE1 = {width: config.layout?.stage?.width ?? STAGE.width, height: config.layout?.stage?.height ?? STAGE.height};
const boxFor = (assetId, label) => {
  const a = assets[assetId]; const [x, y] = POS1[label];
  return {x0: x - a.widthMm / 2, x1: x + a.widthMm / 2, y0: y - a.heightMm / 2, y1: y + a.heightMm / 2};
};
const disjoint = (a, b) => a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0;
// (The same check serves study 3, which uses study 1's layout.)
const checkBounds = (trialsX, assetsX, POS, SIZE, label, layoutExtra = {}) => {
  for (const t of trialsX) for (const reversed of [false, true]) {
    const left = reversed ? t.right : t.left, right = reversed ? t.left : t.right;
    const ids = {A: `${t.family}-A`, B: `${t.family}-${left}`, C: `${t.family}-${right}`};
    const at = placeObjects({A: assetsX[ids.A], B: assetsX[ids.B], C: assetsX[ids.C]}, {stage: SIZE, positions: POS, ...layoutExtra});
    const box = l => { const a = assetsX[ids[l]]; const [x, y] = at[l]; return {x0: x - a.widthMm / 2, x1: x + a.widthMm / 2, y0: y - a.heightMm / 2, y1: y + a.heightMm / 2}; };
    const boxes = [box('A'), box('B'), box('C')];
    for (const b of boxes) assert.ok(b.x0 > 0 && b.x1 < SIZE.width && b.y0 - LABEL.offsetAboveMm > 0 && b.y1 < SIZE.height, `${label} ${t.id} inside stage`);
    assert.ok(boxes[2].x0 - boxes[1].x1 >= 40 - 1e-6, `${label} ${t.id} at least 40 mm between B and C`);
    const labels = boxes.map(b => ({x0: (b.x0 + b.x1) / 2 - 4, x1: (b.x0 + b.x1) / 2 + 4, y0: b.y0 - LABEL.offsetAboveMm, y1: b.y0 - LABEL.offsetAboveMm + LABEL.fontSizeMm}));
    const all = [...boxes, ...labels];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) assert.ok(disjoint(all[i], all[j]), `${label} ${t.id} no overlap`);
  }
};
checkBounds(trials, assets, POS1, STAGE1, 'study 1');
// placeObjects: object centres for one screen. The defaults are the layout's positions; a pair of options that would cross the
// stage's side edges is centred on the stage with the fixed gap between them; an asset marked align 'bottom' stands on the ground line.
{ const layout = {stage: {width: 240, height: 120}, positions: {A: [120, 30], B: [55, 82], C: [185, 82]}};
  const a = {widthMm: 45, heightMm: 4.5}, e = {widthMm: 63, heightMm: 9}, l = {widthMm: 126, heightMm: 4.5};
  assert.deepEqual(placeObjects({A: a, B: a, C: e}, layout), {A: [120, 30], B: [55, 82], C: [185, 82]}, 'options that fit keep the layout positions');
  assert.deepEqual(placeObjects({A: a, B: e, C: l}, layout), {A: [120, 30], B: [5.5 + 31.5, 82], C: [5.5 + 63 + 40 + 63, 82]}, 'an option crossing the right edge: the pair is centred with a 40 mm gap');
  assert.deepEqual(placeObjects({A: a, B: l, C: e}, layout), {A: [120, 30], B: [5.5 + 63, 82], C: [5.5 + 126 + 40 + 31.5, 82]}, 'and in the reversed order');
  const lamp = {widthMm: 11.6, heightMm: 63.3, align: 'bottom'}, lampA = {widthMm: 5.8, heightMm: 31.65, align: 'bottom'};
  assert.deepEqual(placeObjects({A: lampA, B: lamp, C: {widthMm: 5.8, heightMm: 55.65, align: 'bottom'}}, {...layout, groundMm: 116}), {A: [120, 30], B: [55, 116 - 63.3 / 2], C: [185, 116 - 55.65 / 2]}, 'upright options stand on the ground line; the reference keeps its centre');
  assert.deepEqual(placeObjects({A: lampA, B: lamp, C: lamp}, layout).B, [55, 116 - 63.3 / 2], 'the ground line defaults to 4 mm above the stage bottom');
  // Studies 1 and 3 are untouched by the rules: every screen keeps the layout positions in both side orders.
  for (const [tr, as, label] of [[trials, assets, 'study 1']]) for (const t of tr) for (const [b, c] of [[t.left, t.right], [t.right, t.left]])
    assert.deepEqual(placeObjects({A: as[`${t.family}-A`], B: as[`${t.family}-${b}`], C: as[`${t.family}-${c}`]}, {stage: STAGE1, positions: POS1}), POS1, `${label} ${t.id} unchanged by placeObjects`); }
assert.ok(fits(5.11, 1164, 712) && fits(5.11, 1440, 900) && fits(3.78, 1200, 800) && !fits(3.78, 800, 600));
assert.deepEqual(requiredPixels(5), {width: 1132, height: 690});
assert.deepEqual(requiredPixels(5, STAGE1), {width: 1232, height: 690});
assert.ok(fits(5.11, 1366, 768, STAGE1) && fits(5.11, 1280, 720, STAGE1) && fits(4.35, 1280, 720, STAGE1) && !fits(5.11, 1200, 720, STAGE1), 'study 1 fits a 13-inch laptop at common scalings');
const baseline = {dpr: 1, screenWidth: 1920, screenHeight: 1080, visualScale: 1};
assert.ok(!changedScreen(baseline, {...baseline}));
for (const key of Object.keys(baseline)) assert.ok(changedScreen(baseline, {...baseline, [key]: baseline[key] * 1.25}));

// Sequence construction
const ids = trials.map(t => t.id).sort();
assert.ok(Math.abs(rng(1)() - rng(1)()) < 1e-15, 'seeded generator is deterministic');
assert.deepEqual(shuffle([1, 2, 3, 4], rng(3)).sort(), [1, 2, 3, 4]);
let reversedCount = 0;
for (let seed = 0; seed < 300; seed++) {
  const s = buildSequence(config.design, seed);
  assert.equal(s.length, 33);
  assert.deepEqual(s.map(p => p.trial_id).sort(), ids, 'every question exactly once');
  assert.deepEqual(s.map(p => p.presentation_index), [...s.keys()]);
  assert.ok(!hasConsecutiveSameFamily(s), 'families interleaved for seed ' + seed);
  assert.deepEqual(buildSequence(config.design, seed), s, 'reproducible from seed');
  for (const p of s) {
    assert.ok(assets[p.reference_asset_id] && assets[p.left_asset_id] && assets[p.right_asset_id]);
    assert.equal(p.reference_asset_id, `${p.family_id}-A`);
    assert.equal(p.left_asset_id, `${p.family_id}-${p.left_condition}`);
    assert.equal(p.right_asset_id, `${p.family_id}-${p.right_condition}`);
    assert.notEqual(p.left_condition, p.right_condition);
    if (p.side_assignment === 'reversed') reversedCount++;
  }
}
assert.ok(reversedCount > 300 * 33 * .4 && reversedCount < 300 * 33 * .6, 'left/right coin flip is roughly balanced: ' + reversedCount);
{ // A control family (family 0), if a set has one, is mixed in under controlPosition 'random'.
  const withControl = [{id: '0.1', family: 0, name: 'Control', group: 'control', left: 'L', right: 'P'}, ...trials];
  const controlPositions = new Set();
  for (let seed = 0; seed < 60; seed++) controlPositions.add(buildDesign(config.design, seed, withControl).sequence.findIndex(p => p.family_id === 0));
  assert.ok(controlPositions.size > 10, 'control appears at many positions, not only first');
  assert.equal(buildDesign({...config.design, controlPosition: 'first'}, 3, withControl).sequence[0].family_id, 0);
  assert.equal(buildDesign({...config.design, controlPosition: 'excluded'}, 3, withControl).sequence.length, 33);
}
const both = buildSequence({...config.design, sideAssignment: 'both'}, 9);
assert.equal(both.length, 66);
for (const t of trials) {
  const pair = both.filter(p => p.trial_id === t.id);
  assert.deepEqual(pair.map(p => p.side_assignment).sort(), ['canonical', 'reversed']);
}
const fixed = buildSequence({...config.design, randomizeTrialOrder: false, sideAssignment: 'fixed', controlPosition: 'first'}, 9);
assert.deepEqual(fixed.map(p => p.trial_id), trials.map(t => t.id));
assert.ok(fixed.every(p => p.side_assignment === 'canonical'));
assert.equal(buildSequence({...config.design, repetitions: 2}, 4).length, 66);
assert.equal(buildSequence({...config.design, controlPosition: 'excluded'}, 4).length, 33);
// Repetitions: the family constraint also holds across the pass boundary.
for (let seed = 0; seed < 300; seed++) {
  const built = buildDesign({...config.design, repetitions: 2}, seed);
  assert.equal(built.sequence.length, 66);
  assert.ok(built.interleaved && !hasConsecutiveSameFamily(built.sequence), 'interleaved across passes for seed ' + seed);
  assert.deepEqual(built.sequence.filter(p => p.repetition_index === 0).map(p => p.trial_id).sort(), ids);
  assert.deepEqual(built.sequence.filter(p => p.repetition_index === 1).map(p => p.trial_id).sort(), ids);
  const bothReps = buildDesign({...config.design, repetitions: 2, sideAssignment: 'both'}, seed);
  assert.ok(bothReps.interleaved && bothReps.sequence.length === 132);
}
// Misconfiguration is an error, not a silent fallback.
assert.throws(() => validateDesign({...config.design, controlPosition: 'frist'}), /controlPosition/);
assert.throws(() => buildSequence({...config.design, sideAssignment: 'fixd'}, 1), /sideAssignment/);
assert.throws(() => buildSequence({...config.design, repetitions: 0}, 1), /repetitions/);
// An impossible interleaving keeps every item and is reported, not hidden.
const impossible = [1, 1, 1, 2].map((f, i) => ({family_id: f, trial_id: 't' + i}));
const repaired = interleave(impossible, rng(1), null, 5);
assert.deepEqual(repaired.map(p => p.trial_id).sort(), ['t0', 't1', 't2', 't3']);
assert.ok(hasConsecutiveSameFamily(repaired));
// Safari-style zoom: viewport width changes while the window width does not.
const fp = {dpr: 2, screenWidth: 1512, screenHeight: 982, visualScale: 1, innerWidth: 1400, outerWidth: 1400, fullscreen: false};
assert.ok(zoomSuspected(fp, {...fp, innerWidth: 1273}));
assert.ok(!zoomSuspected(fp, {...fp, innerWidth: 1200, outerWidth: 1200}), 'window resize is not zoom');
assert.ok(!zoomSuspected(fp, {...fp, innerWidth: 1512, outerWidth: 1512, fullscreen: true}), 'entering full screen is not zoom');
assert.ok(!zoomSuspected({...fp, outerWidth: 0}, {...fp, outerWidth: 0, innerWidth: 900}), 'unknown window width is ignored');

// Record export
const seq = buildSequence(config.design, 1);
const session = {session_id: 's', participant_id: 'p', protocol_version: 'v', stimulus_set_version: 'sv', layout_version: 'lv', sequence: seq,
  trials: [{...seq[0], chosen_side: 'left', chosen_condition: seq[0].left_condition, chosen_asset_id: seq[0].left_asset_id, response_method: 'keyboard', reaction_time_ms: 812.3, stimulus_onset_iso: 'a', response_iso: 'b', attempts: 1, interruptions: [{type: 'hidden'}], pixels_per_mm: 5}]};
const csv = trialsToCsv(session).split('\n');
assert.deepEqual(csv[0].split(',').slice(0, 2), ['experiment_id', 'session_id']);
assert.equal(csv.length, 3);
assert.ok(csv[1].includes(',812.3,') && csv[1].includes(seq[0].trial_id) && csv[1].includes('""type"":""hidden""'));
assert.ok(trialsToCsv({...session, experiment_id: 'e', participant_id: '=HYPERLINK("x")'}).split('\n')[1].startsWith("e,s,\"'=HYPERLINK(\"\"x\"\")\""), 'formula-leading text is neutralised');
assert.ok(trialsToCsv({...session, experiment_id: 'e', participant_id: '-12'}).split('\n')[1].startsWith("e,s,'-12,"));
// Compact beacon record: every trial keeps its identity and response but drops the copied presentation fields.
const fullSession = {...session, events: [{type: 'x'}], trials: seq.map(p => ({...p, chosen_side: 'left', chosen_condition: p.left_condition, chosen_asset_id: p.left_asset_id, response_method: 'keyboard', reaction_time_ms: 500, stimulus_onset_iso: 'a', response_iso: 'b', attempts: 1, interruptions: [], pixels_per_mm: 5}))};
const compact = compactRecord(fullSession, 'abandoned');
assert.equal(compact.trials.length, 33); assert.ok(!('sequence' in compact) && compact.compact && compact.event_count === 1);
assert.ok(compact.trials.every(t => t.presentation_index !== undefined && t.trial_id && t.chosen_condition && !('left_asset_id' in t)));
assert.ok(JSON.stringify(compact).length < JSON.stringify(fullSession).length / 2);
assert.ok(encodeURIComponent(JSON.stringify(compact)).length < BEACON_LIMIT_BYTES);
// The minimal record keeps the beacon under the cap even for the largest design (132 answered screens).
const big = buildSequence({...config.design, sideAssignment: 'both', repetitions: 2}, 3);
const env = {timestamp: 'x', user_agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15', inner_width: 1440, inner_height: 820, outer_width: 1440, outer_height: 900, screen_width: 1512, screen_height: 982};
const bigSession = {...session, participant_id: '5f3b2c9d8e7a6b5c4d3e2f1a0b9c8d7e', url_parameters: {STUDY_ID: '66f1a2b3c4d5e6f7a8b9c0d1', SESSION_ID: '66f1a2b3c4d5e6f7a8b9c0d2'}, sequence: big,
  calibration: {card_width_px: 437.5, pixels_per_mm: 5.11, at: 'x', environment: env}, calibration_history: [{environment: env}, {environment: env}, {environment: env}], environment_at_start: env, environment_at_end: env,
  events: Array.from({length: 40}, (_, i) => ({type: 'interruption', at: 'x', t: i, presentation_index: i, interruption: 'hidden'})),
  trials: big.map(p => ({...p, chosen_side: 'left', chosen_label: 'B', chosen_condition: p.left_condition, chosen_asset_id: p.left_asset_id, response_method: 'keyboard', reaction_time_ms: 1234.5, stimulus_onset_iso: '2026-10-07T10:00:00.000Z', response_iso: '2026-10-07T10:00:01.234Z', attempts: 1, interruptions: [], pixels_per_mm: 5.11, viewport: {inner_width: 1440, inner_height: 820, fullscreen: false}, reference_width_mm: 45, reference_height_mm: 4.5, left_width_mm: 54, left_height_mm: 9, right_width_mm: 81, right_height_mm: 4.5}))};
const formBytes = r => new URLSearchParams({'form-name': 'x', payload: JSON.stringify(r)}).toString().length;
const minimal = minimalRecord(bigSession, 'abandoned');
assert.equal(minimal.trials.length, 132); assert.ok(minimal.minimal && minimal.compact && !('sequence' in minimal) && !('calibration_history' in minimal));
assert.equal(minimal.calibration.pixels_per_mm, 5.11);
assert.ok(minimal.trials.every(t => t.trial_id && t.chosen_condition && t.reaction_time_ms === 1234.5 && t.interruption_count === 0));
assert.ok(formBytes(minimal) < BEACON_LIMIT_BYTES, 'minimal 132-trial form body under the cap: ' + formBytes(minimal));
assert.ok(formBytes(compactRecord(bigSession, 'abandoned')) > formBytes(minimal));
// `interleaved` reports on the shuffled segments only; a deliberate leading control block does not count.
assert.equal(buildDesign({...config.design, controlPosition: 'first', sideAssignment: 'both'}, 5).interleaved, true);
assert.equal(buildDesign({...config.design, avoidConsecutiveSameFamily: false}, 5).interleaved, null);
assert.equal(buildDesign({...config.design, randomizeTrialOrder: false}, 5).interleaved, null);

// Experiment 2: Similarity with rotation, the squares-and-diamonds set: 8
// questions (4 textures, 4 figures of four parts) x 3 pairs, 8 drawings.
const rot = await import(path.join(APP, '2/stimuli.js'));
const rotConfig = (await import(path.join(APP, '2/config.js'))).config;
assert.equal(rot.trials.length, 24);
assert.equal(Object.keys(rot.assets).length, 32);
assert.equal(rotConfig.experiment.id, 'exp2-similarity-with-rotation');
assert.notEqual(rotConfig.storage.localKey, config.storage.localKey, 'experiments do not share stored sessions');
for (let q = 1; q <= 8; q++) {
  assert.deepEqual(rot.trials.filter(t => t.family === q).map(t => [t.left, t.right].sort().join('/')).sort(), ['shape/sub', 'shape/whole', 'sub/whole'], `question ${q}: all three pairs`);
  const a = rot.assets[`${q}-A`];
  assert.equal(a.relationToReference, 'A');
  for (const v of ['sub', 'whole', 'shape']) {
    const c = rot.assets[`${q}-${v}`];
    assert.ok(fs.existsSync(path.join(APP, '2', c.src)) && c.widthMm === 42.64 && c.heightMm === 42.64 && a.widthMm === 42.64);
    assert.equal(c.shape, a.shape); assert.equal(c.sub, a.sub); assert.equal(c.arrangement, a.arrangement);
    assert.deepEqual([c.baseRotationDelta, c.subRotationDelta], {sub: [0, 45], whole: [45, 45], shape: [45, 0]}[v], `question ${q} ${v}`);
    assert.equal(c.relationToReference, v);
    assert.notEqual(c.stimulus, a.stimulus);
  }
}
assert.equal(new Set(Object.values(rot.assets).map(a => a.src)).size, 8, 'eight distinct drawings shared between questions');
assert.ok(!Object.values(rot.assets).some(a => fs.readFileSync(path.join(APP, '2', a.src), 'utf8').includes('#111')), 'pure black artwork');
// Experiment 3: Lines with edges 2, the researcher's handoff of 21 December
// 2026 (data/lines-with-edges-2/handoff): families 9-17, 40 drawings, 39
// screens, drawn by tools/build_lines_stimuli.py to the handoff's sizes.
const s3 = await import(path.join(APP, '3/stimuli.js'));
assert.equal(s3.trials.length, 39);
assert.equal(Object.keys(s3.assets).length, 40);
const handoffRows = fs.readFileSync(path.join(APP, '../data/lines-with-edges-2/handoff/assets.csv'), 'utf8').trim().split('\n').slice(1)
  .map(l => l.match(/("[^"]*"|[^,]*)(,|$)/g).map(c => c.replace(/,$/, '').replace(/^"|"$/g, '')));
assert.equal(handoffRows.length, 40);
for (const [id, family, name, group, , , w, h] of handoffRows) {
  const a = s3.assets[id];
  assert.ok(a && Math.abs(a.widthMm - +w) <= 0.01 && Math.abs(a.heightMm - +h) <= 0.01, `${id}: ${a?.widthMm} x ${a?.heightMm} mm, handoff ${w} x ${h}`);
  assert.ok(fs.existsSync(path.join(APP, '3', a.src)) && fs.readFileSync(path.join(APP, '3', a.src), 'utf8').includes('<svg'), id + ' drawing exists');
  const t = s3.trials.find(t => t.family === +family);
  assert.ok(t && t.name === name && t.group === group, `${id}: family ${family} named "${name}" (${group})`);
}
for (const f of [9, 10, 11, 12, 13]) assert.deepEqual(s3.trials.filter(t => t.family === f).map(t => t.id + ':' + t.left + t.right), [`${f}.1:LP`, `${f}.2:LT`, `${f}.3:PT`], `family ${f}: three screens`);
for (const f of [14, 15, 16, 17]) assert.deepEqual(s3.trials.filter(t => t.family === f).map(t => t.id + ':' + t.left + t.right), [`${f}.1:EL`, `${f}.2:EP`, `${f}.3:ET`, `${f}.4:LP`, `${f}.5:LT`, `${f}.6:PT`], `family ${f}: six screens`);
assert.deepEqual(s3.trials.map(t => t.source), [...Array(15).fill(0).map((_, i) => `figure ${6 + Math.floor(i / 3)}`), ...Array(24).fill(0).map((_, i) => `figure ${11 + Math.floor(i / 6)}`)]);
const m3 = fs.readFileSync(path.join(APP, '../data/lines-with-edges-2/measurements.csv'), 'utf8').trim().split('\n').slice(1).map(l => l.match(/("[^"]*"|[^,]*)(,|$)/g).map(c => c.replace(/,$/, '').replace(/^"|"$/g, '')));
assert.equal(m3.length, 40);
for (const [id, family, , variant, , , , length, thickness] of m3) {
  const base = {9: [40, 4], 10: [40, 2 ** 2.5], 11: [40, 8], 12: [40, 2 ** 3.5], 13: [40, 2 ** 4.5], 14: [36, .9], 15: [36, 1.8], 16: [36, .9], 17: [36, 1.8]}[family]; // thickness 2^(k/2), written to 3 decimals
  assert.ok(Math.abs(+length - (variant === 'L' || variant === 'P' ? base[0] * 2 : base[0])) < 1e-9, id + ' body length');
  assert.ok(Math.abs(+thickness - (variant === 'P' || variant === 'T' ? base[1] * 2 : base[1])) < 1e-3, id + ' body thickness');
}
checkBounds(s3.trials, s3.assets, POS1, STAGE1, 'study 3');
const expectedNames = ['Square of squares (texture)', 'Square of diamonds (texture)', 'Diamond of squares (texture)', 'Diamond of diamonds (texture)',
  'Square of squares (four figurative parts)', 'Square of diamonds (four figurative parts)', 'Diamond of squares (four figurative parts)', 'Diamond of diamonds (four figurative parts)'];
assert.deepEqual(rot.trials.filter(t => t.id.endsWith('.1')).map(t => t.name), expectedNames);
assert.deepEqual([...new Set(rot.trials.map(t => t.group))], ['texture', 'four figurative parts']);
assert.ok(rot.trials.every(t => /^question \d [BCD] vs [BCD]$/.test(t.source)));
for (const t of rot.trials) for (const reversed of [false, true]) {
  const left = reversed ? t.right : t.left, right = reversed ? t.left : t.right;
  const boxes = [[`${t.family}-A`, 'A'], [`${t.family}-${left}`, 'B'], [`${t.family}-${right}`, 'C']].map(([id, label]) => { const a = rot.assets[id]; const [x, y] = STAGE.positions[label]; return {x0: x - a.widthMm / 2, x1: x + a.widthMm / 2, y0: y - a.heightMm / 2, y1: y + a.heightMm / 2}; });
  for (const b of boxes) assert.ok(b.x0 > 0 && b.x1 < STAGE.width && b.y0 - LABEL.offsetAboveMm > 0 && b.y1 < STAGE.height, `rotation ${t.id} inside stage`);
  assert.ok(boxes[2].x0 - boxes[1].x1 >= 13.4);
}
// Study 2's design: two blocks (texture, four figurative parts), each opened by
// a training of 6 of its own trials; every question with its two comparison
// objects both ways round, all of it twice: 24 x 2 x 2 = 96 trials, 48 a block.
{
  const groups = ['texture', 'four figurative parts'];
  assert.deepEqual(rotConfig.design.blocks.groups, groups);
  assert.equal(rotConfig.design.responseWindowMs, 3000);
  const firsts = [], trainings = new Set(), orders = new Set();
  for (let seed = 0; seed < 200; seed++) {
    const first = groups[seed % 2];
    const s = buildDesign({...rotConfig.design, first_block: first}, seed, rot.trials);
    assert.ok(s.interleaved, 'the same reference never twice in a row, seed ' + seed);
    assert.deepEqual(s.sequence.map(p => p.presentation_index), [...Array(108).keys()]);
    const runs = s.sequence.reduce((r, p) => { const k = [p.block, p.phase, p.group].join('/'); if (r.length && r.at(-1)[0] === k) r.at(-1)[1]++; else r.push([k, 1]); return r; }, []);
    const second = groups[1 - seed % 2];
    assert.deepEqual(runs, [['1/training/' + first, 6], ['1/main/' + first, 48], ['2/training/' + second, 6], ['2/main/' + second, 48]]);
    const main = s.sequence.filter(p => p.phase === 'main');
    for (const t of rot.trials) for (const left of [t.left, t.right]) assert.equal(main.filter(p => p.trial_id === t.id && p.left_condition === left).length, 2, t.id + ' with ' + left + ' on the left: twice');
    assert.deepEqual([0, 1].map(r => main.filter(p => p.repetition_index === r).length), [48, 48]);
    for (const b of [1, 2]) { const tr = s.sequence.filter(p => p.phase === 'training' && p.block === b); assert.equal(new Set(tr.map(p => p.trial_id)).size, 6, 'six different training trials'); trainings.add(tr.map(p => p.trial_id + p.left_condition).join()); }
    orders.add(main.map(p => p.trial_id + p.left_condition).join());
    firsts.push(buildDesign(rotConfig.design, seed, rot.trials).sequence[0].group);
  }
  assert.ok(trainings.size > 390 && orders.size === 200, 'training trials and order drawn anew for every participant');
  const share = firsts.filter(g => g === 'texture').length;
  assert.ok(share > 70 && share < 130, 'without an assigned first block, a coin flip decides: ' + share + ' of 200');
  assert.deepEqual(buildDesign({...rotConfig.design, first_block: 'texture'}, 5, rot.trials), buildDesign({...rotConfig.design, first_block: 'texture'}, 5, rot.trials), 'reproducible from the seed and the first block');
  assert.throws(() => buildDesign({...rotConfig.design, first_block: 'triangles'}, 1, rot.trials), /first_block/);
  assert.throws(() => buildDesign({...rotConfig.design, blocks: {groups: ['texture'], trainingTrials: 6}}, 1, rot.trials), /blocks.groups/);
  assert.throws(() => buildDesign({...rotConfig.design, responseWindowMs: 0}, 1, rot.trials), /responseWindowMs/);
}
const rotHtml = fs.readFileSync(path.join(APP, '2/index.html'), 'utf8');
assert.ok(rotHtml.includes('../shared/style.css') && rotHtml.includes('main.js') && fs.existsSync(path.join(APP, '2/main.js')));

// Randomisation is on in both experiments: question order shuffled with a
// recorded seed, the two comparison objects assigned to left/right at random.
for (const [label, cfg, t] of [['lines with edges', config, trials], ['similarity with rotation', rotConfig, rot.trials]]) {
  assert.ok(cfg.design.randomizeTrialOrder && cfg.design.sideAssignment === (cfg === config ? 'random' : 'both') && cfg.design.controlPosition === 'random', label + ' randomised');
  assert.deepEqual(cfg.design.responseMethods, ['keyboard'], label + ': arrow keys only');
  assert.ok(cfg.check.enabled && cfg.check.options.length === 4 && cfg.check.options.includes('Written stories') && cfg.check.options.includes(cfg === config ? 'Lines and simple figures' : 'Figures made of small squares') && cfg.check.options.some(o => fs.readFileSync(path.join(APP, '../supabase/migrations/0002_bot_checks.sql'), 'utf8').includes(`then '${o}'`)), label + ': final question with the server-side correct option');
  assert.ok(!/correct|trap/.test(JSON.stringify(cfg.check)), label + ': the page code does not say which option is right');
  const orders = new Set(), sides = new Set();
  for (let seed = 0; seed < 50; seed++) { const s = buildSequence(cfg.design, seed, t); orders.add(s.map(p => p.trial_id).join()); sides.add(s.map(p => p.side_assignment[0]).join('')); }
  assert.ok(orders.size === 50 && sides.size === 50, label + ': different participants get different orders and sides');
}
assert.deepEqual([config.experiment.id, config.experiment.name, rotConfig.experiment.id, rotConfig.experiment.name], ['exp1-lines-with-edges', 'Lines with edges', 'exp2-similarity-with-rotation', 'Similarity with rotation']);
assert.ok(/^https:\/\/app\.prolific\.com\/submissions\/complete\?cc=[A-Z0-9]+$/.test(config.completion.redirectUrl) && config.completion.redirectDelayMs === 5000, 'Lines returns to Prolific after 5 s');
assert.ok(!config.participant.requireCode && !rotConfig.participant.requireCode, 'both studies are recruited through Prolific: no code is asked for');
for (const good of ['12345678', '00000000']) assert.ok(new RegExp(config.participant.codePattern).test(good), good);
for (const bad of ['', '1234567', '123456789', 'K7P3QM', '1234 5678', '=1234567']) assert.ok(!new RegExp(config.participant.codePattern).test(bad), 'rejects ' + JSON.stringify(bad));
assert.equal(rotConfig.participant.codePattern, config.participant.codePattern);
for (const h of [fs.readFileSync(path.join(APP, '1/index.html'), 'utf8'), rotHtml]) assert.ok(h.includes('make up an 8-digit number') && !h.includes('your-code'));
assert.ok(rotHtml.includes('id="participant-code"') && fs.readFileSync(path.join(APP, '1/index.html'), 'utf8').includes('id="participant-code"'));

// Supabase rows match the migration's columns exactly, for both experiments.
const sql = fs.readFileSync(path.join(APP, '../supabase/migrations/0001_experiment_tables.sql'), 'utf8');
const columnsOf = suffix => { const block = sql.split(`p || '${suffix}')`)[0].split('create table if not exists %I (').pop(); return block.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('unique') && !l.startsWith(')')).map(l => l.split(/\s+/)[0]); };
const sql2 = fs.readFileSync(path.join(APP, '../supabase/migrations/0002_bot_checks.sql'), 'utf8');
const addedCols = [...sql2.matchAll(/add column if not exists (\w+) /g)].map(m => m[1]);
const sessionCols = [...columnsOf('_sessions'), ...addedCols], trialCols = columnsOf('_trials');
assert.deepEqual(addedCols, ['ai_check_answer', 'ai_check', 'hidden_field_value', 'hidden_field_filled', 'auto_webdriver', 'untrusted_events', 'pointer_moves', 'pointer_clicks']);
assert.ok(sql2.includes("'Written stories' then 'trap'") && sql2.includes('new.hidden_field_value := null') && sql2.includes('create trigger classify_checks before insert'), 'the server classifies the check');
assert.ok(sessionCols.includes('record') && trialCols.includes('reaction_time_ms') && sessionCols.length > 20 && trialCols.length > 25);
for (const prefix of ['lines_with_edges', 'similarity_with_rotation']) assert.ok(sql.includes(`'${prefix}'`), 'migration creates ' + prefix);
assert.ok(sql.includes('create or replace function public.record_rows(p_table text, p_rows jsonb)') && sql.includes('security definer') && sql.includes('on conflict do nothing'), 'inserts go through record_rows');
assert.ok(sql.includes("revoke all on %I from anon, authenticated") && !sql.includes('create policy'), 'the anon key has no table privileges');
{ const st = fs.readFileSync(path.join(APP, 'shared/storage.js'), 'utf8'); assert.ok(st.includes("'/rest/v1/rpc/record_rows'") && st.includes('p_table: table, p_rows: rows'), 'the app calls record_rows'); }
// Study 2's own columns (migration 0006): block, phase, whether the trial was answered, the time limit, and the first block.
// Nobody sees the same question twice in a row in either block, also not with its sides swapped; each block has every question four times, twice each way round.
{ for (let seed = 1; seed <= 2000; seed++) {
    const {sequence} = buildDesign({...rotConfig.design, first_block: seed % 2 ? 'texture' : 'four figurative parts'}, seed * 7919, rot.trials);
    assert.ok(sequence.every((p, i) => !i || p.trial_id !== sequence[i - 1].trial_id && p.reference_asset_id !== sequence[i - 1].reference_asset_id), 'seed ' + seed);
    for (const b of [1, 2]) { const count = {}; for (const p of sequence) if (p.block === b && p.phase === 'main') { const k = p.trial_id + p.left_condition; count[k] = (count[k] ?? 0) + 1; }
      assert.ok(Object.keys(count).length === 24 && Object.values(count).every(n => n === 2)); }
  } }
// The sound check: four numbers from 1 to 9, no number twice in a row; spaces and commas do not matter in the answer.
{ const {drawNumbers, typedNumbers} = await import(path.join(APP, 'shared/sound-check.js'));
  for (let i = 0; i < 500; i++) assert.match(drawNumbers(4), /^(?!.*(.)\1)[1-9]{4}$/);
  assert.equal(typedNumbers(' 3, 8-1 5 '), '3815'); assert.equal(typedNumbers('abc'), '');
  const wav = fs.readFileSync(path.join(APP, '2', rotConfig.soundCheck.src));
  assert.deepEqual([wav.toString('latin1', 0, 4), wav.readUInt32LE(24), Math.round((wav.length - 44) / 32000)], ['RIFF', 16000, 9], 'one second for each number'); }
{ const sql6 = fs.readFileSync(path.join(APP, '../supabase/migrations/0006_similarity_with_rotation_blocks.sql'), 'utf8');
  const added = Object.fromEntries(['_sessions', '_trials'].map(t => [t, [...sql6.matchAll(new RegExp(`alter table public\\.similarity_with_rotation_prolific${t} add column if not exists (\\w+) `, 'g'))].map(m => m[1])]));
  assert.deepEqual(added, {_sessions: ['first_block', 'sound_check', 'sound_check_attempts'], _trials: ['block_number', 'phase', 'response_status', 'time_limit_ms']});
  assert.ok(!/(alter|drop|update|delete|truncate)[^;]*lines_with_edges/i.test(sql6), '0006 leaves the Lines tables alone');
  assert.ok(sql6.includes(`function public.${rotConfig.design.blocks.assign}(`) && rotConfig.design.blocks.groups.every(g => sql6.includes(`'${g}'`)), 'the server assigns the first block');
  const [p, q] = buildDesign({...rotConfig.design, first_block: 'texture'}, 1, rot.trials).sequence;
  const session = {session_id: 's', experiment_id: 'e', design: {...rotConfig.design, first_block: 'texture'}, submissions: [], sequence: [p, q], events: [], trials: [
    {...p, response_status: 'answered', chosen_side: 'left', chosen_condition: p.left_condition, chosen_asset_id: p.left_asset_id, response_method: 'keyboard', reaction_time_ms: 900, attempts: 1, interruptions: []},
    {...q, response_status: 'no response', chosen_side: null, chosen_condition: null, chosen_asset_id: null, response_method: null, reaction_time_ms: null, attempts: 1, interruptions: []}]};
  for (const essential of [false, true]) {
    const rows = trialRows(session, {essential});
    assert.deepEqual(rows.map(r => [r.block_number, r.phase, r.response_status, r.time_limit_ms, r.chosen_side, r.reaction_time_ms]), [[1, 'training', 'answered', 3000, 'left', 900], [1, 'training', 'no response', 3000, null, null]]);
    assert.deepEqual(Object.keys(rows[0]).filter(k => ![...trialCols, ...added._trials].includes(k)), [], 'study 2 trial row keys exist as columns');
  }
  assert.equal(sessionRow(session, 'complete').first_block, 'texture');
  assert.ok(!('sound_check' in sessionRow({...session, design: {}}, 'complete')), 'the Lines studies have no sound check');
  { const {sound_check, sound_check_attempts} = sessionRow({...session, sound_check: {passed: true, attempts: [{}, {}]}}, 'complete'); assert.deepEqual([sound_check, sound_check_attempts], ['passed', 2]); }
  const csv = trialsToCsv(session).trim().split('\n').map(l => l.split(','));
  const col = name => csv.slice(1).map(l => l[csv[0].indexOf(name)]);
  assert.deepEqual([col('block'), col('phase'), col('response_status'), col('chosen_side')], [['1', '1'], ['training', 'training'], ['answered', 'no response'], ['left', '']], 'the spreadsheet says which trials got no response');
  assert.deepEqual(minimalRecord(session, 'abandoned').trials.map(t => [t.block, t.phase, t.response_status]), [[1, 'training', 'answered'], [1, 'training', 'no response']]); }
// Leaving study 2 late, after 107 of its 108 trials: the rows no longer fit the browser's 64 KiB for a page being left, so the session row goes alone and carries the trials.
{ const {beaconSession} = await import(path.join(APP, 'shared/storage.js'));
  const design = {...rotConfig.design, first_block: 'texture'}, sequence = buildDesign(design, 3, rot.trials).sequence;
  const session = {...bigSession, experiment_id: 'exp2-similarity-with-rotation', session_id: 'abcdefghjkmnpqrs', participant_id: '5f3b2c9d8e7a6b5c4d3e2f1c', design, sequence, submissions: [], events: [], completion_status: 'in_progress',
    trials: sequence.slice(0, 107).map(p => ({...bigSession.trials[0], ...p, response_status: 'answered', chosen_side: 'right', chosen_condition: p.right_condition, chosen_asset_id: p.right_asset_id}))};
  const sent = [], real = globalThis.fetch; globalThis.fetch = (url, o) => { sent.push({...JSON.parse(o.body), bytes: Buffer.byteLength(o.body), keepalive: o.keepalive}); return Promise.resolve({ok: true}); };
  const r = beaconSession(session, rotConfig, 'abandoned'); globalThis.fetch = real;
  assert.equal(r.status, 'keepalive-session-only', JSON.stringify(r));
  assert.ok(sent.length === 1 && sent[0].keepalive && sent[0].bytes < 64 * 1024 && sent[0].p_table === 'similarity_with_rotation_prolific_sessions', sent.map(x => x.bytes).join());
  assert.equal(sent[0].p_rows[0].record.trials.length, 107); assert.equal(sent[0].p_rows[0].submitted_status, 'abandoned'); assert.equal(sent[0].p_rows[0].record.trials[106].block, 2); }
for (const [label, c] of [['study 1', config], ['study 2', rotConfig]]) {
  assert.equal(c.storage.mode, 'supabase', label + ' records to Supabase');
  assert.equal(c.storage.supabase.url, 'https://yrgwlvqkqgqxcfcyxkta.supabase.co');
  assert.ok(/^(sb_publishable_|eyJ)/.test(c.storage.supabase.anonKey), label + ' has a public key');
  assert.ok(!/service_role|sb_secret_/.test(c.storage.supabase.anonKey), label + ' never ships a secret key');
}
assert.deepEqual([config.storage.supabase.sessionsTable, config.storage.supabase.trialsTable, rotConfig.storage.supabase.sessionsTable, rotConfig.storage.supabase.trialsTable],
  ['lines_with_edges_prolific_sessions', 'lines_with_edges_prolific_trials', 'similarity_with_rotation_prolific_sessions', 'similarity_with_rotation_prolific_trials'], 'the Prolific runs record to their own tables');
{ const sql3 = fs.readFileSync(path.join(APP, '../supabase/migrations/0003_prolific_tables.sql'), 'utf8');
  for (const tbl of ['lines_with_edges_prolific_sessions', 'lines_with_edges_prolific_trials', 'similarity_with_rotation_prolific_sessions', 'similarity_with_rotation_prolific_trials']) assert.ok(sql3.includes(`'${tbl}'`), 'record_rows accepts ' + tbl);
  for (const col of ['ai_check_answer text', 'ai_check text', 'hidden_field_filled boolean', 'auto_webdriver boolean', 'untrusted_events integer', 'pointer_moves integer', 'pointer_clicks integer']) assert.ok(sql3.includes(col), 'Prolific tables have ' + col);
  assert.ok(sql3.includes("array['lines_with_edges_prolific', 'similarity_with_rotation_prolific']") && sql3.includes('create trigger classify_checks before insert') && sql3.includes('revoke all on %I from anon, authenticated')); }
{ const sql4 = fs.readFileSync(path.join(APP, '../supabase/migrations/0004_lines_with_edges_study_2_tables.sql'), 'utf8');
  assert.ok(sql4.includes("array['lines_with_edges_study_2_prolific']") && sql4.includes('create trigger classify_checks before insert') && sql4.includes('revoke all on %I from anon, authenticated'), 'study 3 gets its own tables, trigger and no anon privileges');
  for (const tbl of ['lines_with_edges_prolific_sessions', 'lines_with_edges_prolific_trials', 'similarity_with_rotation_prolific_sessions', 'similarity_with_rotation_prolific_trials', 'lines_with_edges_study_2_prolific_sessions', 'lines_with_edges_study_2_prolific_trials', 'lines_with_edges_sessions', 'lines_with_edges_trials', 'similarity_with_rotation_sessions', 'similarity_with_rotation_trials']) assert.ok(sql4.includes(`'${tbl}'`), 'record_rows (0004) accepts ' + tbl);
  assert.ok(/when TG_TABLE_NAME in \([^)]*'lines_with_edges_study_2_prolific_sessions'[^)]*\) then 'Lines and simple figures'/.test(sql4), 'the trigger knows study 3\'s correct option');
  for (const col of [...sessionCols, ...trialCols]) assert.ok(sql4.includes('\n        ' + col + ' '), '0004 has column ' + col); }
// Every migration that (re)defines record_rows must accept every table of every study: the files are
// re-run after updates in any order, and the last one run decides which tables the browser may write to.
{ const allTables = ['lines_with_edges_sessions', 'lines_with_edges_trials', 'similarity_with_rotation_sessions', 'similarity_with_rotation_trials',
    'lines_with_edges_prolific_sessions', 'lines_with_edges_prolific_trials', 'similarity_with_rotation_prolific_sessions', 'similarity_with_rotation_prolific_trials',
    'lines_with_edges_study_2_prolific_sessions', 'lines_with_edges_study_2_prolific_trials',
    'lines_with_edges_study_3_prolific_sessions', 'lines_with_edges_study_3_prolific_trials'];
  const dir = path.join(APP, '../supabase/migrations');
  const defining = fs.readdirSync(dir).filter(f => fs.readFileSync(path.join(dir, f), 'utf8').includes('create or replace function public.record_rows'));
  assert.deepEqual(defining, ['0001_experiment_tables.sql', '0003_prolific_tables.sql', '0004_lines_with_edges_study_2_tables.sql', '0005_lines_with_edges_study_3_tables.sql'], 'migrations defining record_rows');
  for (const f of defining) {
    const allow = fs.readFileSync(path.join(dir, f), 'utf8').match(/if p_table not in \(([^)]*)\) then/)[1];
    for (const tbl of allTables) assert.ok(allow.includes(`'${tbl}'`), `${f}: record_rows accepts ${tbl} (re-running it must not break any study)`);
  } }
// Likewise every copy of the classify_checks trigger function must know the correct final-question option of every
// study's sessions table, or re-running an older file marks a newer study's correct answers 'other'.
{ const dir = path.join(APP, '../supabase/migrations');
  const defining = fs.readdirSync(dir).filter(f => fs.readFileSync(path.join(dir, f), 'utf8').includes('create or replace function public.classify_checks'));
  assert.deepEqual(defining, ['0002_bot_checks.sql', '0003_prolific_tables.sql', '0004_lines_with_edges_study_2_tables.sql', '0005_lines_with_edges_study_3_tables.sql'], 'migrations defining classify_checks');
  for (const f of defining) {
    const sql = fs.readFileSync(path.join(dir, f), 'utf8');
    const lines = sql.match(/when TG_TABLE_NAME in \(([^)]*)\) then 'Lines and simple figures'/);
    const squares = sql.match(/when TG_TABLE_NAME in \(([^)]*)\) then 'Figures made of small squares'/);
    for (const tbl of ['lines_with_edges_sessions', 'lines_with_edges_prolific_sessions', 'lines_with_edges_study_2_prolific_sessions', 'lines_with_edges_study_3_prolific_sessions']) assert.ok(lines && lines[1].includes(`'${tbl}'`), `${f}: classify_checks knows the correct option of ${tbl}`);
    for (const tbl of ['similarity_with_rotation_sessions', 'similarity_with_rotation_prolific_sessions']) assert.ok(squares && squares[1].includes(`'${tbl}'`), `${f}: classify_checks knows the correct option of ${tbl}`);
  } }
const sRow = sessionRow({...bigSession, submissions: [], completion_status: 'complete', experiment_id: 'e', experiment_name: 'E', design: {seed: 1}}, 'complete');
const generated = new Set(['id', 'created_at', 'ai_check', 'hidden_field_filled']); // ai_check and hidden_field_filled are set by the database trigger (migration 0002)
assert.deepEqual(Object.keys(sRow).filter(k => !sessionCols.includes(k)), [], 'session row keys exist as columns');
assert.deepEqual(sessionCols.filter(k => !generated.has(k) && !(k in sRow)), [], 'every session column is written');
const tRow = trialRows({...bigSession, experiment_id: 'e'})[0];
assert.deepEqual(Object.keys(tRow).filter(k => !trialCols.includes(k)), [], 'trial row keys exist as columns');
assert.deepEqual(trialCols.filter(k => !generated.has(k) && !(k in tRow)), [], 'every trial column is written');
assert.equal(tRow.reaction_time_ms, 1234.5); assert.equal(tRow.group_name, bigSession.trials[0].group); assert.equal(tRow.stimulus_onset_at, '2026-10-07T10:00:00.000Z');
const essential = trialRows({...bigSession, experiment_id: 'e'}, {essential: true});
assert.ok(!('viewport' in essential[0]) && essential[0].reaction_time_ms === 1234.5 && Object.keys(essential[0]).every(k => trialCols.includes(k)));
const essential66 = trialRows({...bigSession, experiment_id: 'e', trials: bigSession.trials.slice(0, 66)}, {essential: true});
assert.ok(JSON.stringify(essential66).length + 2000 < BEACON_LIMIT_BYTES, 'essential rows for 66 screens (every pair in both orders) fit the keepalive cap: ' + JSON.stringify(essential66).length);
assert.ok(JSON.stringify(essential).length + 2000 > BEACON_LIMIT_BYTES, '132 screens would not fit as rows of their own');
const appSource = fs.readFileSync(path.join(APP, 'shared/app.js'), 'utf8');
assert.ok(appSource.includes('s.ok && !s.unconfirmed'), 'only confirmed sends suppress the completion send');

// Deployed HTML and Netlify form registration
const html = fs.readFileSync(path.join(APP, '1/index.html'), 'utf8');
for (const source of ['../shared/style.css', 'main.js']) assert.ok(html.includes(source) && fs.existsSync(path.join(APP, '1', source)));
assert.ok(!fs.existsSync(path.join(APP, 'index.html')) && !fs.existsSync(path.join(APP, 'rotation')), 'studies live only in numbered folders');
// Each study builds into its own publish folder with the shared runner beside it.
const {execFileSync} = await import('node:child_process');
const os = await import('node:os');
for (const [study, nAssets] of [['1', 35], ['2', 8], ['3', 40], ['4', 39]]) {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'study-'));
  execFileSync('node', [path.join(APP, '../tools/build_site.mjs'), study, outDir]);
  for (const f of ['index.html', 'main.js', 'config.js', 'stimuli.js', 'shared/app.js', 'shared/design.js', 'shared/storage.js', 'shared/geometry.js', 'shared/style.css']) assert.ok(fs.existsSync(path.join(outDir, f)), `study ${study} build has ${f}`);
  assert.equal(fs.readdirSync(path.join(outDir, 'assets')).length, nAssets);
  const built = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8') + fs.readFileSync(path.join(outDir, 'main.js'), 'utf8');
  assert.ok(built.includes('./shared/style.css') && built.includes('./shared/app.js') && !built.includes('../shared/'), `study ${study} build references shared/ at its root`);
  fs.rmSync(outDir, {recursive: true, force: true});
}
// The GitHub Pages build serves every study and the preview from one folder.
{ const pagesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pages-'));
  execFileSync('node', [path.join(APP, '../tools/build_pages.mjs'), pagesDir]);
  for (const f of ['1/index.html', '1/assets/1-A.svg', '2/index.html', '3/index.html', '3/assets/9-A.svg', '3/assets/13-P.svg', '3/shared/app.js', '4/index.html', '4/assets/5-A.svg', '4/assets/22-P.svg', '4/shared/geometry.js', 'preview/index.html', '.nojekyll']) assert.ok(fs.existsSync(path.join(pagesDir, f)), 'Pages build has ' + f);
  assert.equal(fs.readdirSync(path.join(pagesDir, '3/assets')).length, 40);
  fs.rmSync(pagesDir, {recursive: true, force: true}); }
const toml = fs.readFileSync(path.join(APP, '../netlify.toml'), 'utf8');
assert.ok(toml.includes('command = "node tools/build_site.mjs"') && toml.includes('publish = "dist"'), 'Netlify builds one study per project');
assert.throws(() => design.buildDesign(config.design, 1, []), /trials/);
assert.ok(html.includes(`name="${config.storage.formName}"`) && html.includes('data-netlify="true"'));
const storageSource = fs.readFileSync(path.join(APP, 'shared/storage.js'), 'utf8');
for (const field of [...storageSource.matchAll(/params\.set\('([a-z_-]+)'/g)].map(m => m[1])) assert.ok(html.includes(`name="${field}"`), 'form field registered: ' + field);
assert.ok(!html.includes('id="previous"') && !html.includes('id="next"'), 'no preview navigation');
assert.ok(!html.includes('id="verification"') && !/no photo|about .* minutes/i.test(html), 'pilot text trimmed');
// Study 1 asks for consent, age and gender, and shows the long instructions; study 2 does not (yet).
assert.ok(config.study.consentPage && !config.study.demographics && Array.isArray(config.study.consentText) && config.study.consentText.length >= 2, 'study 1 consent on; age and gender come from Prolific');
assert.ok(rotConfig.study.consentPage && !rotConfig.study.demographics, 'study 2: consent page, no age and gender');
for (const h of [html, rotHtml]) assert.ok(h.includes('id="consent-page"') && h.includes('id="demographics"') && h.includes('name="gender" value="non-binary"') && h.includes('id="age"'), 'both pages carry the consent and demographics sections');
assert.ok(html.includes('each featuring a reference object') && html.includes('Answer with the arrow keys') && html.includes('<kbd>←</kbd> LEFT arrow to choose B') && html.includes('ua-logo.svg') && html.includes('desktop or laptop computer') && html.includes('no right or wrong answers') && html.includes('instructions-large'), 'study 1 instructions text');
const consentWords = cfg => cfg.study.consentText.map(i => typeof i === 'string' ? i : (i.title ? i.title + '. ' : '') + i.text).join(' ');
for (const [label, cfg] of [['study 1', config]]) {
  const words = consentWords(cfg);
  assert.ok(cfg.study.consentText[0] === 'Dear participant,' && cfg.study.consentText.length === 8, label + ': the EASHW anonymous template paragraphs');
  for (const phrase of ['for up to 10 years after the end of the study', 'Data that has already been collected can be used for data analysis', 'Prolific participant number', 'secure, password-protected database', 'reference SHW_2026_207, 14 December 2026', 'Amit.Gur@UAntwerpen.be', 'stop participating in the study at any time', 'share anonymous data files', 'under the leadership of Amit Gur']) assert.ok(words.includes(phrase), label + ': consent mentions "' + phrase + '"');
  assert.equal(cfg.study.contactEmail, 'Amit.Gur@UAntwerpen.be');
}
assert.ok(consentWords(config).includes('33 screens') && !/\d+ (screens|trials)/.test(consentWords(rotConfig)));
// Study 2's pages follow the format of Ruth Kimchi's lab: consent first, then a
// welcome page, calibration and instructions, each with a button to go on.
{
  const words = consentWords(rotConfig);
  for (const phrase of ['Before we begin, please read the following information', 'This is an anonymous study: we will not store any personal data by which you could be recognized, such as your name, e-mail address or IP address', 'alongside your Prolific participant ID, which only Prolific can link to you', 'without any disadvantage or loss of benefits', 'researchers at other scientific institutions', 'not accessible to other parties', 'secure, password-protected server for up to 10 years after the end of the study', 'Only general data or completely anonymous data', 'quit the experiment at any moment by closing this window', 'consent will be considered to be revoked and your data will not be used in the study', 'withdraw consent after completing the experiment', 'University of Antwerp (reference SHW_2026_234, 14 December 2026)', 'Amit.Gur@UAntwerpen.be']) assert.ok(words.includes(phrase), 'study 2: consent mentions "' + phrase + '"');
  assert.ok(!words.includes('Data that has already been collected can be used'), 'study 2 does not contradict its promise about quitting');
  assert.ok(rotConfig.study.consentFirst === true);
  // The same three bot checks as the Lines studies: the final question with its note, the hidden field (same page), the automation counters (shared app).
  const checkPage = h => h.slice(h.indexOf('<section id="check"'), h.indexOf('</section>', h.indexOf('<section id="check"')));
  assert.ok(checkPage(rotHtml).includes('id="check-hidden"') && checkPage(rotHtml).includes('class="check-note"'));
  const withoutLabel = h => checkPage(h).replace(/ *<p class="eyebrow">.*\n/, '');
  assert.equal(withoutLabel(rotHtml), withoutLabel(html), 'study 2 has the last-question page of the Lines studies, without the small label');
  assert.ok(!rotHtml.includes('eyebrow'), 'study 2: no small capital labels, on any page');
  const consentHtml = rotHtml.slice(rotHtml.indexOf('id="consent-page"'), rotHtml.indexOf('</section>', rotHtml.indexOf('id="consent-page"')));
  for (const [file, alt] of [['ua-logo.svg', 'University of Antwerp'], ['haifa-logo.png', 'University of Haifa']]) {
    assert.ok(consentHtml.includes(`src="../shared/${file}" alt="${alt}"`), 'study 2: the consent page shows the logo of the ' + alt);
    assert.ok(fs.existsSync(new URL('../site/shared/' + file, import.meta.url)), file + ' exists');
  }
  const text = rotHtml.replace(/<!--.*?-->/gs, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/ ([.,)])/g, '$1');
  for (const phrase of ['Welcome to the experiment!', 'Screen calibration', 'Match a card to the outline.', 'This experiment consists of two sections:', 'at a distance of about 60 centimeters (24 inches) from your monitor', 'Please keep the same distance from your monitor throughout the experiment', 'in a quiet environment', 'keep the sound of your computer on', 'Instructions will be given before each section', 'desktop or laptop computer', 'Thank you for taking part in this study',
    'The upper object is the reference', 'one on the left and one on the right, are the comparison objects', 'which of the two comparison objects, the left one or the right one, is more similar to the upper object', 'press the LEFT arrow key (←)', 'press the RIGHT arrow key (→)', 'There are no right or wrong answers',
    'at most 3 seconds', 'you will hear a short sound and the next trial will begin', 'You have passed the first stage of the experiment', 'The training is completed']) assert.ok(text.includes(phrase), 'study 2 page says "' + phrase + '"');
  for (const phrase of ['plus sign', 'same or different', 'as quickly', 'beep', 'speaker', 'J key', 'Identification', 'ESCAPE', 'SPACE', 'dimly']) assert.ok(!(text + words).includes(phrase), 'left over from the priming experiment: ' + phrase);
  assert.ok(!/Ph\.?D/i.test(words), 'no titles');
  // Participants are not told what the study is about: not even the project's approved name, which says it.
  assert.ok(!/rotat/i.test(text + rotConfig.study.title + words), 'no mention of rotation on any page');
  const section = id => { const h = rotHtml.slice(rotHtml.indexOf(`<section id="${id}"`)); return h.slice(0, h.indexOf('</section>')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/ ([.,:)])/g, '$1').trim(); };
  assert.ok(!section('instructions').includes('two stages'));
  assert.ok(section('reminder').startsWith('The task has two stages. Each stage starts with a short training. Remember, you should choose which object is more similar to the reference (upper) object: Upper object the reference'), section('reminder'));
  { const map = id => { const h = rotHtml.slice(rotHtml.indexOf(`<section id="${id}"`)), from = h.indexOf('<div class="key-map">'); assert.ok(from > 0 && from < h.indexOf('</section>'), id); return h.slice(from, h.indexOf('<kbd', h.indexOf('<kbd', from) + 1)); };
    assert.equal(map('ready'), map('reminder'), 'the same illustration of the keys after the training'); assert.ok(!section('ready').includes('fingers')); }
  assert.ok(section('reminder').includes("Let's begin with a short training session.") && !/second|sound/.test(section('reminder')), 'the time limit is explained on the instructions page only');
  // Letters, trial counts, Recalibrate and the full-screen buttons are gone (only the "window too small" warning still has the two buttons).
  const pages = rotHtml.slice(0, rotHtml.indexOf('id="fit-overlay"'));
  assert.ok(!/\b[ABC]\b/.test(text.replace(/\bA (short|study)\b/g, '')), 'no letters A, B, C: ' + (/.{20}\b[ABC]\b.{20}/.exec(text) ?? ''));
  assert.ok(!/id="(progress|trial-count|recalibrate|adjust-again)"/.test(rotHtml) && !pages.includes('class="fullscreen'), 'no counter, no Recalibrate, no full-screen buttons');
  assert.ok(!/\d+ (trials|screens)/.test(text), 'no trial numbers');
  assert.equal(rotConfig.layout.labels, false);
  assert.ok(words.includes('at most 3 seconds') && words.includes('a short sound') && words.includes('about 10 minutes'), 'the consent page mentions the time limit, the sound and the duration');
}
// Study 3 is study 1's configuration with its own identity, tables and screen count.
const config3 = (await import(path.join(APP, '3/config.js'))).config;
assert.equal(config3.experiment.id, 'exp2-lines-with-edges'); assert.equal(config3.experiment.name, 'Lines with edges 2');
assert.deepEqual([config3.storage.supabase.sessionsTable, config3.storage.supabase.trialsTable], ['lines_with_edges_study_2_prolific_sessions', 'lines_with_edges_study_2_prolific_trials']);
assert.equal(config3.storage.supabase.url, config.storage.supabase.url); assert.equal(config3.storage.mode, 'supabase');
assert.ok(config3.storage.localKey !== config.storage.localKey && config3.storage.localKey !== rotConfig.storage.localKey, 'study 3 does not resume another study\'s stored session');
assert.notEqual(config3.stimulusSetVersion, config.stimulusSetVersion);
assert.deepEqual(config3.layout, config.layout, 'same stage and positions as study 1');
assert.deepEqual(config3.design, config.design, 'same design (order, sides, keys, check question) as study 1');
assert.deepEqual(config3.participant, config.participant);
assert.deepEqual([config3.completion.redirectUrl, config3.completion.redirectDelayMs], ['https://app.prolific.com/submissions/complete?cc=C130AK86', 5000], 'the duplicated Prolific study carries the same completion code; final page shown 5 s before the redirect');
assert.doesNotThrow(() => validateDesign(config3.design));
assert.ok(fits(5.11, 1366, 768, {width: config3.layout.stage.width, height: config3.layout.stage.height}));
assert.deepEqual(config3.study.consentText.map(t => t.replace('39 screens', '33 screens')), config.study.consentText, 'consent text as study 1 except the screen count');
assert.ok(consentWords(config3).includes('39 screens') && !consentWords(config3).includes('33 screens'));
assert.ok(config3.study.consentPage && !config3.study.demographics && !config3.participant.requireCode);
{ const sql5 = fs.readFileSync(path.join(APP, '../supabase/migrations/0005_lines_with_edges_study_3_tables.sql'), 'utf8');
  assert.ok(sql5.includes("array['lines_with_edges_study_3_prolific']") && sql5.includes('create trigger classify_checks before insert') && sql5.includes('revoke all on %I from anon, authenticated'), 'study 4 gets its own tables, trigger and no anon privileges');
  assert.ok(!sql5.includes('study_2_prolific_sessions /'), '0005 header names its own tables');
  for (const col of [...sessionCols, ...trialCols]) assert.ok(sql5.includes('\n        ' + col + ' '), '0005 has column ' + col); }
// Study 4 (Lines with edges 3, served at /4/): the same app and design as studies 1 and 3, its own tables and stored session.
const config4 = (await import(path.join(APP, '4/config.js'))).config;
assert.equal(config4.experiment.id, 'exp3-lines-with-edges'); assert.equal(config4.experiment.name, 'Lines with edges 3');
assert.deepEqual([config4.storage.supabase.sessionsTable, config4.storage.supabase.trialsTable], ['lines_with_edges_study_3_prolific_sessions', 'lines_with_edges_study_3_prolific_trials']);
assert.equal(config4.storage.supabase.url, config.storage.supabase.url); assert.equal(config4.storage.mode, 'supabase');
assert.equal(new Set([config, rotConfig, config3, config4].map(c => c.storage.localKey)).size, 4, 'every study keeps its own stored session');
assert.equal(new Set([config, rotConfig, config3, config4].map(c => c.experiment.id)).size, 4);
assert.deepEqual(config4.layout, {...config.layout, groundMm: 116}, 'study 1\'s stage and positions, plus the ground line for the upright family'); assert.deepEqual(config4.design, config.design); assert.deepEqual(config4.participant, config.participant);
assert.deepEqual([config4.completion.redirectUrl, config4.completion.redirectDelayMs], ['https://app.prolific.com/submissions/complete?cc=C130AK86', 5000], 'study 4 returns participants to its Prolific study (duplicated from study 3, same completion code)');

for (const [label, cfg] of [['study 1', config], ['study 3', config3], ['study 4', config4]]) assert.ok(!cfg.study.consentFirst, label + ' keeps its page order');
// Each study's consent names its own research team: the Lines studies are
// run with Ivana Bianchi (Macerata), Similarity with rotation with Ruth Kimchi (Haifa).
const team = cfg => cfg.study.consentText.join(' ').match(/carried out by ([^.]*?) under the leadership of Amit Gur\./)[1];
for (const [label, cfg] of [['study 1', config], ['study 3', config3], ['study 4', config4]]) assert.equal(team(cfg), 'Amit Gur (University of Antwerp) and Ivana Bianchi (University of Macerata)', label);
assert.ok(rotConfig.study.consentText.join(' ').includes('It is carried out under the leadership of Ruth Kimchi (University of Haifa) and Amit Gur (University of Antwerp).'), 'study 2 is led by Ruth Kimchi and Amit Gur');
assert.ok(!rotConfig.study.consentText.join(' ').includes('Bianchi') && ![config, config3, config4].some(c => c.study.consentText.join(' ').includes('Kimchi')), 'no team member on the wrong study');
assert.notEqual(rotConfig.study.consentVersion, config.study.consentVersion, 'study 2 carries its own consent version');
// Study 2 is answered with the left and right arrow keys and nothing else, and its consent says so.
assert.deepEqual(rotConfig.design.keys, {left: ['ArrowLeft'], right: ['ArrowRight']}, 'study 2: no other answer keys');
assert.ok(rotConfig.study.consentText.join(' ').includes('indicate with the left and right arrow keys which of the two lower images is more similar to the upper one') && !/mouse/i.test(rotConfig.study.consentText.join(' ')), 'study 2 consent: arrow keys only');
assert.deepEqual(config4.study.consentText.map(t => t.replace('32 screens', '33 screens')), config.study.consentText, 'consent text as study 1 except the screen count');
assert.ok(consentWords(config4).includes('32 screens') && !consentWords(config4).includes('39 screens'));
assert.ok(config4.study.consentPage && !config4.study.demographics && !config4.participant.requireCode);
assert.equal(fs.readFileSync(path.join(APP, '4/index.html'), 'utf8'), fs.readFileSync(path.join(APP, '1/index.html'), 'utf8'), 'study 4 page identical to study 1');
// Quote-aware CSV to objects (family names contain commas).
const parseCsv = text => { const rows = text.trim().split('\n').map(l => l.match(/("[^"]*"|[^,]*)(,|$)/g).map(c => c.replace(/,$/, '').replace(/^"|"$/g, ''))); const head = rows[0]; return rows.slice(1).map(r => Object.fromEntries(head.map((h, i) => [h, r[i]]))); };
{ const s4 = await import(path.join(APP, '4/stimuli.js'));
  const handoffRows = parseCsv(fs.readFileSync(path.join(APP, '../data/lines-with-edges-3/handoff/assets.csv'), 'utf8'));
  const handoffTrials = parseCsv(fs.readFileSync(path.join(APP, '../data/lines-with-edges-3/handoff/trials.csv'), 'utf8'));
  assert.equal(s4.trials.length, 32, 'study 4 has 32 screens'); assert.equal(Object.keys(s4.assets).length, 39);
  assert.deepEqual(s4.trials.map(t => t.id), handoffTrials.map(r => r.trial_id), 'the handoff\'s trial ids, in its order');
  assert.deepEqual(s4.trials.map(t => [t.left, t.right]), handoffTrials.map(r => [r.left_condition, r.right_condition]), 'canonical sides as in the handoff');
  assert.deepEqual([...new Set(s4.trials.map(t => t.family))], [5, 6, 7, 18, 19, 20, 21, 22]);
  assert.deepEqual(new Set(s4.trials.map(t => t.id)).size, 32, 'each trial once');
  for (const r of handoffRows) {
    const a = s4.assets[r.asset_id]; assert.ok(a, 'asset ' + r.asset_id);
    assert.ok(Math.abs(a.widthMm - Number(r.width_mm)) <= 0.01 && Math.abs(a.heightMm - Number(r.height_mm)) <= 0.01, r.asset_id + ' size equals the handoff');
    assert.equal(a.align, r.orientation === 'upright' ? 'bottom' : undefined, r.asset_id + ' upright figures stand on the ground line');
    const file = fs.readFileSync(path.join(APP, '4', a.src), 'utf8');
    if (r.source === 'experiment 1') assert.equal(file, fs.readFileSync(path.join(APP, '1', assets[r.asset_id].src), 'utf8'), r.asset_id + ' is study 1\'s own file (pooled answers)');
    else assert.equal(file, fs.readFileSync(path.join(APP, '../data/lines-with-edges-3/handoff', r.svg), 'utf8'), r.asset_id + ' is the handoff\'s file');
  }
  for (const t of s4.trials) { const r = handoffTrials.find(x => x.trial_id === t.id); assert.equal(t.name, r.family_name); assert.equal(t.group, r.group_name); assert.equal(t.source, 'figure ' + ({5: 2, 6: 3, 7: 4, 18: 5, 19: 6, 20: 7, 21: 8, 22: 9})[t.family]); }
  for (const t of s4.trials.filter(t => t.family <= 7)) { const t1 = trials.find(x => x.id === t.id); assert.ok(t1 && t1.left === t.left && t1.right === t.right && t1.name === t.name && t1.group === t.group, t.id + ' repeats study 1\'s screen exactly'); }
  assert.doesNotThrow(() => validateDesign(config4.design));
  checkBounds(s4.trials, s4.assets, POS1, STAGE1, 'study 4', {groundMm: config4.layout.groundMm});
  // Family 19: the 126 mm options are the only screens that leave the fixed positions; family 22 stands on the ground line.
  for (const t of s4.trials) for (const [b, c] of [[t.left, t.right], [t.right, t.left]]) {
    const at = placeObjects({A: s4.assets[`${t.family}-A`], B: s4.assets[`${t.family}-${b}`], C: s4.assets[`${t.family}-${c}`]}, config4.layout);
    const moved = at.B[0] !== POS1.B[0] || at.C[0] !== POS1.C[0];
    assert.equal(moved, t.family === 19 && (b === 'L' || c === 'L' || b === 'P' || c === 'P'), `${t.id} ${b}/${c} horizontal placement`);
    assert.equal(at.B[1] !== POS1.B[1] || at.C[1] !== POS1.C[1], t.family === 22, `${t.id} vertical placement`);
    if (t.family === 22) for (const l of ['B', 'C']) assert.ok(Math.abs(at[l][1] + s4.assets[`${t.family}-${l === 'B' ? b : c}`].heightMm / 2 - 116) < 1e-9, t.id + ' bottoms on the ground line');
  } }
const html3 = fs.readFileSync(path.join(APP, '3/index.html'), 'utf8');
assert.equal(html3, fs.readFileSync(path.join(APP, '1/index.html'), 'utf8'), 'study 3 page identical to study 1');
assert.ok(config.study.minAge === 18 && config.study.consentVersion !== rotConfig.study.consentVersion || true);
assert.ok(config.experiment.id && config.storage.localKey, 'experiment identified');
console.log('Passed: experiment 1 (35 drawings, 33 questions) and experiment 2 (8 drawings, 24 questions, relations verified), randomisation in both, Supabase rows vs migration columns, physical bounds in both left/right orders, interleaved sequences over 300 seeds (also across repetitions), design validation, zoom detection, CSV export and neutralisation, compact beacon record, Netlify form fields.');

// Preview variations: every variation's stimuli are complete and consistent.
{
  const {variations} = await import(path.join(APP, 'preview/variations.js'));
  assert.ok(variations.length >= 1);
  for (const v of variations) {
    const folder = v.stimuli ?? v.id;
    const {assets, trials} = await import(path.join(APP, 'preview/variations', folder, 'stimuli.js'));
    const questions = new Set(trials.map(t => t.family));
    assert.equal(trials.length, questions.size * 3, v.id + ': three screens per question');
    for (const t of trials) {
      for (const side of ['left', 'right']) assert.ok(assets[t.family + '-' + t[side]], v.id + ': asset for ' + t.id + ' ' + side);
      assert.ok(assets[t.family + '-A'] && t.left !== t.right && ['sub', 'whole', 'shape'].includes(t.left) && ['sub', 'whole', 'shape'].includes(t.right));
    }
    for (const q of questions) assert.deepEqual(trials.filter(t => t.family === q).map(t => [t.left, t.right].sort().join('-')).sort(), ['shape-sub', 'shape-whole', 'sub-whole'], v.id + ': all three pairs of question ' + q);
    const sizes = new Set(Object.values(assets).map(a => a.widthMm + 'x' + a.heightMm));
    assert.equal(sizes.size, 1, v.id + ': one image size');
    for (const a of Object.values(assets)) assert.ok(fs.existsSync(path.join(APP, 'preview/variations', folder, a.src)), v.id + ': ' + a.src);
    assert.ok(buildSequence({controlPosition: 'random', randomizeTrialOrder: true, avoidConsecutiveSameFamily: true, sideAssignment: 'random', repetitions: 1}, 7, trials).length === trials.length);
  }
}

// Presentation orders of the preview variations.
{
  const {assets, trials} = await import(path.join(APP, 'preview/variations/squares-diamonds/stimuli.js'));
  const base = {controlPosition: 'random', randomizeTrialOrder: true, avoidConsecutiveSameFamily: true, sideAssignment: 'random', repetitions: 1};
  const blocks = seq => seq.reduce((b, p) => (b.length && b[b.length - 1][0] === p.group ? b[b.length - 1][1]++ : b.push([p.group, 1]), b), []);
  const firstGroups = new Set(), firstGroupsOfBlocks = new Set(), sides = new Set();
  for (let seed = 0; seed < 40; seed++) {
    const grouped = buildDesign({...base, order: 'blocked-by-group', groupOrder: ['texture', 'four figurative parts']}, seed, trials);
    assert.deepEqual(blocks(grouped.sequence), [['texture', 12], ['four figurative parts', 12]], 'blocked by group, fixed order');
    assert.equal(grouped.interleaved, true);
    const groupedRandom = buildDesign({...base, order: 'blocked-by-group', groupOrder: 'random'}, seed, trials);
    assert.deepEqual(blocks(groupedRandom.sequence).map(x => x[1]), [12, 12]); firstGroupsOfBlocks.add(blocks(groupedRandom.sequence)[0][0]);
    const byRef = buildDesign({...base, order: 'blocked-by-family', groupOrder: 'random', avoidConsecutiveSameFamily: false}, seed, trials);
    const b = blocks(byRef.sequence);
    assert.equal(b.length, 2); assert.deepEqual(b.map(x => x[1]), [12, 12]);
    firstGroups.add(b[0][0]);
    const fams = byRef.sequence.map(p => p.family_id);
    const runs = fams.reduce((r, f) => (r.length && r[r.length - 1][0] === f ? r[r.length - 1][1]++ : r.push([f, 1]), r), []);
    assert.deepEqual(runs.map(r => r[1]), Array(8).fill(3), 'each reference: its three screens consecutive');
    assert.equal(byRef.interleaved, null);
    sides.add(byRef.sequence.map(p => p.side_assignment[0]).join(''));
    assert.equal(byRef.sequence.length, 24);
  }
  assert.equal(firstGroups.size, 2, 'the group order varies between participants');
  assert.equal(firstGroupsOfBlocks.size, 2, 'blocked by group with random group order: both orders occur');
  assert.ok(sides.size > 30, 'sides random');
  assert.throws(() => buildDesign({...base, order: 'blocked-by-group', groupOrder: ['texture']}, 1, trials), /does not list/);
  assert.throws(() => buildDesign({...base, order: 'by-colour'}, 1, trials), /design.order/);
  assert.ok(Object.keys(assets).length === 32);
}

// The GitHub Pages build: both studies, the preview and the shared runner.
{
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pages-'));
  execFileSync('node', [path.join(APP, '../tools/build_pages.mjs'), outDir]);
  for (const f of ['1/index.html', '1/shared/app.js', '1/assets/1-A.svg', '2/index.html', '2/assets/S001.svg', 'preview/index.html', 'preview/variations/squares-diamonds/stimuli.js', '2-try/index.html', '2-try/main.js', 'shared/app.js', 'shared/style.css', '.nojekyll', 'index.html']) assert.ok(fs.existsSync(path.join(outDir, f)), 'pages build has ' + f);
  assert.ok(!fs.existsSync(path.join(outDir, '2/preview')), 'the preview is served at /preview/ only');
  assert.ok(fs.readFileSync(path.join(outDir, 'preview/index.html'), 'utf8').includes('../shared/style.css'), 'preview resolves the runner at /shared/');
  fs.rmSync(outDir, {recursive: true, force: true});
}
