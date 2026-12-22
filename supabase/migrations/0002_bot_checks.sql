-- Attention / automation checks (run once in the Supabase SQL editor after
-- 0001_experiment_tables.sql; safe to re-run). Nothing here blocks or changes
-- what a participant sees: the app only sends what was answered, and this
-- migration classifies it on the server so that the correct answer of the
-- trap question is not in the page code.
--
-- New columns on both *_sessions tables (one value per session; trial rows
-- join on session_id):
--   ai_check_answer      the option the participant chose on the final question
--   ai_check             'correct' / 'trap' / 'other' (set here, from the answer)
--   hidden_field_filled  true when the never-visible text field had content
--                        (the content itself is not stored)
--   auto_webdriver       navigator.webdriver was true (browser automation)
--   untrusted_events     synthetic input events seen (scripted, not from a device)
--   pointer_moves        trusted pointer-move events during the session
--   pointer_clicks       trusted pointer-down events during the session
-- The *_latest_sessions views are recreated so that they carry the new columns.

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
  foreach p in array array['lines_with_edges', 'similarity_with_rotation'] loop
    execute format('alter table %I add column if not exists ai_check_answer text, add column if not exists ai_check text, add column if not exists hidden_field_value text, add column if not exists hidden_field_filled boolean, add column if not exists auto_webdriver boolean, add column if not exists untrusted_events integer, add column if not exists pointer_moves integer, add column if not exists pointer_clicks integer', p || '_sessions');
    execute format('drop trigger if exists classify_checks on %I', p || '_sessions');
    execute format('create trigger classify_checks before insert on %I for each row execute function public.classify_checks()', p || '_sessions');
    execute format('create or replace view %I with (security_invoker = true) as select distinct on (session_id) * from %I order by session_id, attempt desc', p || '_latest_sessions', p || '_sessions');
    execute format('revoke all on %I from anon, authenticated', p || '_latest_sessions');
  end loop;
end $$;
