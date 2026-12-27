-- Study 2, "Similarity with rotation": the design with two blocks, training
-- and a time limit per trial. Run once in the Supabase SQL editor (Dashboard ->
-- SQL Editor -> New query -> paste -> Run), before recruiting; safe to
-- re-run. Run 0003 first (its tables must exist). Touches only this study's
-- Prolific tables; nothing of the Lines studies changes.
--
-- New columns, trials table:
--   block_number     1 or 2, the block the trial belongs to
--   phase            'training' or 'main'
--   response_status  'answered', or 'no response' when the time ran out (then
--                    the chosen_* columns and reaction_time_ms are empty)
--   time_limit_ms    the time limit that was in force
-- Sessions table:
--   first_block           the group shown first
--   sound_check           'passed', or 'not passed' when the participant left before
--   sound_check_attempts  how many answers it took (1 = right at once); the
--                         answers themselves are in record.sound_check
alter table public.similarity_with_rotation_prolific_trials add column if not exists block_number integer;
alter table public.similarity_with_rotation_prolific_trials add column if not exists phase text;
alter table public.similarity_with_rotation_prolific_trials add column if not exists response_status text;
alter table public.similarity_with_rotation_prolific_trials add column if not exists time_limit_ms integer;
alter table public.similarity_with_rotation_prolific_sessions add column if not exists first_block text;
alter table public.similarity_with_rotation_prolific_sessions add column if not exists sound_check text;
alter table public.similarity_with_rotation_prolific_sessions add column if not exists sound_check_attempts integer;

-- The view lists its columns when it is made, so make it again.
create or replace view public.similarity_with_rotation_prolific_latest_sessions with (security_invoker = true) as
  select distinct on (session_id) * from public.similarity_with_rotation_prolific_sessions order by session_id, attempt desc;
revoke all on public.similarity_with_rotation_prolific_latest_sessions from anon, authenticated;

-- Half of the participants start with each block. The page asks for its first
-- block when a participant presses Continue on the instructions; the answer
-- is the block with fewer participants so far: those who finished, plus those
-- who started in the last 45 minutes and may still finish. Ties are a coin flip.
create table if not exists public.similarity_with_rotation_block_orders (
  session_id text primary key check (length(session_id) between 1 and 64),
  first_block text not null,
  assigned_at timestamptz not null default now()
);
alter table public.similarity_with_rotation_block_orders enable row level security;
revoke all on public.similarity_with_rotation_block_orders from anon, authenticated;

create or replace function public.assign_similarity_with_rotation_first_block(p_session_id text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  chosen text;
begin
  perform pg_advisory_xact_lock(hashtext('similarity_with_rotation_block_orders')); -- one at a time, so simultaneous starts alternate
  select o.first_block into chosen from similarity_with_rotation_block_orders o where o.session_id = p_session_id;
  if chosen is not null then return chosen; end if;
  select g.name into chosen
    from (values ('texture'), ('four figurative parts')) as g(name)
    left join similarity_with_rotation_block_orders o on o.first_block = g.name
      and (o.assigned_at > now() - interval '45 minutes'
           or exists (select 1 from similarity_with_rotation_prolific_sessions s where s.session_id = o.session_id and s.completion_status = 'complete'))
    group by g.name
    order by count(o.session_id), random()
    limit 1;
  insert into similarity_with_rotation_block_orders (session_id, first_block) values (p_session_id, chosen);
  return chosen;
end
$$;
revoke all on function public.assign_similarity_with_rotation_first_block(text) from public;
grant execute on function public.assign_similarity_with_rotation_first_block(text) to anon, authenticated;
