# Lines with edges 2 (study 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A third study at `site/3/` (served at `/3/`) running the 39 new trials of the researcher's handoff on the shared runner, with stimuli drawn from measurements and verified against the handoff SVGs, its own Supabase tables, docs and tests.

**Architecture:** The existing Python stimulus builder becomes a small module of drawings plus two study definitions; a study argument selects which set to write (`site/1` + `data/`, or `site/3` + `data/lines-with-edges-2/`). The study folder is a copy of study 1 with its own config. Everything else (pages build, PDFs, migration, handoff) gains a third entry where it enumerates studies.

**Tech Stack:** Static ES modules, Python 3 (stdlib, openpyxl optional), Node 22 tests, Playwright (preinstalled), PostgreSQL 16 locally for migration validation, reportlab for the methodology PDF.

**Spec:** `docs/superpowers/specs/2026-12-21-lines-with-edges-2-design.md`

## Global Constraints

- Study 1, study 2 and `site/shared/` behave exactly as before; `node tests/test.mjs` and `node tests/browser-test.mjs` stay green.
- Experiment id `exp2-lines-with-edges`, name `Lines with edges 2`, folder `site/3`, URL `https://amittgur-dev.github.io/2AFC/3/`.
- Tables `lines_with_edges_study_2_prolific_sessions`, `lines_with_edges_study_2_prolific_trials`, view `lines_with_edges_study_2_prolific_latest_sessions`.
- Family ids 9 to 17; names and groups exactly as `data/lines-with-edges-2/handoff/assets.csv`; conditions A/E/L/P/T; 40 assets, 39 trials, trial ids `family.n` in study-1 pair order (plain: L-P, L-T, P-T; edged: E-L, E-P, E-T, L-P, L-T, P-T).
- SVG units are mm, tight bounding boxes, pure black (`#000`) ink, snake eyes white.
- Consent text identical to study 1 except "39 screens"; check question options identical to study 1; redirect URL blank; stage 240 × 120 mm with study 1's positions.
- No secrets in the repository; git author `amittgur-dev <amittgur-dev@users.noreply.github.com>`.

## Review Focus

1. A 13-inch laptop (1366 × 768 at 5.11 px/mm) must still fit the stage: family 13's 80 × 45 mm rectangles and the 72 mm arrows must not overlap each other or the reference. (Task 1 bounds test.)
2. A participant who resumes a stored study-1 session must not be offered study 3's sequence: the `localKey` and versions of study 3 differ from study 1. (Task 2 config test.)
3. Study 3 must never write into study 1's tables, and `record_rows` must accept its tables. (Task 3 migration test + Task 2 browser test.)
4. The pages build must publish `/3/` with its assets at `/3/assets/9-A.svg`, otherwise the live link 404s. (Task 4 test.)
5. The questions PDF and methodology PDF must say 39 screens and show a study-3 trial, or the ethics file contradicts the study. (Task 5 checks.)

---

### Task 1: Stimulus builder for both line studies, verified against the handoff

**Files:**
- Create: `data/lines-with-edges-2/handoff/` (copy of the zip: `README.md`, `assets.csv`, `assets.json`, `trials.csv`, `trials.json`, `Examples_new_trials.pdf`, `stimuli/svg/*.svg`; PNGs omitted, the SVGs are authoritative)
- Modify: `tools/build_lines_stimuli.py` (becomes study-aware: `python3 tools/build_lines_stimuli.py [1|3]`, default both)
- Create: `tools/compare_stimuli.py` (rasterises drawn vs handoff SVGs and reports box and ink differences)
- Create: `site/3/assets/*.svg`, `site/3/stimuli.js`, `data/lines-with-edges-2/{assets.json,trials.json,trials.csv,measurements.csv,families.json,stimuli-notation.csv,comparisons-notation.csv,stimuli-notation.xlsx}`
- Modify: `tools/check_data.py` (checks both data folders), `tests/test.mjs`

**Interfaces:**
- Produces: `site/3/stimuli.js` exporting `assets` (`{"9-A": {src, widthMm, heightMm}, …}`) and `trials` (`[{id:'9.1', family:9, name, group, source:'figure 6', left:'L', right:'P'}, …]`), the same shape as study 1.
- Produces new drawing functions in the builder: `arrow_mid(body, t, head, offset, above)` and `snake_mid(body, t, hw, hh, above)` where `offset` is the arrowhead-centre distance from the midpoint (9 or 18) and `above` the centre height above the axis (0, 10.8 or 21.6); each returns `(svg_text, W, H)`.

- [ ] **Step 1: Copy the handoff into the repo** (`data/lines-with-edges-2/handoff/`, without `stimuli/png`).
- [ ] **Step 2: Write the failing tests** in `tests/test.mjs` (new "experiment 3" block after the study-1 block):

