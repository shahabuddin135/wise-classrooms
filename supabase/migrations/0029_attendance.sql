-- ---------------------------------------------------------------------------
-- 0029 — Attendance for online classes
--
-- Students tap "I'm here" while the class is on; the teacher confirms the rest
-- afterwards. Both write through SECURITY DEFINER functions, never directly:
-- the window, the roles and the XP all live in one place, so a student calling
-- the API by hand cannot mark themselves present for next week's class or award
-- themselves points.
--
-- A teacher's mark always wins over a self check-in. Changing a mark moves the
-- XP with it (award, then reverse) exactly like an assignment approval does.
-- ---------------------------------------------------------------------------

create type attendance_status as enum ('present', 'late', 'absent', 'excused');
create type attendance_source as enum ('self', 'teacher');

create table class_attendance (
  id               uuid primary key default gen_random_uuid(),
  portal_id        uuid not null references portals (id) on delete cascade,
  class_session_id uuid not null,
  user_id          uuid not null references profiles (id) on delete cascade,
  status           attendance_status not null,
  -- Who put this row here: the student tapping in, or a teacher.
  source           attendance_source not null default 'teacher',
  note             text,
  marked_by        uuid references profiles (id),
  marked_at        timestamptz not null default now(),
  created_at       timestamptz not null default now(),
  unique (class_session_id, user_id),
  -- Same guard as class content (P8): a class from another portal cannot be
  -- attached, and deleting a class takes its attendance with it.
  foreign key (portal_id, class_session_id)
    references class_sessions (portal_id, id) on delete cascade
);

create index class_attendance_portal_user_idx on class_attendance (portal_id, user_id);
create index class_attendance_class_idx on class_attendance (class_session_id);

-- Attendance joins the same XP ledger as assignments and quizzes.
alter type xp_event_type add value if not exists 'class_attended';
alter table xp_events add column if not exists class_session_id uuid;

-- ---------------------------------------------------------------------------
-- RLS — a student sees their own record, a teacher sees the class's.
-- There is no insert/update/delete policy on purpose: every write goes through
-- the functions below.
-- ---------------------------------------------------------------------------
alter table class_attendance enable row level security;

create policy class_attendance_select on class_attendance for select using (
  user_id = auth.uid() or is_active_admin(portal_id)
);

