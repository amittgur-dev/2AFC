# 1. The experiments and their design

## The task

Each screen shows a reference object A centred near the top and two comparison
objects, B on the left and C on the right, with the question "Which is more
similar to A?". The participant presses the left or right arrow key (also `b` / `c`, except in experiment 2);
since December 2026 the studies accept keys only, earlier runs also took
clicks or taps (`response_method`). One response per screen, no feedback, no
time limit, then a 500 ms blank and the next screen. Screenshots of real
screens are in `previews/`.

Everything is drawn at a known physical size. Before the task the participant
drags a slider until an outline matches a bank card (85.60 mm wide); the app
derives CSS pixels per millimetre (`pixels_per_mm = card_width_px / 85.60`)
and renders a 220 x 120 mm stage with A centred at (110, 30) mm, B at
(55, 77) mm and C at (165, 77) mm (experiment 1 uses a 240 mm wide stage with A at (120, 30), B at (55, 82)
and C at (185, 82) so that its wide and tall figures are well apart;
`stage_mm` in the record gives the size and positions in force); labels sit 8 mm above each object. Objects
are never scaled to fit: if the window is too small the screen is blocked
until it fits. A zoom or screen change forces recalibration.

## Experiment 1: Lines with edges

`experiment_id = 'exp1-lines-with-edges'`, 33 screens, stimulus set
`2026-10-22-figures-v3` (the pilot ran a 19-screen set with nine families,
`2026-10-07-unit-lines-v2`; tell them apart by `stimulus_set_version`).

Eight figures. In each, the reference A is a line-like body, in three of them
with edge objects at its ends. The comparisons change the body and/or the
edges:

| Code | Name | Researcher's notation | Body (main part) | Edge objects |
|---|---|---|---|---|
| A | reference | `B E` (no edges: `B`) | as measured | as measured |
| E | edges enlarged | `B Eenl` | unchanged | every dimension doubled |
| L | extension | `Bext E` | length doubled, thickness unchanged | unchanged |
| P | proportional enlargement | `Benl Eenl` | length and thickness doubled | every dimension doubled |
| T | thickness only | `Bthk E` | thickness doubled, length unchanged | unchanged |

| Family | Figure | Object | Body A (length x thickness, mm) | Edge objects A | Screens (pairs compared) |
|---|---|---|---|---|---|
| 1 | 1.1 | Plain line 1 mm | 40 x 1 | none | L vs P, L vs T, P vs T |
| 2 | 1.2 | Plain line 2 mm | 40 x 2 | none | L vs P, L vs T, P vs T |
| 3 | 1.3 | Plain line 16 mm | 40 x 16 | none | L vs P, L vs T, P vs T |
| 4 | 1.4 | Plain line 32 mm | 40 x 32 | none | L vs P, L vs T, P vs T |
| 5 | 2 | Double-headed arrow | 36 x 0.9 | two triangular heads 4.5 x 4.5 | E vs L, E vs P, E vs T, L vs P, L vs T, P vs T |
| 6 | 3 | Vertical end lines | 36 x 0.9 | two bars 0.9 x 7.2 | the same six |
| 7 | 4 | Snake | 36 x 1.8 | head 7.92 x 5.94 | the same six |
| 8 | 5 | Curve (one period of a sine wave) | centreline arc 40 x 1 | none | L vs P, L vs T, P vs T |

`group_name` is `plain line`, `line with edges`, `snake` or `curve`. Question
ids (`trial_id`) are `family.pair` in the order above (`5.1` = arrow E vs L,
`5.6` = arrow P vs T, `8.1` = curve L vs P); the full list with the canonical
left/right order is `stimuli/exp1_lines_with_edges/comparisons.csv`. Asset
ids are `family-condition` (`5-A`, `5-E`, `5-L`, `5-P`, `5-T`), matching the
SVG file names; every object's size is in `assets.csv`.

