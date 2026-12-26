# 4. Analysis notes

These notes describe what the data can answer and the choices to make before
analysing. The research questions are stated as the design implies them;
confirm them with the researcher.

## Unit of analysis

One response per participant per screen (question). In experiment 1 every
participant answers each of the 33 questions once; in experiment 2 each of the
48. The dependent variable is `chosen_condition` (which transformation of the
reference was judged more similar), with `reaction_time_ms` as a secondary
measure. Responses are binary per screen; proportions arise across
participants. `pair_type` (from the loader or query 3) names the comparison.

## Experiment 1: Lines with edges

Each screen asks whether similarity to the reference survives one
transformation better than another. With the conditions L (length doubled),
P (everything doubled), T (thickness doubled) and, for the three figures with
edge objects, E (edges doubled), the pair types are:

| Pair | Contrast | Figures |
|---|---|---|
| L vs P | extension of the body against proportional enlargement | all eight |
| L vs T | extension against thickening at the same length | all eight |
| P vs T | proportional enlargement against thickening only | all eight |
| E vs L, E vs P, E vs T | an edge-only change against each body change | arrow, vertical end lines, snake |

Suggested analyses:

1. **Per question**: proportion choosing each condition with a binomial
   confidence interval and a test against 0.5 (query 3 gives the counts).
2. **Per figure, scaling**: every figure has all pairs of its three or four
   conditions, a complete paired-comparison design. A Bradley-Terry or
   Thurstone Case V model gives each condition a position on a "similarity to
   A" scale per figure, and group-level transitivity can be checked.
3. **Across figures**: the four plain lines differ only in thickness (1, 2,
   16, 32 mm; aspect ratios 1:40 to 1:1.25), so the L/P/T preferences can be
   related to the reference's thickness-to-length ratio; the three figures
   with edge objects (abstract arrowheads and bars, the snake's head) show
   whether edges change the picture; the curve tests the same contrasts on a
   bent body. A mixed-effects logistic regression with a random intercept per
   participant is the standard tool; with few participants, report
   proportions per figure with intervals.
4. **Reaction time**: median per participant and pair type (log RT for
   models); compare pair types and figures; relate to choice. Exclude
   interrupted screens and consider trimming extreme values (for example
   below 200 ms or above 10 s), stating the rule.
5. **Controls**: side bias (`chosen_side`, expected 0.5), effect of
   `response_method`, order effects (`presentation_index`).

Demographics were asked only in the pilot run of experiment 1 (the Prolific
runs have none; Prolific supplies them).

## Experiment 2: Similarity with rotation

Each of the 16 questions has three comparisons (sub, whole, shape) and all
three pairwise screens, so the same per-question scaling applies: estimate for
every question which rotation (of the sub-shapes, of the whole figure, of the
global shape only) preserves similarity best.

From 26 December 2026 every participant gives up to four answers per question
(two side orders, twice), in two blocks whose order is counterbalanced:
model participant as a random effect, check side bias and consistency from
the repeats, and test `first_block` as a between-participants factor. Leave
out `phase = 'training'`. Report how many trials had `no response`, per
participant and per question, and fix the exclusion rule for participants
with many of them before looking at the choices.

| Pair | Contrast |
|---|---|
| sub vs whole | rotating only the sub-shapes against rotating everything |
| sub vs shape | rotating only the sub-shapes against rotating only the global shape |
| whole vs shape | rotating everything against rotating only the global shape |

Structure to exploit: the four groups (`group_name`: squares and diamonds;
triangles; squares and triangles; diamonds and triangles), the base shape
and the sub-shape of each reference (`assets.csv`: `shape`, `sub_shape`),
and the fact that a reference with a rotated base (diamond, rotated triangle)
has comparisons whose bounding boxes are smaller rather than larger
(`figure_width_mm`). Note that some drawings appear in several questions in
different roles (for example S003 is the reference of question 3 and a
comparison in questions 1, 2 and 4), which is a feature of the design, not an
error. No demographics and no control question in this experiment.

## Experiment 3: Lines with edges 2

The same pair types and analyses as experiment 1, on the new figures. Two
questions are specific to this set: how the L/P/T preferences change as the
reference's thickness:length ratio runs from 1:10 to 1:1.77 (families 9 to
13, continuing experiment 1's 1:40 to 1:1.25 plain lines, so the two sets
together cover 1:40 to 1:1.25 in nine steps), and whether an object that
sits in the middle of the line (families 14, 15) or floats above it (16, 17)
behaves like the edge objects of experiment 1 (families 5 to 7). Family ids
do not overlap between the two experiments, so the trial tables can be
concatenated (keep `experiment_id`).

## Experiment 4: Lines with edges 3

Families 5, 6 and 7 repeat experiment 1's screens exactly (same files, same
trial ids), so their answers can be pooled with experiment 1's; a participant
may appear in both runs only if the recruitment did not exclude experiment
1's participants, so check the overlap on `participant_id` before pooling.
The new families test where the object sits relative to the line: above its
ends (18), on a line that continues past them (19), with no line at all (20),
in the middle with a smooth join (21), and an upright figure with meaning
(22). The main comparison is E (objects enlarged) against the body changes
L, P and T across these placements and against experiment 1's edge objects
(5 to 7) and experiment 3's middle and floating objects (14 to 17). Family
20 has no T option and family 19 no L vs P screen; family 22's screens are
E vs L, E vs P and E vs T only.

## Joining the experiments

Prolific supplies the participant id (`participant_id` is the Prolific id).
Join on it; the pilot runs used a typed 8-digit code instead. Expect some
ids present in only one experiment. Report the overlap.

## Exclusions and data quality

- Sessions: latest attempt, completed, one per code (doc 2). Report how many
  abandoned sessions and repeat runs there were.
- Test runs: rows created before dissemination and codes the researcher
  used for testing.
- Screens: flag `interrupted`; report results with and without them if they
  are more than a handful.
- Calibration: implausible `pixels_per_mm` means objects were not at the
  intended physical size; consider excluding or at least reporting.
- Device: `max_touch_points > 1` with a Macintosh user agent is an iPad;
  `response_method` distinguishes taps/clicks from keys.
- Very fast responses (well under 200 ms) are unlikely to be judgments.
- Automation and attention flags (sessions table, from December 2026):
  `ai_check = 'trap'` is strong evidence of an automated agent, because a
  person cannot see the note that names that option; `ai_check = 'other'`
  is a wrong answer without the trap and points to inattention, not a bot;
  `hidden_field_filled = true` is weak on its own (browser autofill can fill
  it); the counters (`auto_webdriver`, `untrusted_events`, `pointer_moves`,
  `pointer_clicks`) mean something only in combination, for example zero
  pointer moves on a desktop together with another flag. Decide the exclusion
  rule before looking at the choices and report how many sessions it removes.
- There are no repeated screens (except in experiment 2), so consistency cannot be measured within a
  participant; reaction time and side bias are the other quality signals.

## Reporting

Number of participants per experiment (and in both), the per-question table
of proportions with intervals, the per-family or per-question scale values,
model estimates where used, and median reaction times. The stimulus PDFs in
`stimuli/` show every question in the researcher's grouping and can
illustrate the results.
