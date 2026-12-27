# Line-similarity 2AFC experiment

A calibrated, browser-based two-alternative forced-choice study, published as static pages on GitHub Pages. On each
screen a reference object **A** appears above two comparison objects **B**
(left) and **C** (right); the participant chooses the one that looks more
similar to A. Objects are rendered at fixed physical sizes after the
participant matches a bank card to an on-screen outline.

| Where | What |
|---|---|
| `site/` | The source of the studies. `site/shared/` is the runner (app, design, storage, geometry, styles); `site/1/` is Lines with edges, `site/2/` Similarity with rotation and `site/3/` Lines with edges 2. `tools/build_pages.mjs` assembles the studies, the preview and the runner for GitHub Pages; `tools/build_site.mjs` assembles one study for a single-site host. No dependencies. |
| `site/1/config.js`, `site/2/config.js`, `site/3/config.js`, `site/4/config.js` | Every study setting a researcher changes: protocol version, design (order, counterbalancing, repetitions), participant-ID parameters, storage destination, completion code/redirect, study text fields. |
| `docs/`, `data/`, `tools/`, `tests/` | Researcher materials: data dictionary, stimulus specification, data files and the stimulus spreadsheet, data-check/export tools, Node and real-browser tests. |

The app was built from the ChatGPT handoff of 2026-10-05 (`data/handoff-manifest.json`
lists that package's checksums); the 220 × 120 mm triangle layout and the
runner are unchanged since. Experiment 1's stimuli were replaced on
2026-12-20 by the researcher's figures of 22 October 2026 (eight figures, 33
screens, with a thickness-only comparison), generated from their measurements
by `tools/build_lines_stimuli.py`; see `docs/STIMULUS_SPECIFICATION.md`. The
pilot ran the earlier nine-family set (`2026-10-07-unit-lines-v2`).

## Deployment: GitHub Pages

Every push to `main` publishes the repository to GitHub Pages through
`.github/workflows/pages.yml` (repository setting Pages → Source: GitHub
Actions). `tools/build_pages.mjs` assembles the whole site into
`dist-pages/`: each study is the same single-site build that
`tools/build_site.mjs` makes, plus the colleagues' preview and a blank root
page.

| Study | Address |
|---|---|
| Lines with edges | <https://amittgur-dev.github.io/2AFC/1/> |
| Similarity with rotation | <https://amittgur-dev.github.io/2AFC/2/> |
| Similarity with rotation, copy for colleagues (time per trial adjustable, nothing recorded) | <https://amittgur-dev.github.io/2AFC/2-try/> |
| Lines with edges 2 | <https://amittgur-dev.github.io/2AFC/3/> |
| Lines with edges 3 | <https://amittgur-dev.github.io/2AFC/4/> |
| Previews for colleagues | <https://amittgur-dev.github.io/2AFC/preview/> |

A Prolific link adds the participant id:
`https://amittgur-dev.github.io/2AFC/1/?PROLIFIC_PID={{%PROLIFIC_PID%}}`; a
personal link uses `?pid=CODE`. Pages caches files for about ten minutes, so
a pushed change appears with a short delay. Each study can still be
deployed on its own static host with `node tools/build_site.mjs <study>`
(`netlify.toml` is kept for that: one Netlify project per study, the second
with the environment variable `STUDY=2`).

## Run and test

```sh
npm run serve        # http://localhost:8000/1/ and /2/ from the source tree (any static server works; file:// does not)
npm run build:pages  # assemble everything GitHub Pages serves into dist-pages/ (npm run build for one study into dist/)
npm test             # Node checks: geometry, bounds, sequence construction, export
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs npm run test:browser
                     # real Chromium flow test; set SCREENSHOTS=dir to save screenshots
npm run check:data   # data/ matches site/1/stimuli.js and the SVGs
npm run build:pdf    # rebuilds data/questions-by-reference.pdf, all 33 questions at physical size grouped by reference (needs Playwright)
npm run build:lines  # regenerates experiment 1's drawings, stimuli.js and data files from the measurements (tools/build_lines_stimuli.py)
```

The browser test needs Playwright with Chromium (`npm i -D playwright &&
npx playwright install chromium`, or point `PLAYWRIGHT_MODULE` at an existing
install). The tests cannot check physical size; see the pre-launch checklist
below.