Within a figure the screens cover every pair of its comparisons, so each
figure is a complete paired-comparison design of three (plain lines, curve)
or four (arrow, vertical end lines, snake) conditions. There is no control
family in this set.

Participant flow: welcome page, consent page (checkbox), calibration,
instructions in large type, the 33 screens, the final page with the Prolific
return. Duration 3 to 5 minutes. (The pilot also asked age and gender.)

## Experiment 2: Similarity with rotation

`experiment_id = 'exp2-similarity-with-rotation'`, 24 screens, stimulus set
`squares-diamonds-2026-10-31` (an earlier pilot used a 48-screen set,
`exp2-similarity-with-rotation-v2`, with triangles; tell the sets apart by
`stimulus_set_version`).

Eight questions. Each reference is a figure made of small squares: in
questions 1 to 4 a 4 x 4 texture of 16 small squares (`group_name =
'texture'`), in questions 5 to 8 four larger squares at the corners of a
square configuration (`group_name = 'four figurative parts'`). A square
rotated 45° is called a diamond; the question name gives the global
configuration and the local parts. Three comparisons differ from the
reference by one 45° rotation:

| Condition | Description shown in the PDF | What changed relative to A |
|---|---|---|
| `sub` | Sub-shapes rotated 45° | every small square rotated 45° in place; the arrangement unchanged |
| `whole` | Whole rotated 45° | the entire figure rotated 45° |
| `shape` | Global shape rotated 45° | the arrangement rotated 45°; the small squares keep their orientation |

Each question yields three screens (`trial_id` = `question.pair`): pairs in
the designer's letter order, B vs C, B vs D, C vs D, which in questions 1 to
4 means sub vs whole, sub vs shape, whole vs shape and in questions 5 to 8
shape vs whole, shape vs sub, whole vs sub (`trials.source` records the
letters). Asset ids are `question-condition` (`3-A`, `3-sub`, `3-whole`,
`3-shape`). Only eight drawings exist (`S001` to `S008`); square symmetry
makes the same drawing serve several questions in different roles, which
`stimuli/exp2_similarity_with_rotation/assets.csv` maps out.

| Question | Reference | Group |
|---|---|---|
| 1 | Square of squares | texture |
| 2 | Square of diamonds | texture |
| 3 | Diamond of squares | texture |
| 4 | Diamond of diamonds | texture |
| 5 | Square of squares | four figurative parts |
| 6 | Square of diamonds | four figurative parts |
| 7 | Diamond of squares | four figurative parts |
| 8 | Diamond of diamonds | four figurative parts |