```js
const s3 = await import('../site/3/stimuli.js');
assert.equal(s3.trials.length, 39); assert.equal(Object.keys(s3.assets).length, 40);
assert.deepEqual(s3.trials.filter(t => t.family === 14).map(t => t.left + t.right), ['EL', 'EP', 'ET', 'LP', 'LT', 'PT']);
assert.deepEqual(s3.trials.filter(t => t.family === 9).map(t => t.id), ['9.1', '9.2', '9.3']);
// Sizes from the handoff's assets.csv, to 0.01 mm
for (const row of handoffRows) assert.ok(Math.abs(s3.assets[row.asset_id].widthMm - +row.width_mm) <= 0.01 && Math.abs(s3.assets[row.asset_id].heightMm - +row.height_mm) <= 0.01, row.asset_id);
// Bounds on the study-1 layout: nothing overlaps on any screen in either side order
for (const t of s3.trials) for (const rev of [false, true]) assert.ok(boundsOk(t, rev, config3.layout), t.id);
```
- [ ] **Step 3: Run** `node tests/test.mjs` → FAIL (`site/3/stimuli.js` missing).
- [ ] **Step 4: Restructure the builder.** Keep every existing drawing; add `arrow_mid` and `snake_mid`; add a `STUDIES` dict: `'1'` = today's families and outputs, `'3'` = families 9–17 per the handoff README (plain thickness `2**(k/2)` for k = 4,5,6,7,9; arrow 36 × 0.9 heads 4.5 at ±9 mm, on axis (14) or 10.8 mm above (16); snake 36 × 1.8 head 7.92 × 5.94 centred (15) or 10.8 mm above (17); P doubles everything incl. offsets; E doubles objects only). Family names/groups/figures: `Plain line 1:10` … `Plain line 1:1.77` (`plain line`, figures 6–10), `Double-headed arrow, heads in the middle of the line` / `Snake, head in the middle of the body` (`objects in the middle`, figures 11–12), `Double-headed arrow, heads above the line` / `Snake, head above the body` (`objects above the line`, figures 13–14). Snake head keeps study 1's outline. Output paths come from the study entry. `stimuli.js` header names the study.
- [ ] **Step 5: Run** `python3 tools/build_lines_stimuli.py` → both sets written; `git diff --stat site/1 data/*.csv data/*.json` shows no change to study 1.
- [ ] **Step 6: Write `tools/compare_stimuli.py`**: for each asset id, render the drawn SVG and the handoff SVG with Playwright (or `rsvg-convert`/cairosvg if present) at 20 px/mm onto a white canvas of the larger box, print box differences and the Jaccard overlap of black pixels; exit non-zero if any box differs by > 0.05 mm or any non-snake overlap < 0.98. Run it and record the snake overlaps in the output.
- [ ] **Step 7: Extend `tools/check_data.py`** to loop over `[('site/1/stimuli.js', 'data', 35, 33), ('site/3/stimuli.js', 'data/lines-with-edges-2', 40, 39)]`.
- [ ] **Step 8: Run** `node tests/test.mjs` and `python3 -I tools/check_data.py` → PASS.
- [ ] **Step 9: Commit** builder, assets, data, tests.

### Task 2: The study folder `site/3`

**Files:**
- Create: `site/3/index.html`, `site/3/main.js`, `site/3/config.js` (via `node tools/new_experiment.mjs 3 exp2-lines-with-edges "Lines with edges 2"`, then edits)
- Modify: `tests/test.mjs` (config block), `tests/browser-test.mjs` (study 3 run)

**Interfaces:**
- Consumes: `site/3/stimuli.js` from Task 1.
- Produces: `config` with `experiment.id = 'exp2-lines-with-edges'`, `storage.tables = {sessions: 'lines_with_edges_study_2_prolific_sessions', trials: 'lines_with_edges_study_2_prolific_trials'}`, `layout` equal to study 1's, `study.consentText` as study 1 with `39 screens`, `localKey 'line-similarity:3:session:v1'`, `stimulusSetVersion '2026-12-21-handoff-v1'`, `completion.redirectUrl ''`.

- [ ] **Step 1: Failing tests** in `tests/test.mjs`: `config3.experiment.id === 'exp2-lines-with-edges'`; tables as above; `consentWords(config3).includes('39 screens')` and the rest of the consent text equals study 1's with that substitution; `config3.design.check.options` deep-equal study 1's; `config3.layout` deep-equal study 1's; `config3.storage.localKey !== config.storage.localKey`; `validateDesign(config3.design)` ok; `fits(5.11, 1366, 768, STAGE3)`.
- [ ] **Step 2: Run** → FAIL (no `site/3/config.js`).
- [ ] **Step 3: Scaffold and edit** `site/3` as in Interfaces; `index.html` identical to study 1's (the copy made by the scaffold) — confirm with `diff site/1/index.html site/3/index.html` (empty).
- [ ] **Step 4: Browser test**: add a study-3 run modelled on the study-2 block: consent page, calibration, first trial shows a 9–17 family asset at the right pixel size, answer all 39 with the keyboard, final question, completion; assert the two `record_rows` posts name the `lines_with_edges_study_2_prolific_*` tables and the trial rows carry `experiment_id 'exp2-lines-with-edges'` and 39 rows.
- [ ] **Step 5: Run** `node tests/test.mjs` and `PLAYWRIGHT_MODULE=/opt/node-tools/node_modules/playwright/index.mjs node tests/browser-test.mjs` → PASS.
- [ ] **Step 6: Commit.**