Append `?reset=1` to the URL to discard the session stored in that browser
and start afresh (useful while testing; a returning participant otherwise
resumes or sees their completion code).

## Four experiments, one app

The runner (calibration, interleaving, counterbalancing, timing, storage) is
shared code in `site/shared/`. Each experiment is a numbered folder with four
small files and its artwork: `index.html`, `main.js`, `config.js` (names the
experiment via `experiment.id`; every session and submission carries it),
`stimuli.js` (asset sizes and the questions) and `assets/`. Folders are
numbered rather than named, and each study is served at its own path on GitHub Pages (or as its own Netlify
project (see below), so a link says nothing about the study. To scaffold a
third:

```sh
node tools/new_experiment.mjs 3 exp3-<short-id> "<Experiment name>"
```

then drop the SVGs into `site/3/assets/`, fill `site/3/stimuli.js` in the
same shape as experiment 1's, and review `site/3/config.js`. Because the
runner is identical, the data sets are directly comparable.

### Experiment 2: Similarity with rotation (`site/2/`)

Runs the squares-and-diamonds set from the designer's handoff of 31 October
2026 (`data/preview/squares-diamonds/handoff`, 8 drawings): 8 references,
four 4 x 4 textures of small squares and four figures of four larger
squares, each with three comparisons that differ by a 45° rotation of the
sub-shapes (`sub`), of the whole object (`whole`) or of the global shape
(`shape`). Each reference yields three questions: 24 in all, no control
question. Every question is shown with its two comparison objects both ways
round, and all of that twice: 96 trials, in two blocks of 48 (textures; four
figurative parts). Half of the participants start with each block. Before
each block comes a reminder of the task and a training of 6 of the block's own
questions, drawn at random; before the second one also a page that says the
first stage is passed. After the instructions a sound check plays four numbers to
type (`config.soundCheck`, `shared/sound-check.js`; recording by Allison Smith,
CC BY-SA 3.0, `site/2/sounds/LICENSE.txt`). A training without a single response is repeated
once; without one the second time the session ends (`#stopped`). A trial lasts at most 3 s
(`design.responseWindowMs`); then a short sound plays, the trial is stored
with `response_status = 'no response'`, and the next one begins. Within a
block the same reference never comes twice in a row. Trials carry no letters,
counter or buttons (`layout.labels: false`). Every
image is a 42.64 mm square centred on its rotation centre.
`supabase/migrations/0006_similarity_with_rotation_blocks.sql` adds the
columns for this design and the function that hands out the first block; if
the function does not answer, the page flips a coin. `site/2-try/` is the
copy for colleagues: it loads study 2's own page, settings and stimuli,
lets the visitor set the time per trial (`?limit=<ms>` in the link fills it
in), and records nothing. `site/2/stimuli.js` and
`site/2/assets/` are the output of `tools/build_variation.py` for that set;
`npm run build:pdf:rotation` makes
`data/preview/squares-diamonds/questions-by-reference.pdf`. The earlier
48-screen set with triangles (`data/rotation/`, stimulus set
`exp2-similarity-with-rotation-v2`) is kept for the pilot data recorded
with it.

### Experiment 3: Lines with edges 2 (`site/3/`)

The researcher's handoff of 21 December 2026
(`data/lines-with-edges-2/handoff`: `Examples_new_trials.pdf`, a README and
reference SVGs) continues experiment 1 with nine more figures, families 9 to
17: five plain lines whose thickness:length ratio runs from 1:10 to 1:1.77,
and arrows and snakes whose heads sit in the middle of the line (families
14, 15) or float above it (16, 17). The same conditions (E, L, P, T), layout,
pages and procedure as experiment 1; 39 screens, interleaved, sides random.
`tools/build_lines_stimuli.py` draws this set too (into `site/3/assets/`,
`site/3/stimuli.js` and `data/lines-with-edges-2/`), and
`npm run compare:stimuli` renders every drawing against the handoff's SVG
(boxes agree to 0.001 mm; the snakes keep experiment 1's head outline).
`npm run build:pdf:3` makes `data/lines-with-edges-2/questions-by-reference.pdf`.
Its `experiment_id` is `exp2-lines-with-edges`, the one the handoff asked
for, and it records to `lines_with_edges_study_2_prolific_*`
(`supabase/migrations/0004_lines_with_edges_study_2_tables.sql`). Its Prolific
study was duplicated from experiment 1's, so `completion.redirectUrl` in
`site/3/config.js` carries the same completion code.

### Experiment 4: Lines with edges 3 (`site/4/`)

The researcher's handoff of 22 December 2026
(`data/lines-with-edges-3/handoff`: `Examples_third_experiment.pdf`, a README,
`assets.csv`, `trials.csv` and SVGs) asks three of experiment 1's figures
again (families 5, 6, 7: arrow, vertical end lines, snake, with 6 + 3 + 3 of
their screens, pooled with experiment 1's answers) and adds five new ones,
families 18 to 22: the arrow with its heads lifted above the ends of the line
(18), the line continuing past the heads (19), the two heads without a line
(20), the snake with its head in the middle of the body and a smooth join
(21), and an upright street lamp with a lantern and a foot (22). 32 screens,
same conditions, layout, pages and procedure. Nothing is drawn for this set:
`tools/assemble_study4_stimuli.py` copies experiment 1's own files for
families 5 to 7 and the handoff's SVGs for 18 to 22 (checking every size
against `assets.csv`), and writes `site/4/stimuli.js` and
`data/lines-with-edges-3/`. Two placement rules in `site/shared/geometry.js`
(`placeObjects`) serve this set and change nothing elsewhere: a pair of
options too wide for the fixed centres (family 19's 126 mm options) is
centred on the stage with a 40 mm gap, and upright figures (family 22,
assets marked `align: 'bottom'`) stand on a ground line 4 mm above the
stage's bottom edge. `npm run build:pdf:4` makes
`data/lines-with-edges-3/questions-by-reference.pdf`. Its `experiment_id` is
`exp3-lines-with-edges` and it records to `lines_with_edges_study_3_prolific_*`
(`supabase/migrations/0005_lines_with_edges_study_3_tables.sql`); its
`completion.redirectUrl` carries the same completion code as experiment 3 (the Prolific study was duplicated from it).

## Participant flow

Study 2 (Similarity with rotation) opens on the consent page, followed by the
welcome page (`study.consentFirst`). Its texts ask for
a viewing distance of about 60 cm and say that quitting revokes consent, so
unfinished sessions (`abandoned`) must stay out of its analysis;
`handoff/analysis/python/load_data.py` drops them.

1. **Information** — "Similarity judgment", one sentence, the participant
   code when the link carries none, Continue.
2. **Consent** (study 1; `study.consentPage`) — the consent text from
   `study.consentText` (data use, no known risks, contact) and an "I agree"
   checkbox. Asked once per session; the task itself is described on the
   first page.
3. **Age and gender** (study 1; `study.demographics`) — age (18 to 120) and
   gender (male, female, non-binary), both required. Stored with the session
   and in the `age`/`gender` columns of the sessions table.
4. **Calibration** — match a card to the outline; pixels per mm = matched
   width / 85.60. The separate 1 mm ruler check was removed at the
   researcher's request; every thin line in the study is 1 mm thick.
5. **Instructions** — study 2's name the upper object as the reference and
   the lower left and right ones as the comparison objects, and are followed
   by the reminder, training and block pages described above; study 1 shows the researcher's instructions in large
   type (reference A and comparisons B and C, left and right arrows or the
   mouse, no right or wrong answers, number of screens); study 2 has its own. All SVGs are preloaded and decoded here. If the window is too
   small for the stage at this calibration, a notice says how many pixels
   are needed.
6. **Trials** — one response each, by click/tap on B or C or the ← / →
   (also b / c, except in study 2) keys. Timing starts in the frame that first paints the three
   decoded images. A 500 ms blank follows each response. No back navigation.
   If the window becomes too small, the tab is hidden, or an image fails to
   load, the screen goes blank, responses are blocked, and the trial is drawn
   again with timing restarted once the problem clears (slow connections
   simply take longer to load; a failed download shows a retry message); a zoom or screen
   change forces recalibration (Safari's zoom is detected from the viewport
   width since it does not change the device pixel ratio). Objects are never
   scaled to fit.
7. **Completion** — the record is sent to Supabase while the page shows
   "Finished. Thank you." and nothing else. If `completion.showCode` or
   `storage.allowDownload` is on, a completion code (the session id unless
   `completion.code` is set), download buttons and an optional return link
   appear. If sending fails, a message says so and offers a retry (and the
   downloads, when enabled).

Each response is saved to localStorage immediately. In the pilot
(`participant.rememberSession: false`) every visit starts a fresh session, so
the researcher can run through it repeatedly from the same browser. With
`rememberSession: true` a reload resumes at the next unanswered screen after
recalibration, with the same assigned order, provided the stored session was
made by the same experiment, protocol, stimulus set and design and belongs to
the participant id in the URL; a finished participant sees the completion
page again. Browsers that block storage get a warning not to reload.

## Protocol decisions (working defaults — confirm before recruiting)

These were unresolved in the handoff. The defaults below are implemented and
switchable in `config.js`; the researcher's instruction that all questions be
mixed together is reflected in the first three rows.

| Decision | Default | Alternatives in `config.js` |
|---|---|---|
| Trial order | Fully interleaved: all 33 questions shuffled per participant with a recorded seed, and no two consecutive screens from the same figure. | `randomizeTrialOrder: false` (fixed order from `data/trials.json`); `avoidConsecutiveSameFamily: false`. |
| Control placement | Mixed in with the other questions. | `controlPosition: 'first'` or `'excluded'`. |
| Left/right placement | Random per presentation (recorded coin flip), 33 screens. | `sideAssignment: 'fixed'` (canonical order) or `'both'` (every pair in both orders, 66 screens). |
| Repetitions | 1 | `repetitions: 2` presents the whole set twice (interleaving applied within each pass). |
| Practice trials | None. | Not implemented; the control can serve as a warm-up by setting `controlPosition: 'first'`. |
| Timing | No response deadline; 500 ms blank between screens; RT from onset. | `interTrialIntervalMs`. |
| Response input | Click/tap or keyboard; method recorded. | `design.keys`. |
| Breaks | None (33 screens, a few minutes). | — |
| Consent / instructions | Study 1: consent page with form text and checkbox, age and gender page, long instructions in large type. Study 2: minimal text only. | `study.consentPage`, `study.consentText`, `study.demographics`, `study.minAge`; instruction text in each study's `index.html`. |
| Session memory | Off for the pilot: every visit is a new session. | `participant.rememberSession: true` for real data collection. |
| Participant ID | From `?pid=`, `?PROLIFIC_PID=` or `?participant=`; otherwise an 8-digit number the participant makes up on the first page. `STUDY_ID`, `SESSION_ID`, `source` pass through. A stored session is resumed only for the same participant id. | `participant.idParams`, `participant.requireCode`, `participant.codePattern`, `participant.passthroughParams`. |
| Completion / return | "Finished. Thank you." only; no code, no redirect. | `completion.showCode`, `completion.code`, `completion.redirectUrl`. |
| Dropout handling | An interim record flagged `abandoned` is sent when a participant leaves after at least one response (each reload mid-study sends one; dedupe by session id). Dropouts before the first response leave no server-side trace. Partial data also stays in the browser so they can resume. | `storage.submitPartialOnLeave: false`. |
| Data destination | Supabase tables per experiment (`storage.mode: 'supabase'`, project URL and publishable key in each config; see `supabase/README.md`). A successful save shows nothing extra on the final page; a failed one offers a retry. | `'netlify-forms'` (set up below), `'endpoint'` with a JSON POST URL, or `'local'`; `storage.allowDownload: true` for a download button. |
| Fullscreen | Offered, not required. | — |
| Font | System Optima where installed, otherwise Segoe UI / Arial; labels are only A, B, C. | — |
| Screen size | Blocked when the stage does not fit; most laptops fit (about 1157 × 704 CSS px at 5.1 px/mm). Phones and small tablets cannot run it. Large iPads in landscape can; they are not blocked but are identifiable in the data (`max_touch_points`). | — |

Not implemented and not decided here: recruitment platform, viewing distance
(uncontrolled; the protocol must specify it separately if needed), and the
analysis of interrupted trials (see the data dictionary).

## Participant codes: known to you, anonymous in the data

For a run with colleagues, give each person a code and a personal link. Only
the code reaches the experiment and the database (`participant_id`); the list
that ties codes to names stays on your computer.

```sh
python3 tools/make_participant_links.py names.txt --out participants-private.xlsx
```

`names.txt` has one name (or email) per line. The output lists, per person, a
six-character code and two links (`https://amittgur-dev.github.io/2AFC/1/?pid=CODE`
for Lines with edges, `https://amittgur-dev.github.io/2AFC/2/?pid=CODE` for
Similarity with rotation; `--site1`/`--site2` for other addresses), both
carrying the same code so the two data sets can be joined on
`participant_id`. The file is
private: `participants-private*` is git-ignored, and you share only each
person's links. Re-run with `--existing participants-private.csv` to add
people while keeping earlier codes, or `--codes-only 10` for codes without
names.

Alternatively, and this is how the pilot is set up, send everyone the bare
study links and let each person make up their own code: the first page asks
for an 8-digit number (`participant.requireCode`, `participant.codePattern`);
tell people to use the same number in both studies when you send the links. Then no list ties
codes to people unless they tell you their number; the price is that the join
between the two studies depends on them typing the same number twice. The
record notes whether the code came from the link or was typed
(`participant_id_source`). What else is stored about a person: screen
and window sizes, device pixel ratio, browser user agent and language, and
touch capability. None of that is a name, but a user agent plus screen size
can be distinctive in a small group, so keep the mapping file and the
database access equally private.

## Data storage with Supabase

The intended destination. `supabase/README.md` has the three setup steps:
run `supabase/migrations/0001_experiment_tables.sql` in the SQL editor, put
the project URL and anon key into both `config.js` files, set
`storage.mode: 'supabase'`. Each experiment writes to its own pair of tables
(`lines_with_edges_*`, `similarity_with_rotation_*`): one row per answered
screen with the reaction time, and one row per session with the full record.

## Data storage with Netlify Forms (alternative)

The deployed `site/1/index.html` contains a hidden form named
`line-similarity-responses`; the app posts to it with the fields listed in
`docs/EXPERIMENT_DATA.md`. The complete session record is in the `payload`
field as JSON.

Setup, once:

1. In the Netlify dashboard open the site, then **Forms** (Site configuration →
   Forms) and **enable form detection**. Then trigger a deploy (push a commit,
   or **Deploys → Trigger deploy**); the form only registers on a deploy made
   after detection is enabled.
2. After the deploy, **Forms** lists `line-similarity-responses`. Run through
   the study once yourself and confirm the submission appears. Check the
   **Spam** tab as well: large JSON payloads are sometimes classed as spam by
   Netlify's filter, and can be marked as verified from there.
3. Export submissions as CSV from the form's page, or read them through the
   Netlify API. Parse the `payload` column.

Limits: the free Forms tier accepts 100 submissions per month across the
project. Each completed participant uses one submission, plus one for each
abandoned interim record (each reload mid-study sends one). For a larger run
switch `storage.mode` to `'endpoint'` and provide a receiver. See the
deduplication procedure in `docs/EXPERIMENT_DATA.md`.

## Stimulus notation spreadsheet

`data/stimuli-notation.xlsx` (and the `stimuli-notation.csv` /
`comparisons-notation.csv` copies, all written by
`tools/build_lines_stimuli.py`) describe every object and comparison of
experiment 1 in the researcher's notation: **B** = body (main part), **E** =
edges (edge objects), **ext** = extension (length doubled, thickness
unchanged), **enl** = enlargement (every dimension doubled), **thk** =
thickened (thickness doubled, length unchanged). The reference is `B E`; the
comparisons are `B Eenl` (E, edges enlarged), `Bext E` (L), `Benl Eenl` (P)
and `Bthk E` (T). Figures without edge objects (the plain lines and the
curve) drop the `E`. Dimensions come from `data/measurements.csv`; the
figures are specified in `docs/STIMULUS_SPECIFICATION.md`.

## Previews for colleagues (`site/preview/`)

A module for trying variations of the experiment, served at
`https://amittgur-dev.github.io/2AFC/preview/` (nothing links to it from the
studies). It lists the
variations in `site/preview/variations.js`; each runs through the shared
runner with no consent, no demographics and no recording (`storage.mode:
'local'`), and returns to the list at the end. The card match is remembered
between variations on the same screen (`calibration.shared`). A variation is
a stimulus set plus a `design` override; the set comes from a handoff
package (images/, stimuli.csv, questions.csv, README.txt) kept under
`data/preview/<set>/handoff` and built with

```sh
python3 tools/build_variation.py data/preview/<set>/handoff <set> "<Name>"
```

Presentation orders (`design.order`): `interleaved` (all screens mixed),
`blocked-by-group` (one block per group, `groupOrder` fixed or random) and
`blocked-by-family` (blocks per group, references in random order, each
reference's screens consecutive). `npm run test:preview` runs the module in
a browser.

## Analysis handoff

`handoff/analysis/` holds a self-contained package for whoever analyses the
data (written for an analysis session with Claude): what the two experiments
are, a dictionary of every Supabase column, how to export the tables
(`supabase/pull_supabase.py` with a secret key, or the dashboard), analysis
SQL validated against the schema, a pandas loader (`python/load_data.py`),
the stimuli with their metadata, example rows and screenshots.
`npm run build:handoff` assembles it with the artwork, stimulus tables, PDFs
and the relevant app source into `dist-handoff/2afc-analysis-handoff.zip`
(git-ignored); `npm run examples:rows` regenerates the example rows in a
headless browser and `npm run previews` the screenshots (both need
Playwright, see `npm run test:browser`).

## Before recruiting

The handoff's cautions still apply. No human physical-size validation or
cross-browser validation has been performed.

- Open the deployed page on each target device type. Physically match a card,
  then check the control question's 1 mm line with a ruler.
- Data collection is on (`storage.mode: 'supabase'`). Consider
  `participant.rememberSession: true` for real participants and
  `completion.showCode` if a platform needs a code.
- Inspect every stimulus (33 screens; use `?reset=1` to repeat).
- Exercise browser zoom (including Safari), full screen, window resizing,
  tab switching and monitor switching; confirm recalibration prompts, the
  fit block, and that a trial interrupted by a tab switch is drawn again.
- Test keyboard and mouse/trackpad responses and that no double response is
  possible.
- Complete a session and confirm the submission arrives in Netlify Forms and
  that the downloaded JSON/CSV open correctly.
- Fill in `study.institution`, `study.researcher`, `study.contactEmail` and
  `study.ethicsReference` in `config.js`, set `completion.code` or
  `completion.redirectUrl` if a platform needs them, and bump
  `protocolVersion` whenever the design changes (a changed protocol version
  also discards any in-progress session stored in a participant's browser).

## Files

- `site/shared/` — the runner: `app.js` flow, `design.js` sequence construction, `storage.js` persistence/submission/CSV, `geometry.js` physical layout, `style.css`.
- `site/1/` — experiment 1: `index.html`, `main.js`, `config.js` settings, `stimuli.js` asset dimensions and the 33 questions, `assets/` (generated by `tools/build_lines_stimuli.py`); `site/3/` the same for experiment 3 (39 questions, `data/lines-with-edges-2/`); `site/4/` the same for experiment 4 (32 questions, 39 drawings assembled by `tools/assemble_study4_stimuli.py` from experiment 1's files and the handoff in `data/lines-with-edges-3/handoff/`).
- `tools/new_experiment.mjs` — scaffolds another experiment folder.
- `docs/STIMULUS_SPECIFICATION.md` — transformations and dimensions (authoritative).
- `docs/EXPERIMENT_DATA.md` — data dictionary of the records produced.
- `docs/PROVENANCE.md` — revision history of the artwork.
- `data/trials.json`, `trials.csv` — the 33 questions in canonical order with condition codes.
- `data/assets.json`, `measurements.csv` — physical dimensions per SVG (total bounds and main-part dimensions separately).
- `data/families.json`, `layout.json` — family metadata and the stage layout.
- `pdf-history/` — the earlier stimulus PDFs (the pilot set's artwork came from `stimuli-2afc-review.pdf`); kept for provenance only.
- `previews/` — offline renders of the train and lamp layout from the handoff, plus headless-Chromium screenshots of the control and train screens from the browser test.
- `tests/` — `test.mjs` (Node) and `browser-test.mjs` (Playwright).