Every image is a 42.64 mm square (the designer's calibrated size) with the
figure centred on its rotation centre, so A, B and C align; the figures
themselves are 24 to 36 mm wide (`figure_width_mm`). No control question.

Participant flow: the same as experiment 1 (welcome page, consent page,
calibration, instructions, the 24 screens, the final page with the Prolific
return); no age and gender page.

## Experiment 3: Lines with edges 2

`experiment_id = 'exp2-lines-with-edges'` (the id the researcher's handoff of
21 December 2026 asked for; the folder and site are `/3/`), 39 screens,
stimulus set `2026-12-21-handoff-v1`. The same task, layout, conditions and
condition codes as experiment 1; family ids continue experiment 1's.

Nine figures. Five plain lines whose thickness:length ratio runs from 1:10 to
1:1.77 (thickness 2^(k/2) mm for k = 4, 5, 6, 7, 9), and four figures whose
objects are no longer at the ends of the line: arrowheads or a snake's head
in the middle of the line (families 14, 15) or floating above it (16, 17).
Code E here means "objects enlarged" (doubled about their own centres); P
doubles everything including the objects' distance from the midpoint.

| Family | Figure | Object | Body A (length x thickness, mm) | Objects A | Screens |
|---|---|---|---|---|---|
| 9 | 6 | Plain line 1:10 | 40 x 4 | none | L vs P, L vs T, P vs T |
| 10 | 7 | Plain line 1:7.07 | 40 x 5.66 | none | the same three |
| 11 | 8 | Plain line 1:5 | 40 x 8 | none | the same three |
| 12 | 9 | Plain line 1:3.54 | 40 x 11.31 | none | the same three |
| 13 | 10 | Plain line 1:1.77 | 40 x 22.63 | none | the same three |
| 14 | 11 | Double-headed arrow, heads in the middle of the line | 36 x 0.9 | two heads 4.5 x 4.5 on the line, centres 9 mm either side of the midpoint | E vs L, E vs P, E vs T, L vs P, L vs T, P vs T |
| 15 | 12 | Snake, head in the middle of the body | 36 x 1.8 | head 7.92 x 5.94 centred on the body | the same six |
| 16 | 13 | Double-headed arrow, heads above the line | 36 x 0.9 | the same heads, centres 10.8 mm above the line's axis | the same six |
| 17 | 14 | Snake, head above the body | 36 x 1.8 | the same head, centre 10.8 mm above the axis | the same six |

`group_name` is `plain line`, `objects in the middle` or `objects above the
line`. Question ids follow experiment 1's rule (`14.1` = arrow E vs L, `9.3` =
plain line P vs T); `stimuli/exp3_lines_with_edges_2/` has the drawings and
tables, including the researcher's own handoff files (`designer-*`), against
which the drawn stimuli were checked (every bounding box agrees to 0.001 mm;
the snake's head keeps experiment 1's outline). Participant flow as
experiment 1, with 39 screens.

## Experiment 4: Lines with edges 3

`experiment_id = 'exp3-lines-with-edges'` (folder and site `/4/`), 32
screens, stimulus set `2026-12-22-handoff-v1`, the researcher's handoff of
22 December 2026. Same task, layout, conditions and codes as experiments 1
and 3. Families 5, 6 and 7 are experiment 1's figures again, shown from the
very same files with the same trial ids (`5.1`-`5.6`, `6.1`-`6.3`,
`7.1`-`7.3`); their answers are meant to be pooled with experiment 1's.

