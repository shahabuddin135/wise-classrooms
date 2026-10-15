-- ---------------------------------------------------------------------------
-- 0032 — The weekly round (MEMORY D45)
--
-- Every week the teacher sends each family one honest note, drafted by the app
-- from what the classroom already records and edited by the teacher. The app
-- never sends anything itself: the teacher's own WhatsApp does. This migration
-- keeps the record of what went home (weekly_notes), and the private link a
-- family can open to see the facts behind the note (family_links + one report
-- function, so the public page needs no service key).
-- ---------------------------------------------------------------------------

-- What went home, once per student per week. week_start is the Monday of the
-- week in the classroom's own timezone.
create table weekly_notes (
  id          uuid primary key default gen_random_uuid(),
  portal_id   uuid not null references portals (id) on delete cascade,
  user_id     uuid not null references profiles (id) on delete cascade,
  week_start  date not null check (extract(isodow from week_start) = 1),
  body        text not null check (char_length(btrim(body)) between 1 and 2000),
  status      text not null check (status in ('sent', 'skipped')),
  channel     text check (channel is null or channel in ('whatsapp', 'copied')),
  -- The numbers the note was based on, so last month's note can be read with
  -- last month's facts.
  signals     jsonb,
  created_by  uuid references profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (portal_id, user_id, week_start)
);

create index weekly_notes_portal_week_idx on weekly_notes (portal_id, week_start);

create trigger weekly_notes_set_updated_at
  before update on weekly_notes
  for each row execute function set_updated_at();

alter table weekly_notes enable row level security;

-- A student reads the notes that were actually sent about them, never a
-- skipped draft; teachers read their classroom's.
create policy weekly_notes_select on weekly_notes for select using (
  (user_id = auth.uid() and status = 'sent') or is_active_admin(portal_id)
);

-- A private link per student for their family. Only the SHA-256 of the token
-- is stored. The server makes the token as an HMAC of the link's id under a
-- key of its own, so it can show the link again next week without the
-- database ever holding a working token.
create table family_links (
  id             uuid primary key default gen_random_uuid(),
  portal_id      uuid not null references portals (id) on delete cascade,
  user_id        uuid not null references profiles (id) on delete cascade,
  token_hash     text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_by     uuid references profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  revoked_at     timestamptz,
  last_opened_at timestamptz
);

-- At most one live link per student per classroom.
create unique index family_links_one_live_idx on family_links (portal_id, user_id) where revoked_at is null;

alter table family_links enable row level security;
create policy family_links_select on family_links for select using (is_active_admin(portal_id));

-- ---------------------------------------------------------------------------
-- A teacher of the classroom, on a saved account, writing about one of its
-- active students (MEMORY D46: notes to families are for saved accounts).
-- ---------------------------------------------------------------------------
create or replace function week_assert_teacher_of(p_portal uuid, p_user uuid)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED'; end if;
  if not is_active_admin(p_portal) then raise exception 'FORBIDDEN'; end if;
  if is_guest() then raise exception 'SAVE_ACCOUNT'; end if;
  if not exists (
    select 1 from portal_members
     where portal_id = p_portal and user_id = p_user and status = 'active' and role = 'student'
  ) then raise exception 'NOT_MEMBER'; end if;
end;
$$;

revoke execute on function week_assert_teacher_of(uuid, uuid) from public, anon, authenticated;

-- WEEK-01 — record a note sent, copied or skipped.
create or replace function weekly_note_save(
  p_portal     uuid,
  p_user       uuid,
  p_week_start date,
  p_body       text,
  p_status     text,
  p_channel    text default null,
  p_signals    jsonb default null
)
returns weekly_notes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row weekly_notes;
begin
  perform week_assert_teacher_of(p_portal, p_user);
  -- This week's Monday, give or take the classroom's timezone and a late Monday send.
  if p_week_start is null
     or extract(isodow from p_week_start) <> 1
     or p_week_start > current_date + 1
     or p_week_start < current_date - 13 then
    raise exception 'BAD_WEEK';
  end if;
  if p_status is null or p_status not in ('sent', 'skipped')
     or (p_channel is not null and p_channel not in ('whatsapp', 'copied'))
     or char_length(btrim(coalesce(p_body, ''))) not between 1 and 2000
     or (p_signals is not null and (jsonb_typeof(p_signals) <> 'object' or octet_length(p_signals::text) > 4000)) then
    raise exception 'INVALID_NOTE';
  end if;

  insert into weekly_notes (portal_id, user_id, week_start, body, status, channel, signals, created_by)
  values (p_portal, p_user, p_week_start, btrim(p_body), p_status, p_channel, p_signals, auth.uid())
  on conflict (portal_id, user_id, week_start) do update
     set body       = excluded.body,
         status     = excluded.status,
         channel    = excluded.channel,
         signals    = excluded.signals,
         created_by = auth.uid()
  returning * into v_row;
  return v_row;
end;
$$;

-- WEEK-02 — a new family link; the student's previous one stops working.
create or replace function family_link_create(p_portal uuid, p_user uuid, p_id uuid, p_token_hash text)
returns family_links
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row family_links;
begin
  perform week_assert_teacher_of(p_portal, p_user);
  if p_id is null or p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then raise exception 'BAD_TOKEN'; end if;

  update family_links set revoked_at = now()
   where portal_id = p_portal and user_id = p_user and revoked_at is null;

  insert into family_links (id, portal_id, user_id, token_hash, created_by)
  values (p_id, p_portal, p_user, p_token_hash, auth.uid())
  returning * into v_row;
  return v_row;
