# Supabase storage

All studies record to Supabase through the project's REST API, directly
from the participant's browser with the anon (publishable) key. That key has
no access to the tables themselves; it can only call the database function
`record_rows(table, rows)`, which inserts and ignores duplicates. Nothing can
be read, changed or deleted with it.

## One-time setup

1. In the Supabase dashboard open **SQL Editor → New query**, paste the whole
   of `migrations/0001_experiment_tables.sql` and run it, then do the same
   with `migrations/0003_prolific_tables.sql`, which creates the tables of the
   Prolific runs (`*_prolific_*`, with the final-question and automation
   flags classified on the server) and lets the browser write to them.
   `0002_bot_checks.sql` adds the same flags to the pilot tables (optional).
   Then run `migrations/0004_lines_with_edges_study_2_tables.sql` for study 3
   (Lines with edges 2) and `migrations/0005_lines_with_edges_study_3_tables.sql`
   for study 4 (Lines with edges 3). Each creates, for its experiment, a `*_sessions`
   and a `*_trials` table and a `*_latest_sessions` view:
   - `lines_with_edges_prolific_sessions`, `lines_with_edges_prolific_trials`, `lines_with_edges_prolific_latest_sessions`
   - `similarity_with_rotation_prolific_sessions`, `similarity_with_rotation_prolific_trials`, `similarity_with_rotation_prolific_latest_sessions`
   - `lines_with_edges_study_2_prolific_sessions`, `lines_with_edges_study_2_prolific_trials`, `lines_with_edges_study_2_prolific_latest_sessions` (0004)
   - `lines_with_edges_study_3_prolific_sessions`, `lines_with_edges_study_3_prolific_trials`, `lines_with_edges_study_3_prolific_latest_sessions` (0005, study 4 at `/4/`)

   Each file is safe to run again, and must be run again after an update that
   adds columns (such as `age` and `gender`); rows sent before that lack those
   columns but keep the values inside `record`. Every file carries the same
   copy of the insert function `record_rows`, which accepts the tables of all
   studies, so re-running an older file does not lock a newer study out; after
   any re-run, finish with the newest file (currently 0005) all the same.
2. The project URL and publishable (anon) key are in `site/1/config.js`,
   `site/2/config.js`, `site/3/config.js` and `site/4/config.js` (`storage.supabase.url`, `storage.supabase.anonKey`)
   with `storage.mode: 'supabase'`. If the key is ever rotated, update all
   four files and push; GitHub Pages redeploys.
3. Run through each experiment once and check **Table Editor** for the rows.

## What is stored

- `*_trials`: one row per answered screen, unique on `session_id` +
  `presentation_index`. Columns include the question (`trial_id`,
  `family_id`, `family_name`), what was shown where (`left_condition`,
  `right_condition`, asset ids, `side_assignment`), the answer
  (`chosen_side`, `chosen_condition`, `chosen_asset_id`, `response_method`),
  `reaction_time_ms` (from stimulus onset, monotonic clock), timestamps,
  `attempts` and `interruptions`, and the calibration (`pixels_per_mm`).
- `*_sessions`: one row per send (`attempt`), with the participant id,
  `age` and `gender` where the study asks for them, versions, design
  (including the randomisation `seed`), calibration, environment and the full
  session JSON in `record`. A participant who leaves
  mid-study produces a row with `submitted_status = 'abandoned'`; completion
  produces `'complete'`. Use `*_latest_sessions` (latest attempt per session)
  for analysis.

Re-sends are harmless: trial rows that already exist are ignored, and session
rows are append-only. See `../docs/EXPERIMENT_DATA.md` for every field.

## Useful queries

```sql
-- choices per question, experiment 1
select trial_id, chosen_condition, count(*) from lines_with_edges_prolific_trials group by 1, 2 order by 1, 2;

-- median reaction time per relation, experiment 2
select chosen_condition, percentile_cont(0.5) within group (order by reaction_time_ms) as median_rt_ms
from similarity_with_rotation_prolific_trials group by 1;

-- completed sessions only
select * from lines_with_edges_prolific_latest_sessions where submitted_status = 'complete';
```
