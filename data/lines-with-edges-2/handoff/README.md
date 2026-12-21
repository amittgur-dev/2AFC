# Lines with edges, experiment 2: new trials

Implementation notes for Claude Code. This package adds 39 new two-alternative trials to the
study whose first run is stored as `experiment_id = exp1-lines-with-edges`. Nothing from
experiment 1 is repeated, and nothing in experiment 1 should change.

## Contents

| File | What it is |
|---|---|
| `stimuli/svg/*.svg` | The 40 stimuli as vector files. These are the authoritative versions. |
| `stimuli/png/*.png` | The same stimuli at 600 dpi with a transparent background, as a fallback. |
| `assets.csv`, `assets.json` | One row per stimulus: id, family, condition, size in mm, geometry. |
| `trials.csv`, `trials.json` | The 39 trials: reference and the two options, in their canonical sides. |
| `Examples_new_trials.pdf` | A4 sheet showing every reference with its options at actual size, in the layout of the original examples sheet. For people, and for checking sizes with a ruler. |

## Keep everything else as in experiment 1

Find where experiment 1 defines its families, assets and trials, and add the new ones the same
way. Do not redesign anything. In particular keep:

- the instructions and the question shown to participants;
- the screen calibration that yields `pixels_per_mm`;
- the trial layout: reference labelled A on top, the two options below it, B on the left and C on the right;
- the keyboard response and its timing fields;
- one presentation of each trial per participant (`repetition_index = 0`), in random order;
- the rule that decides `side_assignment` (`canonical` or `reversed`) on each trial;
- every column of the trial table, with the same meaning.

If experiment 1 draws its stimuli in code from parameters instead of loading files, use the
geometry section below and check the result against the SVG files.

## What is new

- **Experiment id.** Use a new `experiment_id`. `exp2-lines-with-edges` is suggested; confirm the name with the researcher.
- **Nine families (ids 9 to 17), 40 assets, 39 trials.** Family ids continue from experiment 1, which used 1 to 8.

| family_id | family_name | group_name | assets | trials |
|---|---|---|---|---|
| 9 | Plain line 1:10 | plain line | `9-A`, `9-L`, `9-P`, `9-T` | 3 |
| 10 | Plain line 1:7.07 | plain line | `10-A`, `10-L`, `10-P`, `10-T` | 3 |
| 11 | Plain line 1:5 | plain line | `11-A`, `11-L`, `11-P`, `11-T` | 3 |
| 12 | Plain line 1:3.54 | plain line | `12-A`, `12-L`, `12-P`, `12-T` | 3 |
| 13 | Plain line 1:1.77 | plain line | `13-A`, `13-L`, `13-P`, `13-T` | 3 |
| 14 | Double-headed arrow, heads in the middle of the line | objects in the middle | `14-A`, `14-L`, `14-P`, `14-T`, `14-E` | 6 |
| 15 | Snake, head in the middle of the body | objects in the middle | `15-A`, `15-L`, `15-P`, `15-T`, `15-E` | 6 |
| 16 | Double-headed arrow, heads above the line | objects above the line | `16-A`, `16-L`, `16-P`, `16-T`, `16-E` | 6 |
| 17 | Snake, head above the body | objects above the line | `17-A`, `17-L`, `17-P`, `17-T`, `17-E` | 6 |

## Conditions

The condition codes are those of experiment 1, so that the two data sets can be analysed together.

| Code | Meaning | What changes relative to the reference |
|---|---|---|
| `A` | reference | nothing |
| `L` | extension | the line is twice as long |
| `T` | thickness only | the line is twice as thick |
| `P` | proportional enlargement | everything is doubled about the line's midpoint |
| `E` | objects enlarged | the objects (arrowheads, snake head) are doubled about their own centres; the line is unchanged |

In experiment 1, `E` meant "objects at the edges enlarged". Here the objects are no longer at the
edges of the line, but the code is kept. Plain lines have no `E`.

## Assets

- **Naming** is `{family_id}-{condition}`, as in experiment 1 (`14-A`, `14-L`, ...).
- **Units.** Each SVG has `width` and `height` in mm and a `viewBox` in the same numbers, so one user unit is one millimetre.
- **Tight boxes.** There is no margin: the file's box is the bounding box of the ink. `width_mm` and `height_mm` in `assets.csv` are that box. Experiment 1 logged the same kind of box (for example `5-A` as 45 x 4.5 and `7-A` as 43.92 x 5.94), so log these values in `reference_width_mm`, `left_width_mm` and the related columns.
- **Display size.** Draw each asset at `width_mm * pixels_per_mm` by `height_mm * pixels_per_mm`. Never scale an asset to fit the screen.
- **Colours.** Shapes are black. The snake's eyes are white shapes with black pupils, drawn on top of the head, as in experiment 1.
- **`line_axis_from_top_mm`** gives the distance from the top of the box to the axis of the line. It is only needed if the researcher asks for options to be aligned on their lines (see the last section).

