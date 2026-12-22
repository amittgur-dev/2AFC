# Stimulus specification: Lines with edges

Stimulus set `2026-10-22-figures-v3`, built from the researcher's figures of
22 October 2026 (`Examples_Oct_22nd.pdf`, A4 at actual size). The drawings
are generated from the measurements below by `tools/build_lines_stimuli.py`;
the PDF served as the reference, not as the source of the artwork. All
quantities are physical millimetres after calibration; the SVG viewBox is in
mm and the app renders every asset at `widthMm` x `heightMm`.

## Conditions

| Code | Name | Body (main part) | Edge objects |
|---|---|---|---|
| A | reference | as measured | as measured |
| E | edges enlarged | unchanged | every dimension doubled |
| L | extension | length doubled, thickness unchanged | unchanged |
| P | proportional enlargement | length and thickness doubled | every dimension doubled |
| T | thickness only | thickness doubled, length unchanged | unchanged |

In the researcher's notation (B = body, E = edges): A `B E`, E `B Eenl`,
L `Bext E`, P `Benl Eenl`, T `Bthk E` (`thk` = thickened). Figures without
edge objects drop the `E`.

## Figures

| Family | Figure | Object | Body A (length x thickness) | Edge objects A | Comparisons | Screens |
|---|---|---|---|---|---|---|
| 1 | 1.1 | Plain line 1 mm | 40 x 1 (1:40) | none | L, P, T | 3 |
| 2 | 1.2 | Plain line 2 mm | 40 x 2 (1:20) | none | L, P, T | 3 |
| 3 | 1.3 | Plain line 16 mm | 40 x 16 (1:2.5) | none | L, P, T | 3 |
| 4 | 1.4 | Plain line 32 mm | 40 x 32 (1:1.25) | none | L, P, T | 3 |
| 5 | 2 | Double-headed arrow | 36 x 0.9 (1:40) | two triangular heads 4.5 x 4.5 | E, L, P, T | 6 |
| 6 | 3 | Vertical end lines | 36 x 0.9 (1:40) | two bars 0.9 x 7.2 (1:8) | E, L, P, T | 6 |
| 7 | 4 | Snake | 36 x 1.8 (1:20) | head 7.92 x 5.94 | E, L, P, T | 6 |
| 8 | 5 | Curve | centreline arc 40 x 1 (1:40) | none | L, P, T | 3 |

Every pair of a figure's comparisons is one 2AFC screen, in the figure's
letter order (B vs C, B vs D, C vs D, ...): 33 screens. Trial ids are
`family.pair` (`5.1` = arrow E vs L); asset ids are `family-condition`
(`5-E`), which are also the SVG file names. The body length excludes the
edge objects; the total sizes are in `data/measurements.csv`.

Edge objects in E and P: arrowheads 9 x 9; bars 1.8 x 14.4; head
15.84 x 11.88. In L and T they keep the reference size.

The curve is one period of a sine wave with amplitude 0.182 of the period,
stroked with butt ends; its centreline arc length is 40 mm (A, T) or 80 mm
(L, P). Its bounding box is 32.2 x 12.4 mm (A), 63.6 x 23.9 (L),
64.4 x 24.9 (P), 32.9 x 13.4 (T).

## Layout

This study's stage is 240 x 120 mm (`config.layout.stage`; the shared
layout is 220 wide) with the object centres at A (120, 30), B (55, 82) and
C (185, 82) (`config.layout.positions`): B and C further apart than in the
shared layout, as in the figures, and 5 mm lower so that the 64 mm tall plain
lines clear the reference. Labels sit 8 mm above each object. The widest
pair (arrow P, 90 mm, beside any other arrow) leaves 40 mm between B and C;
most pairs leave 60 mm or more. At 5.11 CSS px/mm the stage needs 1259 x 704
CSS px, which a 13-inch laptop provides. Calibration: CSS
pixels per mm = matched card width in CSS pixels / 85.60.

## Study 3: Lines with edges 2 (`site/3/`, `data/lines-with-edges-2/`)

Stimulus set `2026-12-21-handoff-v1`, built from the researcher's handoff of
21 December 2026 (`data/lines-with-edges-2/handoff`: `Examples_new_trials.pdf`,
`README.md`, `assets.csv` and reference SVGs). Drawn by the same script from
the measurements below; `tools/compare_stimuli.mjs` renders every drawing
against the handoff's SVG (every bounding box agrees to 0.001 mm; plain lines
and arrows overlap the handoff's ink 100%, the snakes 86 to 97% because the
head keeps this study's hand-drawn outline). Families continue study 1's
numbering; conditions and codes are the same, with E meaning "objects
enlarged" (the arrowheads or head doubled about their own centres) and P also
doubling the objects' distance from the line's midpoint.