| Family | Figure | Object | Body A (length x thickness, mm) | Objects A | Screens |
|---|---|---|---|---|---|
| 5 | 2 | Double-headed arrow (experiment 1) | 36 x 0.9 | two heads 4.5 x 4.5 at the ends | all six |
| 6 | 3 | Vertical end lines (experiment 1) | 36 x 0.9 | two bars 0.9 x 7.2 | E vs L, E vs P, E vs T |
| 7 | 4 | Snake (experiment 1) | 36 x 1.8 | head 7.92 x 5.94 at the end | E vs L, E vs P, E vs T |
| 18 | 5 | Double-headed arrow, heads above the ends of the line | 36 x 0.9 | the heads lifted 10.8 mm above the line's axis, still at its ends (moving out with the ends in L; 21.6 mm up in P) | all six |
| 19 | 6 | Double-headed arrow, line continues past the heads | 63 x 0.9 | heads on the line, centres 20.25 mm from the midpoint; L lengthens the line to 126 with the heads in place | five: no L vs P |
| 20 | 7 | Double-headed arrow, no line | none | the two heads alone; L moves them apart to where the longer line's ends would be | E vs L, E vs P, L vs P |
| 21 | 8 | Snake, head in the middle of the body, smooth join | 36 x 1.8 | head centred on the body (experiment 3's family 15 with a fillet in E) | E vs L, E vs P, E vs T |
| 22 | 9 | Street lamp, upright | pole 24 x 1.2 | lantern 5.8 x 6.75 on top, foot 4.2 x 0.9; E doubles both | E vs L, E vs P, E vs T |

`group_name`: `line with edges`, `snake`, `objects above the ends of the
line`, `line continues past the objects`, `objects without a line`, `objects
in the middle`, `objects at the edges, upright`. Two display rules apply in
this experiment only (`stimuli/exp4_lines_with_edges_3/layout.json`): on
family 19's screens with a 126 mm option the two options are centred on the
stage with a 40 mm gap instead of sitting at the fixed centres, and family
22's options stand on a common ground line (bottom edges aligned) rather
than being centred vertically. Participant flow as experiment 1, with 32
screens.

## Experiment 2: blocks, training and time limit (from 26 December 2026)

Protocol `2026-12-27-v6`. After the instructions a sound check plays four random
numbers, which the participant types (new numbers after a wrong answer; without
a right answer nobody goes on). The 24 questions are each shown with the two
comparison objects both ways round, and all of that twice: 96 trials in two
blocks of 48, `texture` and `four figurative parts`. The server gives each
participant the first block that fewer participants have had
(`first_block`; `design.first_block_source = 'server'`, or `'random'` when it
did not answer and a coin was flipped). Each block opens with a training of 6
different questions of that block, drawn at random with random sides
(`phase = 'training'`; not data). If none of the 6 is answered, the same training
is given once more (`repetition_index` 1, so `trials_total` grows by 6); if that
gets no response either, the session ends and is stored as `abandoned`, with
`record.stopped`. Trials of a block are shuffled together with
the same reference never twice in a row; `repetition_index` is 0 or 1. A trial
lasts at most 3000 ms (`time_limit_ms`); without an answer by then a short
sound plays, the row gets `response_status = 'no response'` and no choice or
reaction time, and the next trial begins after the usual 500 ms. If the page
is hidden or the window too small, the clock stops and the trial is shown
again with its full time (`attempts`). The objects carry no letters, so
`chosen_label` is empty; use `chosen_side`.

## Randomisation and counterbalancing (all experiments)

Experiment 2 differs as described just above; this section holds for the others.


- All screens are shuffled per participant with a seeded random generator;
  the seed is in `design.seed` of the session row and the resulting order in
  `record.sequence` (and in `presentation_index` of every trial row).
- Shuffles with two consecutive screens from the same family (same object /
  same question) are rejected and repaired (`design.interleaved = true` when
  the constraint was met).
- Left/right placement of the two comparisons is a recorded coin flip per
  screen: `side_assignment = 'canonical'` means the order of `comparisons.csv`
  (first comparison on the left), `'reversed'` the opposite. `left_condition`,
  `right_condition`, `left_asset_id`, `right_asset_id` always say what was
  shown where.
- Each screen is shown once (`repetitions = 1`, `repetition_index = 0`).
- `app-source/reproduce_sequence.mjs <1|2> <seed> '<design json>'` rebuilds the
  order from the seed with the app's own code (needed only for sessions whose
  record is compact or minimal; see the data dictionary).

## Timing

`reaction_time_ms` is `performance.now()` at the response minus the stimulus
onset, rounded to 0.1 ms. Onset is the animation frame that first paints the
three objects, after all three SVGs were loaded and decoded and two blank
frames passed; it precedes the physical appearance by at most one display
refresh. Wall-clock copies are `stimulus_onset_at` and `response_at`. There
is no deadline, except experiment 2's 3 s. A screen that was interrupted (tab hidden, window too small,
zoom or screen change, recalibration, image failed to load) goes blank, blocks
responses and is drawn again with timing restarted once the problem clears;
`attempts` counts the drawings and `interruptions` lists what happened.

## Versions

`protocol_version 2026-10-06-v1` (experiment 2 on Prolific: `2026-12-27-v6`, layout `2026-12-26-no-letters-v1`), `layout_version 2026-10-07-unit-lines-v2`,
`consent_version 2026-10-08-v2` (experiment 1; the Prolific runs carry
`2026-12-20-v5`, experiment 2 `2026-12-27-v12`, experiment 3 `2026-12-21-v1`,
experiment 4 `2026-12-22-v1`), stimulus sets as above. Every
row carries these, so later changes can be told apart.
