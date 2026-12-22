# Lines with edges, experiment 3: stimuli and trials

This folder holds everything needed to add a third experiment to the existing study. Keep the
procedure of experiments 1 and 2 exactly: two-option choice of the option more similar to the
reference, reference "A" on top, options B (left) and C (right), keyboard response, the same
calibration to millimetres, the same logged columns, random trial order, and the same rule for
assigning sides (canonical or reversed).

## Contents

- `stimuli/svg/` and `stimuli/png/`: 39 stimuli. PNGs are 600 dpi with a transparent background.
- `assets.csv`, `assets.json`: one row per stimulus, with its size in mm.
- `trials.csv`, `trials.json`: the 32 trials.
- `Examples_third_experiment.pdf`: every figure at actual size (print at 100 %), one page per family.

## Families

| Family | Name | group_name | Source | Assets | Trials |
|---|---|---|---|---|---|
| 5 | Double-headed arrow | line with edges | experiment 1 | `5-A`, `5-E`, `5-T`, `5-L`, `5-P` | 6 (5.1, 5.2, 5.3, 5.4, 5.5, 5.6) |
| 6 | Vertical end lines | line with edges | experiment 1 | `6-A`, `6-E`, `6-T`, `6-L`, `6-P` | 3 (6.1, 6.2, 6.3) |
| 7 | Snake | snake | experiment 1 | `7-A`, `7-E`, `7-T`, `7-L`, `7-P` | 3 (7.1, 7.2, 7.3) |
| 18 | Double-headed arrow, heads above the ends of the line | objects above the ends of the line | new | `18-A`, `18-E`, `18-T`, `18-L`, `18-P` | 6 (18.1, 18.2, 18.3, 18.4, 18.5, 18.6) |
| 19 | Double-headed arrow, line continues past the heads | line continues past the objects | new | `19-A`, `19-E`, `19-T`, `19-L`, `19-P` | 5 (19.1, 19.2, 19.3, 19.5, 19.6) |
| 20 | Double-headed arrow, no line | objects without a line | new | `20-A`, `20-E`, `20-L`, `20-P` | 3 (20.1, 20.2, 20.4) |
| 21 | Snake, head in the middle of the body, smooth join | objects in the middle | new | `21-A`, `21-E`, `21-T`, `21-L`, `21-P` | 3 (21.1, 21.2, 21.3) |
| 22 | Street lamp | objects at the edges, upright | new | `22-A`, `22-E`, `22-T`, `22-L`, `22-P` | 3 (22.1, 22.2, 22.3) |

**Families 5, 6 and 7 repeat experiment 1.** Their answers will be pooled with experiment 1's, so
they must be shown exactly as they were. Use experiment 1's own asset files and its `family_name`
and `group_name` for these families; the copies in this folder are redrawn to the same sizes and are
here for reference and as a fallback only. Only the trials listed in `trials.csv` are asked
(all six for family 5, the first three for families 6 and 7).

## Conditions

| Code | Meaning | What changes relative to the reference |
|---|---|---|
| `A` | reference | nothing |
| `L` | extension | the line is twice as long |
| `T` | thickness only | the line is twice as thick |
| `P` | proportional enlargement | everything is doubled |
| `E` | objects enlarged | the objects at or near the line are doubled; the line is unchanged |

## Geometry of the new families, in mm

**Family 18, heads above the ends of the line.** Experiment 1's arrow (line 36 by 0.9, arrowheads
4.5 by 4.5) with the arrowheads lifted so that their centres are 10.8 above the line's axis (21.6 in
`P`). Horizontally they are where they were in experiment 1, in every option: bases at the line's
ends, growing outward in `E`, moving out with the ends in `L`.

**Family 19, line continues past the heads.** Line 63 by 0.9; the arrowheads sit on the line with
their centres 20.25 from its midpoint, so the line runs 9 past each tip. `L`: line 126 long, heads
unchanged and in the same place. `T`: line 1.8 thick. `E`: heads doubled about their own centres
(centres still 40.5 apart). `P`: everything doubled. There is no `L` vs `P` trial for this family,
because those two options are 252 mm side by side.

**Family 20, no line.** Experiment 1's arrow options with the line removed. There is no `T` option.
`L` is the two heads moved apart to where the longer line's ends would be.

**Family 21, snake with the head in the middle.** Experiment 2's family 15 (body 36 by 1.8, head
7.92 by 5.94 centred on the body's midpoint). Only `21-E` differs from `15-E`: a small concave fillet
fills the step where the 1.8 body leaves the enlarged head's snout.

**Family 22, street lamp, upright.** Pole 24 long and 1.2 wide (1:20), a lantern 5.8 by 6.75 on top
and a foot 4.2 by 0.9 at the bottom. `L`: pole 48. `T`: pole 2.4 wide. `E`: lantern and foot
doubled, each growing away from the pole's end. `P`: everything doubled. This is the only upright
family: `line_axis_from_left_mm` gives the pole's axis.

## Assets

- Naming is `{family_id}-{condition}`.
- Each SVG has `width` and `height` in mm and a `viewBox` in the same numbers: one user unit is one millimetre.
- The file's box is the bounding box of the ink, with no margin. Log `width_mm` and `height_mm` from `assets.csv` in the size columns, as before.
- Draw each asset at `width_mm * pixels_per_mm` by `height_mm * pixels_per_mm`. Never scale an asset to fit the screen.
- Shapes are black; the snake's eyes and the lantern's panes are white shapes drawn on top.

## Trials

Trial ids are `{family_id}.{n}` with n as in experiments 1 and 2: 1 `E` vs `L`, 2 `E` vs `P`,
3 `E` vs `T`, 4 `L` vs `P`, 5 `L` vs `T`, 6 `P` vs `T`. `trials.csv` gives the canonical sides
(first-named option on the left). Store `trial_id` as text.

## Layout

- The widest pair of options is 189 mm (family 19: a 126 mm option beside a 63 mm one). Experiments 1 and 2 went up to 171 mm. The narrowest window among their 119 participants was 252 mm.
- The tallest trial is 94.95 mm of reference plus option (family 22). Experiments 1 and 2 went up to 96 mm.
- Family 22 is upright. Its two options have different heights, so align them on their bottom edges, as if standing on the same ground, and check that the reference above keeps a clear gap.
- In family 18 the box includes the empty space between the heads and the line.

## Acceptance checks

1. Each participant gets exactly 32 trials, each once, in random order.
2. For every trial the logged widths and heights in mm equal `assets.csv` to within 0.01 (families 5 to 7: equal to what experiment 1 logged).
3. On a calibrated screen, a stimulus measured with a ruler matches `Examples_third_experiment.pdf` printed at 100 %.
4. `chosen_label` is B for the left option and C for the right one, and both side assignments occur.
5. Experiments 1 and 2 still load and run unchanged.

## Questions to put to the researcher, not to decide alone

- The name of the new `experiment_id`.
- Whether participants of experiments 1 and 2 are excluded on Prolific (they should be, since repeated questions are pooled with experiment 1).
- The number of participants (60 would match experiment 1).
- Family 18: in `L` the heads currently move out with the line's ends. The alternative is to leave them in place, as in family 19.
- Family 22: `E` currently enlarges both the lantern and the foot.

## How the files were checked

Every PNG's ink was measured and compared with `assets.csv`; the sizes of families 5 to 7 equal the
sizes experiment 1 logged. The snake's outlines come from the original examples sheet.