| Family | Figure | Object | Body A (length x thickness) | Objects A | Comparisons | Screens |
|---|---|---|---|---|---|---|
| 9 | 6 | Plain line 1:10 | 40 x 4 | none | L, P, T | 3 |
| 10 | 7 | Plain line 1:7.07 | 40 x 5.657 | none | L, P, T | 3 |
| 11 | 8 | Plain line 1:5 | 40 x 8 | none | L, P, T | 3 |
| 12 | 9 | Plain line 1:3.54 | 40 x 11.314 | none | L, P, T | 3 |
| 13 | 10 | Plain line 1:1.77 | 40 x 22.627 | none | L, P, T | 3 |
| 14 | 11 | Double-headed arrow, heads in the middle of the line | 36 x 0.9 | two heads 4.5 x 4.5 on the axis, centres 9 mm either side of the midpoint, pointing outwards | E, L, P, T | 6 |
| 15 | 12 | Snake, head in the middle of the body | 36 x 1.8 | head 7.92 x 5.94 centred on the midpoint; the body passes through it | E, L, P, T | 6 |
| 16 | 13 | Double-headed arrow, heads above the line | 36 x 0.9 | the same heads, centres 10.8 mm above the axis (detached) | E, L, P, T | 6 |
| 17 | 14 | Snake, head above the body | 36 x 1.8 | the same head, centre 10.8 mm above the axis (detached) | E, L, P, T | 6 |

Plain-line thickness is 2^(k/2) mm for k = 4, 5, 6, 7, 9. In P the objects
are 9 x 9 (arrowheads) or 15.84 x 11.88 (head), 18 mm from the midpoint and,
in families 16 and 17, 21.6 mm above the axis; in E they are the same size
at the reference positions. The bounding box is tight, so for families 16
and 17 it includes the gap between the objects and the line, and the box's
height varies between conditions (A 13.5, T 13.95, E 15.75, P 27 mm for the
arrow); objects are centred on their box as in study 1, so the lines of B and
C can sit at slightly different heights. 39 screens, the same layout and
stage as study 1 (the tallest object, 80 x 45.25 mm, fits with room to
spare).

## Study 4: Lines with edges 3 (`site/4/`, `data/lines-with-edges-3/`)

Stimulus set `2026-12-22-handoff-v1`, the researcher's handoff of 22 December
2026 (`data/lines-with-edges-3/handoff`: `Examples_third_experiment.pdf`,
`README.md`, `assets.csv`, `trials.csv`, SVGs). Nothing is redrawn: families
5, 6 and 7 are study 1's own SVG files (their answers are pooled with study
1's, so they are shown exactly as there, same ids `5.1` to `5.6`, `6.1` to
`6.3`, `7.1` to `7.3`), and families 18 to 22 are the handoff's SVGs copied
as they are. `tools/assemble_study4_stimuli.py` checks every file's own
width and height against `assets.csv` (and, for 5 to 7, against study 1's
`assets.json`). Sizes in mm (width x height of the file's box):

| Family | Figure | Object | A | E | T | L | P | Screens |
|---|---|---|---|---|---|---|---|---|
| 18 | 5 | Double-headed arrow, heads above the ends of the line (line 36 x 0.9, heads 4.5 x 4.5 with centres 10.8 mm above the line's axis, 21.6 in P) | 45 x 13.5 | 54 x 15.75 | 45 x 13.95 | 81 x 13.5 | 90 x 27 | all six |
| 19 | 6 | Double-headed arrow, line continues past the heads (line 63 x 0.9, heads on the line with centres 20.25 mm from its midpoint) | 63 x 4.5 | 63 x 9 | 63 x 4.5 | 126 x 4.5 | 126 x 9 | five: no L vs P |
| 20 | 7 | Double-headed arrow, no line (study 1's heads; L moves them apart to where the longer line's ends would be) | 45 x 4.5 | 54 x 9 | none | 81 x 4.5 | 90 x 9 | E vs L, E vs P, L vs P |
| 21 | 8 | Snake, head in the middle of the body, smooth join (body 36 x 1.8, head 7.92 x 5.94 centred on the body) | 36 x 5.94 | 36 x 11.88 | 36 x 5.94 | 72 x 5.94 | 72 x 11.88 | E vs L, E vs P, E vs T |
| 22 | 9 | Street lamp, upright (pole 24 x 1.2, lantern 5.8 x 6.75 on top, foot 4.2 x 0.9; E doubles lantern and foot) | 5.8 x 31.65 | 11.6 x 39.3 | 5.8 x 31.65 | 5.8 x 55.65 | 11.6 x 63.3 | E vs L, E vs P, E vs T |

`group_name`: `line with edges` (5, 6), `snake` (7), `objects above the ends
of the line` (18), `line continues past the objects` (19), `objects without a
line` (20), `objects in the middle` (21), `objects at the edges, upright` (22).

Layout: study 1's stage (240 x 120 mm) and centres, with two rules applied
per screen by `placeObjects` in `site/shared/geometry.js` (also used by the
questions PDF): when an option would come within 2 mm of the stage's left or
right edge at the fixed centres (family 19's screens with the 126 mm L or P
option), the two options are centred on the stage with 40 mm between their
inner edges; and the upright family's options (assets marked
`align: 'bottom'`) stand with their bottom edges on a ground line 116 mm from
the stage's top (4 mm above its bottom edge), the reference keeping its
centre. Every other screen, and every screen of studies 1 and 3, is placed
exactly as before. `data/lines-with-edges-3/layout.json` records this.

## Earlier sets

`2026-10-07-unit-lines-v2` (nine families: plain-line control, arrow,
circles, red end segments, vertical end lines, abstract right endpoint, snake,
train, lamp; conditions E, L, P; 19 screens) ran in the pilot. Its data carry
that `stimulus_set_version`; its artwork came from `pdf-history/`.