### Task 3: Supabase tables (migration 0004) and handoff tooling

**Files:**
- Create: `supabase/migrations/0004_lines_with_edges_study_2_tables.sql`
- Modify: `supabase/README.md`, `handoff/analysis/README.md`, `handoff/analysis/supabase/pull_supabase.py` (TABLES), `handoff/analysis/supabase/queries.sql` (prefix note), `handoff/analysis/docs/01_experiments_and_design.md`, `handoff/analysis/docs/03_supabase_access.md`, `tools/build_analysis_handoff.py` (copies study 3 stimuli/data), `tests/test.mjs` (session/trial row columns vs migration, as for 0003)

- [ ] **Step 1: Write the migration** as 0003 for the single prefix `lines_with_edges_study_2_prolific`; replace `classify_checks()` adding `lines_with_edges_study_2_prolific_sessions` to the "Lines and simple figures" case; replace `record_rows()` with the 10-table allow-list. Self-contained and re-runnable.
- [ ] **Step 2: Validate locally**: start the PostgreSQL in the scratchpad `pgdir` (port 5499, db `handoff`; re-init if gone), run 0001, 0003, 0004 in order, then insert a session row through `record_rows('lines_with_edges_study_2_prolific_sessions', …)` with `ai_check_answer 'Lines and simple figures'` and check `ai_check = 'correct'`; insert a trial row; `select count(*) from lines_with_edges_study_2_prolific_latest_sessions` = 1.
- [ ] **Step 3: Test** in `tests/test.mjs`: the column names of `sessionRow`/`trialRows` output all appear in 0004 (same check as for 0003).
- [ ] **Step 4: Update the handoff files** (tables, study link, 39 screens, family 9–17 description, `data/lines-with-edges-2` copied into the handoff as `stimuli/lines-with-edges-2/`).
- [ ] **Step 5: Run** `node tests/test.mjs` and `python3 tools/build_analysis_handoff.py /tmp/claude-0/s/396161835681/scratchpad/handoff-out` → PASS / builds.
- [ ] **Step 6: Commit.**

### Task 4: Publishing and repository docs

**Files:**
- Modify: `tools/build_pages.mjs` (studies `['1','2','3']`, check `3/index.html`), `.github/workflows/pages.yml` (comment), `tools/build_site.mjs` (usage comment), `package.json` (`build:study3`, `build:pdf:3`, `build:lines` unchanged), `README.md` (study 3 section, link table, files table), `tools/make_participant_links.py` if it enumerates studies, `tests/test.mjs` (pages-build loop adds `['3', 40]`)

- [ ] **Step 1: Failing test**: pages build loop includes `['3', 40]` and `3/assets/9-A.svg` exists in the output.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** `node tests/test.mjs` and `node tools/build_pages.mjs /tmp/claude-0/s/396161835681/scratchpad/dist-pages` → PASS, `/1/ /2/ /3/ /preview/`.
- [ ] **Step 5: Commit.**

### Task 5: Documents for the ethics file and the questions PDF

**Files:**
- Modify: `tools/build_questions_pdf.mjs` (`DATA['3'] = 'data/lines-with-edges-2'`, notation path from DATA, `exp === '1' || exp === '3'` branch), `tools/build_consent_pdf.mjs` (`NAMES[3]`), `tools/screenshot_methodology.mjs` (consent file name for study 3), `tools/build_methodology_pdf.py` (`STUDIES['3'] = ('Lines with edges 2', 39, 'Methodology - Lines with edges 2.pdf', '9.1')`), `docs/STIMULUS_SPECIFICATION.md` (section for families 9–17), `docs/PROVENANCE.md`, `docs/EXPERIMENT_DATA.md`
- Create: `data/lines-with-edges-2/questions-by-reference.pdf`, `docs/Methodology - Lines with edges 2.pdf`, `docs/Informed consent - Lines with edges 2.pdf`, `docs/methodology/consent-page-3.html`

- [ ] **Step 1: Questions PDF**: `node tools/build_questions_pdf.mjs 3` → 39 pages; open pages for 14.x and 16.x and check the heads sit where the handoff sheet puts them.
- [ ] **Step 2: Consent PDF**: `node tools/build_consent_pdf.mjs 3` → says 39 screens, SHW_2026_207.
- [ ] **Step 3: Methodology**: `node tools/screenshot_methodology.mjs methodology-screens-3 3` then `python3 tools/build_methodology_pdf.py methodology-screens-3 3` → PDF with a study-3 trial (9.1) and "39 screens"; `pdftotext` check.
- [ ] **Step 4: Spec docs** updated. **Step 5: Commit.** (Screens folder is scratch, not committed.)

### Task 6: Full verification and push

- [ ] `node tests/test.mjs`, browser test, preview test, `check:data`, `compare_stimuli.py`, pages build all green.
- [ ] Push `main`; after the Pages workflow finishes, fetch `https://amittgur-dev.github.io/2AFC/3/` and `/3/assets/13-P.svg` (200) and run `live-check.mjs` style headless run against the live `/3/` with a test PROLIFIC_PID, with storage pointing at Supabase only after the user has run 0004.