-- ---------------------------------------------------------------------------
-- XP for turning up: 5 for present, 3 for late, nothing for absent or excused.
-- Idempotent and reversible — the net already paid for this class is read back
-- from the ledger, so marking present → absent → present pays exactly once.
-- ---------------------------------------------------------------------------
create or replace function sync_attendance_xp(
  p_portal uuid,
  p_class uuid,
  p_user uuid,
  p_status attendance_status
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target integer;
  v_net    integer;
  v_count  integer;
  v_delta  integer;
  v_key    text;
begin
  v_target := case p_status when 'present' then 5 when 'late' then 3 else 0 end;

  select coalesce(sum(amount), 0), count(*)
    into v_net, v_count
    from xp_events
   where portal_id = p_portal
     and user_id = p_user
     and class_session_id = p_class
     and event_type in ('class_attended', 'xp_reversal');

  v_delta := v_target - v_net;
  if v_delta = 0 then return; end if;

  v_key := 'attendance:' || p_class::text || ':' || p_user::text || ':' || v_count::text;
  perform award_xp(
    p_portal, p_user, v_delta,
    (case when v_delta > 0 then 'class_attended' else 'xp_reversal' end)::xp_event_type,
    null, null, null, auth.uid(),
    case when v_delta > 0 then 'Came to the class' else 'Attendance corrected' end,
    v_key
  );
  update xp_events set class_session_id = p_class
   where portal_id = p_portal and idempotency_key = v_key;
end;
$$;

revoke execute on function sync_attendance_xp(uuid, uuid, uuid, attendance_status) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- attendance_check_in — the student's "I'm here".
--
-- Open from 15 minutes before the class until 30 minutes after it ends, so a
-- student cannot tap in for a class they are not in the middle of. Anyone who
-- taps more than 10 minutes in is recorded late, which is the honest answer and
-- is what makes the record worth anything to a parent.
-- ---------------------------------------------------------------------------
create or replace function attendance_check_in(p_class uuid)
returns class_attendance
language plpgsql
security definer
set search_path = public
as $$
declare
  v_class  class_sessions;
  v_row    class_attendance;
  v_opens  timestamptz;
  v_closes timestamptz;
  v_status attendance_status;
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED'; end if;

  select * into v_class from class_sessions where id = p_class;
  if not found or not v_class.is_published then raise exception 'NOT_FOUND'; end if;
  if not is_portal_member(v_class.portal_id) then raise exception 'NOT_MEMBER'; end if;
  if v_class.status = 'cancelled' then raise exception 'CLASS_CANCELLED'; end if;

  v_opens  := v_class.starts_at - interval '15 minutes';
  v_closes := v_class.starts_at + make_interval(mins => v_class.duration_minutes) + interval '30 minutes';
  if now() < v_opens then raise exception 'TOO_EARLY'; end if;
  if now() > v_closes then raise exception 'TOO_LATE'; end if;

  -- A teacher has already decided about this student; leave it alone.
  select * into v_row from class_attendance
   where class_session_id = p_class and user_id = auth.uid();
  if found and v_row.source = 'teacher' then return v_row; end if;

  v_status := case when now() > v_class.starts_at + interval '10 minutes' then 'late' else 'present' end;

  insert into class_attendance (portal_id, class_session_id, user_id, status, source, marked_by)
  values (v_class.portal_id, p_class, auth.uid(), v_status, 'self', auth.uid())
  on conflict (class_session_id, user_id) do update
     set status = excluded.status, source = 'self', marked_by = auth.uid(), marked_at = now()
  returning * into v_row;

  perform sync_attendance_xp(v_class.portal_id, p_class, auth.uid(), v_status);
  return v_row;
end;
$$;

-- ---------------------------------------------------------------------------
-- attendance_mark — the teacher's roster. One row, or the whole class at once.
-- ---------------------------------------------------------------------------
create or replace function attendance_mark(
  p_class uuid,
  p_user uuid,
  p_status attendance_status,
  p_note text default null
)
returns class_attendance
language plpgsql
security definer
set search_path = public
as $$
declare
  v_class class_sessions;
  v_row   class_attendance;
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED'; end if;

  select * into v_class from class_sessions where id = p_class;
  if not found then raise exception 'NOT_FOUND'; end if;
  if not is_active_admin(v_class.portal_id) then raise exception 'FORBIDDEN'; end if;
  -- Only someone in this classroom can be on its register.
  if not exists (
    select 1 from portal_members
     where portal_id = v_class.portal_id and user_id = p_user and status = 'active'
  ) then raise exception 'NOT_MEMBER'; end if;

  insert into class_attendance (portal_id, class_session_id, user_id, status, source, note, marked_by)
  values (v_class.portal_id, p_class, p_user, p_status, 'teacher', nullif(btrim(coalesce(p_note, '')), ''), auth.uid())
  on conflict (class_session_id, user_id) do update
     set status = excluded.status,
         source = 'teacher',
         note = excluded.note,
         marked_by = auth.uid(),
         marked_at = now()
  returning * into v_row;

  perform sync_attendance_xp(v_class.portal_id, p_class, p_user, p_status);
  return v_row;
end;
$$;

create or replace function attendance_mark_many(p_class uuid, p_marks jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  m jsonb;
  v_done integer := 0;
begin
  if jsonb_typeof(p_marks) <> 'array' then raise exception 'INVALID_MARKS'; end if;
  if jsonb_array_length(p_marks) > 300 then raise exception 'TOO_MANY'; end if;

  for m in select * from jsonb_array_elements(p_marks) loop
    perform attendance_mark(
      p_class,
      (m->>'user_id')::uuid,
      (m->>'status')::attendance_status,
      m->>'note'
    );
    v_done := v_done + 1;
  end loop;
  return v_done;
end;
$$;

grant execute on function attendance_check_in(uuid) to authenticated;
grant execute on function attendance_mark(uuid, uuid, attendance_status, text) to authenticated;
grant execute on function attendance_mark_many(uuid, jsonb) to authenticated;
revoke execute on function attendance_check_in(uuid) from anon;
revoke execute on function attendance_mark(uuid, uuid, attendance_status, text) from anon;
revoke execute on function attendance_mark_many(uuid, jsonb) from anon;
