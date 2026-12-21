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

## Earlier sets

`2026-10-07-unit-lines-v2` (nine families: plain-line control, arrow,
circles, red end segments, vertical end lines, abstract right endpoint, snake,
train, lamp; conditions E, L, P; 19 screens) ran in the pilot. Its data carry
that `stimulus_set_version`; its artwork came from `pdf-history/`.
