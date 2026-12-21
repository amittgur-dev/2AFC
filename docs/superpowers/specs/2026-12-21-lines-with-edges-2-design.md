# Lines with edges 2: a third study on the shared runner

Date: 2026-12-21. Status: approved in conversation (the researcher supplied
the stimulus handoff `lines_with_edges_exp2_stimuli.zip` and asked that the
drawn stimuli be checked against it).

## Intent

A separate online 2AFC study with the 39 new trials of the researcher's
handoff (figures 6 to 14 of `Examples_new_trials.pdf`): five plain lines
whose thickness:length ratio runs 1:10 to 1:1.77 (families 9 to 13) and four
figures whose edge objects sit in the middle of the line or float above it
(families 14 to 17). It must look and behave exactly like the Lines with
edges study (study 1) so that the two datasets can be analysed together:
same calibration, consent flow, layout, arrow-key answering, randomised
order and sides, bot checks, Prolific redirect, Supabase storage.

## Goals / non-goals

- Goals: study 3 served at `/3/`; stimuli drawn from measurements by the
  existing builder and verified against the handoff SVGs; its own Supabase
  tables; docs (questions PDF, Methodology and Informed consent PDFs);
  tests; analysis handoff aware of the new tables.
- Non-goals: any change to study 1 or 2 or to the shared runner's
  behaviour; the Prolific completion code (unknown until the Prolific study
  exists; left blank); a new ethics reference (reuse SHW_2026_207 unless told
  otherwise).
- Anti-goal: redesigning anything participants see.

## Approaches considered

1. **Own folder `site/3` with its own stimuli, drawn by a generalised
   builder** (chosen). Isolated from the running study 1; the builder keeps
   the arrow/snake artwork identical in style to study 1.
2. Append the families to study 1 as a 72-screen study. Ruled out: the
   researcher wants a separate study, and study 1 is collecting data.
3. Copy the handoff SVGs verbatim. Rejected as the primary source: the
   researcher's standing rule is to draw from measurements and use supplied
   artwork for checking; the handoff's snake head was traced from the
   examples sheet.

## Decisions

- Folder `site/3`, URL https://amittgur-dev.github.io/2AFC/3/.
- Experiment id `exp2-lines-with-edges` (the handoff's suggestion), name
  "Lines with edges 2". Tables `lines_with_edges_study_2_prolific_sessions`,
  `_trials`, view `_latest_sessions`, via migration 0004.
- Family ids 9 to 17, family names and group names as in the handoff
  (`plain line`, `objects in the middle`, `objects above the line`),
  condition codes A/E/L/P/T, trial ids `family.n` with the study-1 pair order.
- Geometry per the handoff README: arrowhead centres 9 mm either side of the
  midpoint (P: 18 mm), on the axis (family 14) or 10.8 mm above it (16; P:
  21.6 mm); snake head centred on the body midpoint (15) or 10.8 mm above
  it (17; P: 21.6 mm); tight bounding boxes.
- Options are centred on their boxes as in study 1 (the handoff's
  "align on the line axis" alternative is not taken; noted to the
  researcher).
- Config copied from study 1: 240 × 120 mm stage, consent text with
  "39 screens", 3 to 5 minutes, check question with "Lines and simple
  figures", redirect URL blank.
- Data folder `data/lines-with-edges-2/` with the same files as `data/`
  (assets, trials, measurements, families, notation, questions PDF).
- Verification: rasterise each drawn SVG and the handoff SVG at the same
  scale and compare bounding boxes (≤ 0.05 mm) and ink overlap; differences
  limited to the hand-drawn snake head outline are acceptable and reported.

## Left to the builder

File naming inside `tools/`, how the builder is parameterised (one script
with a study argument or a shared module), test counts.