## Geometry, in mm

**Plain lines (families 9 to 13).** Black rectangles, 40 long. The thickness is 2^(k/2) for
k = 4, 5, 6, 7, 9, that is 4, 5.657, 8, 11.314 and 22.627. `L` is 80 by t, `T` is 40 by 2t, `P` is 80 by 2t.
The family names give the proportion thickness:length (1:10, 1:7.07, 1:5, 1:3.54, 1:1.77).

**Arrow (families 14 and 16).** A line 36 by 0.9 and two arrowheads. Each arrowhead is an isosceles
triangle 4.5 long and 4.5 high, pointing away from the line's midpoint, the same triangle as in
experiment 1. The centres of the arrowheads' boxes are 9 mm to the left and right of the line's midpoint.

- Family 14: the arrowheads sit on the line's axis, and the line continues through and past them.
- Family 16: the arrowheads' centres are 10.8 mm above the line's axis. They do not touch the line.

**Snake (families 15 and 17).** A body 36 by 1.8 and one head 7.92 by 5.94, pointing right, with the
outline and eyes of experiment 1.

- Family 15: the centre of the head's box is on the midpoint of the body, and the body continues through and past the head.
- Family 17: the centre of the head's box is above the body's midpoint, 10.8 mm above its axis. The head keeps the flat back where it joined the body in experiment 1.

**Options, for families 14 to 17.**

| Option | Line | Objects |
|---|---|---|
| `L` | 72 long, original thickness | unchanged, in the same place |
| `T` | 36 long, twice as thick | unchanged, in the same place |
| `E` | unchanged | twice as large, about their own centres |
| `P` | 72 long, twice as thick | twice as large; their centres are twice as far from the line's midpoint (18 mm sideways for the arrowheads; 21.6 mm above the axis in families 16 and 17) |

**Snake head outlines.** Experiment 1 drew the join between head and body with a rounded
connection that depends on the body's thickness, so its four snake stimuli use four slightly
different head outlines. Family 15 uses, for each option, the experiment-1 outline of the same
option, so that the head joins the body as before. Family 17, where the head is detached, uses the
reference outline for `A`, `L` and `T`, and exactly twice that outline for `E` and `P`. All of this
is already in the SVG files; it matters only if the stimuli are redrawn in code.

**Drawing order** in the files: line, then objects, then the snake's eyes, then the pupils.

## Trials

Trial ids are `{family_id}.{n}`, and the order of pairs is the one experiment 1 used.

| n | Plain lines (families 9 to 13) | Families with objects (14 to 17) |
|---|---|---|
| 1 | `L` vs `P` | `E` vs `L` |
| 2 | `L` vs `T` | `E` vs `P` |
| 3 | `P` vs `T` | `E` vs `T` |
| 4 | | `L` vs `P` |
| 5 | | `L` vs `T` |
| 6 | | `P` vs `T` |

`trials.csv` lists each trial with its canonical sides: the first-named option on the left. In
the `reversed` assignment the two are swapped. Use experiment 1's own rule to choose between them.
Store `trial_id` as text if possible; experiment 1's export shows it as a number.

## Layout

The new stimuli fit the layout of experiment 1 without changes. The widest asset is 80 mm
(`9-L`), as before, and the tallest is 45.25 mm (`13-P`), against 64 mm in
experiment 1. Check one thing by eye: in families 16 and 17 the box includes the empty space
between the objects and the line, so make sure the reference and the options still keep a clear
gap between them.

## Acceptance checks

1. Each participant gets exactly 39 trials, each trial once.
2. For every trial, the logged widths and heights in mm equal the values in `assets.csv` to within 0.01.
3. On a calibrated screen, a stimulus measured with a ruler matches `Examples_new_trials.pdf` printed at 100 %.
4. `chosen_label` is B for the left option and C for the right one, and both side assignments occur.
5. `experiment_id`, `family_id`, `family_name`, `group_name`, the asset ids and the condition codes are written as listed here.
6. Experiment 1 still loads and runs unchanged.

## Questions to put to the researcher, not to decide alone

- The name of the new `experiment_id`.
- Whether participants of experiment 1 should be excluded on Prolific.
- In families 16 and 17 the options have different heights. Experiment 1's layout presumably centres each option on its box, which puts the lines of the two options at slightly different heights. If the researcher prefers the lines level, align on `line_axis_from_top_mm` instead.
- The number of participants.

## How the files were checked

Every PNG was measured and agrees with `assets.csv` to within 0.06 mm (one pixel at 600 dpi is
0.04 mm). The printed size of every reference on the examples sheet was measured and agrees with
its specification to within 0.06 mm. The arrowheads and the snake head were taken as vector
outlines from the original examples sheet.
