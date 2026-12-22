-- Tables for the Prolific runs (December 2026 onwards), separate from the
-- pilot tables of 0001. Run once in the Supabase SQL editor (Dashboard ->
-- SQL Editor -> New query -> paste -> Run); safe to re-run. Self-contained:
-- it does not need 0002 (which only adds the same check columns to the pilot
-- tables, should you want them there).
--
--   lines_with_edges_prolific_sessions / _trials / _latest_sessions
--   similarity_with_rotation_prolific_sessions / _trials / _latest_sessions
--
-- Same columns as the pilot tables plus the automation / attention checks
-- (ai_check_answer -> ai_check 'correct' / 'trap' / 'other' and
-- hidden_field_value -> hidden_field_filled, both set by a trigger on the
-- server; auto_webdriver, untrusted_events, pointer_moves, pointer_clicks).
-- record_rows() is replaced so that the browser can insert into the new
-- tables too; the anon key still has no table privileges.

do $$
declare p text;
begin
  foreach p in array array['lines_with_edges_prolific', 'similarity_with_rotation_prolific'] loop
    execute format($f$
      create table if not exists %I (
        id uuid primary key default gen_random_uuid(),
        created_at timestamptz not null default now(),
        session_id text not null,
        attempt integer not null,
        experiment_id text not null,
        experiment_name text,
        participant_id text,
        url_parameters jsonb,
        protocol_version text,
        stimulus_set_version text,
        layout_version text,
        submitted_status text not null check (submitted_status in ('complete', 'abandoned')),
        completion_status text,
        trials_completed integer,
        trials_total integer,
        started_at timestamptz,
        consented_at timestamptz,
        first_trial_at timestamptz,
        ended_at timestamptz,
        pixels_per_mm double precision,
        card_width_px double precision,
        design jsonb,
        calibration jsonb,
        environment_at_start jsonb,
        environment_at_end jsonb,
        storage_available boolean,
        age integer,
        gender text,
        ai_check_answer text,
        ai_check text,
        hidden_field_value text,
        hidden_field_filled boolean,
        auto_webdriver boolean,
        untrusted_events integer,
        pointer_moves integer,
        pointer_clicks integer,
        record jsonb,
        unique (session_id, attempt)
      )$f$, p || '_sessions');
    -- Columns added after the first version (no-ops on a fresh install).
    execute format('alter table %I add column if not exists age integer', p || '_sessions');
    execute format('alter table %I add column if not exists gender text', p || '_sessions');

    execute format($f$
      create table if not exists %I (
        id bigint generated always as identity primary key,
        created_at timestamptz not null default now(),
        session_id text not null,
        experiment_id text not null,
        participant_id text,
        presentation_index integer not null,
        trial_id text not null,
        family_id integer,
        family_name text,
        group_name text,
        repetition_index integer,
        reference_asset_id text,
        left_asset_id text,
        right_asset_id text,
        left_condition text,
        right_condition text,
        side_assignment text,
        chosen_side text,
        chosen_label text,
        chosen_condition text,
        chosen_asset_id text,
        response_method text,
        reaction_time_ms double precision,
        stimulus_onset_at timestamptz,
        response_at timestamptz,
        attempts integer,
        interruptions jsonb,
        pixels_per_mm double precision,
        viewport jsonb,
        reference_width_mm double precision,
        reference_height_mm double precision,
        left_width_mm double precision,
        left_height_mm double precision,
        right_width_mm double precision,
        right_height_mm double precision,
        unique (session_id, presentation_index)
      )$f$, p || '_trials');

    -- No direct access for the API roles; row level security on as well.
    -- (An earlier version of this file granted anon an insert policy; drop it.)
    execute format('alter table %I enable row level security', p || '_sessions');
    execute format('alter table %I enable row level security', p || '_trials');
    execute format('drop policy if exists anon_insert on %I', p || '_sessions');
    execute format('drop policy if exists anon_insert on %I', p || '_trials');
    execute format('revoke all on %I from anon, authenticated', p || '_sessions');
    execute format('revoke all on %I from anon, authenticated', p || '_trials');
    execute format('create index if not exists %I on %I (session_id)', p || '_trials_session_idx', p || '_trials');
    execute format('create index if not exists %I on %I (session_id)', p || '_sessions_session_idx', p || '_sessions');

    -- Latest attempt per session, for analysis. Not readable with the anon key.
    execute format('create or replace view %I with (security_invoker = true) as select distinct on (session_id) * from %I order by session_id, attempt desc', p || '_latest_sessions', p || '_sessions');
    execute format('revoke all on %I from anon, authenticated', p || '_latest_sessions');
  end loop;
end $$;


create or replace function public.classify_checks()
returns trigger
language plpgsql
as $$
declare
  correct text;
begin
  correct := case
    when TG_TABLE_NAME in ('lines_with_edges_sessions', 'lines_with_edges_prolific_sessions', 'lines_with_edges_study_2_prolific_sessions', 'lines_with_edges_study_3_prolific_sessions') then 'Lines and simple figures'
    when TG_TABLE_NAME in ('similarity_with_rotation_sessions', 'similarity_with_rotation_prolific_sessions') then 'Figures made of small squares'
  end;
  new.ai_check := case
    when new.ai_check_answer is null then null
    when new.ai_check_answer = correct then 'correct'
    when new.ai_check_answer = 'Written stories' then 'trap'
    else 'other'
  end;
  new.hidden_field_filled := case when new.hidden_field_value is null then null else length(btrim(new.hidden_field_value)) > 0 end;
  new.hidden_field_value := null;
  if new.untrusted_events < 0 then new.untrusted_events := null; end if;
  if new.pointer_moves < 0 then new.pointer_moves := null; end if;
  if new.pointer_clicks < 0 then new.pointer_clicks := null; end if;
  return new;
end
$$;

do $$
declare p text;
begin
  foreach p in array array['lines_with_edges_prolific', 'similarity_with_rotation_prolific'] loop
    execute format('drop trigger if exists classify_checks on %I', p || '_sessions');
    execute format('create trigger classify_checks before insert on %I for each row execute function public.classify_checks()', p || '_sessions');
  end loop;
end $$;

create or replace function public.record_rows(p_table text, p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  cols text;
  n integer;
begin
  if p_table not in ('lines_with_edges_sessions', 'lines_with_edges_trials', 'similarity_with_rotation_sessions', 'similarity_with_rotation_trials',
                     'lines_with_edges_prolific_sessions', 'lines_with_edges_prolific_trials', 'similarity_with_rotation_prolific_sessions', 'similarity_with_rotation_prolific_trials',
                     'lines_with_edges_study_2_prolific_sessions', 'lines_with_edges_study_2_prolific_trials',
                     'lines_with_edges_study_3_prolific_sessions', 'lines_with_edges_study_3_prolific_trials') then
    raise exception 'record_rows: unknown table %', p_table using errcode = '22023';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 or jsonb_array_length(p_rows) > 500 then
    raise exception 'record_rows: p_rows must be a non-empty array of at most 500 rows' using errcode = '22023';
  end if;
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols
    from information_schema.columns
    where table_schema = 'public' and table_name = p_table and column_name not in ('id', 'created_at');
  execute format('insert into public.%I (%s) select %s from jsonb_populate_recordset(null::public.%I, $1) on conflict do nothing', p_table, cols, cols, p_table) using p_rows;
  get diagnostics n = row_count;
  return n;
end
$$;
revoke all on function public.record_rows(text, jsonb) from public;
grant execute on function public.record_rows(text, jsonb) to anon, authenticated;