end;
$$;

-- WEEK-03 — stop a family link working.
create or replace function family_link_revoke(p_portal uuid, p_user uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED'; end if;
  if not is_active_admin(p_portal) then raise exception 'FORBIDDEN'; end if;
  update family_links set revoked_at = now()
   where portal_id = p_portal and user_id = p_user and revoked_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- WEEK-04 — the family report: one student's facts for whoever holds the link.
--
-- Null for anything but a live link to an active student of a live classroom.
-- Returns that student's first name and record only; nothing about classmates,
-- teachers' accounts or anyone's contact details.
-- ---------------------------------------------------------------------------
create or replace function family_report(p_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_link       family_links;
  v_classroom  text;
  v_name       text;
  v_attendance jsonb;
  v_work       jsonb;
  v_quizzes    integer;
  v_has_fees   boolean;
  v_fees       jsonb;
  v_notes      jsonb;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then return null; end if;

  select * into v_link from family_links where token_hash = p_token_hash and revoked_at is null;
  if not found then return null; end if;
  if not exists (
    select 1 from portal_members
     where portal_id = v_link.portal_id and user_id = v_link.user_id and status = 'active'
  ) then return null; end if;
  select name into v_classroom from portals where id = v_link.portal_id and deleted_at is null;
  if v_classroom is null then return null; end if;

  select split_part(btrim(display_name), ' ', 1) into v_name from profiles where id = v_link.user_id;

  -- The last 8 classes that have happened.
  select coalesce(jsonb_agg(jsonb_build_object('title', t.title, 'starts_at', t.starts_at, 'status', t.status) order by t.starts_at desc), '[]'::jsonb)
    into v_attendance
    from (
      select s.title, s.starts_at, coalesce(a.status::text, 'unmarked') as status
        from class_sessions s
        left join class_attendance a on a.class_session_id = s.id and a.user_id = v_link.user_id
       where s.portal_id = v_link.portal_id
         and s.is_published
         and s.status <> 'cancelled'
         and s.starts_at + make_interval(mins => s.duration_minutes) < now()
       order by s.starts_at desc
       limit 8
    ) t;

  -- Work due in the last six weeks or the coming one, and what was handed in.
  select coalesce(jsonb_agg(jsonb_build_object('title', t.title, 'due_at', t.due_at, 'status', t.status) order by t.due_at desc), '[]'::jsonb)
    into v_work
    from (
      select a.title, a.due_at, coalesce(sub.status::text, 'missing') as status
        from assignments a
        left join submissions sub on sub.assignment_id = a.id and sub.student_id = v_link.user_id
       where a.portal_id = v_link.portal_id
         and a.status in ('published', 'closed')
         and a.due_at is not null
         and a.due_at > now() - interval '42 days'
         and a.due_at < now() + interval '7 days'
       order by a.due_at desc
       limit 10
    ) t;

  select count(distinct quiz_id) into v_quizzes
    from course_quiz_attempts
   where portal_id = v_link.portal_id and user_id = v_link.user_id and passed;

  select exists (select 1 from fee_plans where portal_id = v_link.portal_id) into v_has_fees;

  select coalesce(jsonb_agg(jsonb_build_object(
           'label', d.label,
           'amount_minor', d.amount_minor,
           'currency', d.currency,
           'due_on', d.due_on,
           'paid_minor', coalesce((select sum(p.amount_minor) from fee_payments p where p.due_id = d.id and p.status = 'confirmed'), 0)
         ) order by d.due_on), '[]'::jsonb)
    into v_fees
    from fee_dues d
   where d.portal_id = v_link.portal_id and d.user_id = v_link.user_id and d.status = 'open';

  select coalesce(jsonb_agg(jsonb_build_object('week_start', n.week_start, 'body', n.body) order by n.week_start desc), '[]'::jsonb)
    into v_notes
    from (
      select week_start, body from weekly_notes
       where portal_id = v_link.portal_id and user_id = v_link.user_id and status = 'sent'
       order by week_start desc
       limit 4
    ) n;

  update family_links set last_opened_at = now() where id = v_link.id;

  return jsonb_build_object(
    'student', coalesce(nullif(v_name, ''), 'Your child'),
    'classroom', v_classroom,
    'generated_at', now(),
    'attendance', v_attendance,
    'work', v_work,
    'quizzes_passed', v_quizzes,
    'has_fees', v_has_fees,
    'fees_open', v_fees,
    'notes', v_notes
  );
end;
$$;

revoke execute on function weekly_note_save(uuid, uuid, date, text, text, text, jsonb) from public, anon;
revoke execute on function family_link_create(uuid, uuid, uuid, text) from public, anon;
revoke execute on function family_link_revoke(uuid, uuid) from public, anon;
grant execute on function weekly_note_save(uuid, uuid, date, text, text, text, jsonb) to authenticated;
grant execute on function family_link_create(uuid, uuid, uuid, text) to authenticated;
grant execute on function family_link_revoke(uuid, uuid) to authenticated;
-- The report is for whoever holds the link, signed in or not.
grant execute on function family_report(text) to anon, authenticated;

-- The student hears that a note went home, in the app (not by email).
alter type notification_type add value if not exists 'weekly_note';
