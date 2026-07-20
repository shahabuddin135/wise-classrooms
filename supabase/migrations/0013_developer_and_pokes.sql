-- 0013_developer_and_pokes.sql
-- Two additions:
--   1. profiles.last_seen_at — lightweight presence for live active-user counts.
--   2. teacher_pokes — a fun, harmless "poke your teacher" counter + leaderboard.
-- No developer-admin table: developer access is an env allowlist checked in the
-- app layer (SUPERADMIN_EMAILS), never stored in the database.

-- ---------------------------------------------------------------------------
-- Presence
-- ---------------------------------------------------------------------------
alter table profiles add column if not exists last_seen_at timestamptz;
create index if not exists profiles_last_seen_idx
  on profiles (last_seen_at) where last_seen_at is not null;

-- ---------------------------------------------------------------------------
-- Teacher pokes
-- ---------------------------------------------------------------------------
create table if not exists teacher_pokes (
  id         uuid primary key default gen_random_uuid(),
  portal_id  uuid not null references portals (id) on delete cascade,
  teacher_id uuid not null references profiles (id) on delete cascade,
  poker_id   uuid not null references profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists teacher_pokes_teacher_idx on teacher_pokes (teacher_id);
create index if not exists teacher_pokes_portal_idx on teacher_pokes (portal_id, created_at desc);

alter table teacher_pokes enable row level security;

-- Members of a portal may read its pokes (to render the class poke board).
-- Inserts go only through poke_teacher() (SECURITY DEFINER); no client policy.
drop policy if exists pokes_select_members on teacher_pokes;
create policy pokes_select_members on teacher_pokes
  for select using (is_portal_member(portal_id));

-- Record one poke. Validates the poker is an active member and the target is an
-- active teacher (owner/admin) of the SAME portal. Returns the target's new poke
-- total in that portal. SECURITY DEFINER so the insert isn't blocked by RLS.
create or replace function poke_teacher(p_portal uuid, p_teacher uuid)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count bigint;
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED'; end if;
  if auth.uid() = p_teacher then raise exception 'SELF_POKE'; end if;

  if not exists (
    select 1 from portal_members
    where portal_id = p_portal and user_id = auth.uid() and status = 'active'
  ) then raise exception 'NOT_MEMBER'; end if;

  if not exists (
    select 1 from portal_members
    where portal_id = p_portal and user_id = p_teacher
      and status = 'active' and role in ('owner', 'admin')
  ) then raise exception 'NOT_TEACHER'; end if;

  insert into teacher_pokes (portal_id, teacher_id, poker_id)
  values (p_portal, p_teacher, auth.uid());

  select count(*) into v_count
  from teacher_pokes where portal_id = p_portal and teacher_id = p_teacher;
  return v_count;
end;
$$;

-- Poke totals per teacher for a portal (for the class poke board).
create or replace function portal_poke_counts(p_portal uuid)
returns table (teacher_id uuid, pokes bigint)
language sql
stable
security definer
set search_path = public
as $$
  select teacher_id, count(*)::bigint
  from teacher_pokes
  where portal_id = p_portal
  group by teacher_id;
$$;
