-- 0017_class_schedule.sql — Class schedule / roadmap / live-class tracker (BE-P8)
--
-- One table drives four surfaces: the countdown to the next class, the calendar,
-- the roadmap, and the "was it actually held?" tracker. A session's *display*
-- phase (upcoming / live / done) is DERIVED from starts_at + duration on read —
-- teachers never have to tick boxes for time to pass. Explicit statuses only
-- exist for the things time cannot tell us: cancelled, rescheduled, or a class
-- the teacher confirms as completed/skipped early.
--
-- Reads follow the same rule as other content: published sessions follow portal
-- visibility; unpublished drafts are admin-only. Writes are admin/owner only.

-- ---------------------------------------------------------------------------
-- Enum
-- ---------------------------------------------------------------------------
create type class_session_status as enum (
  'scheduled',    -- default; phase derived purely from the clock
  'completed',    -- teacher confirmed it happened (or auto-confirmed after the fact)
  'cancelled',    -- called off, reason required by the app layer
  'rescheduled'   -- moved; moved_from keeps the original slot for the tracker
);

-- ---------------------------------------------------------------------------
-- Portal-level class defaults
-- ---------------------------------------------------------------------------
alter table portals
  add column if not exists default_meet_url text,
  add column if not exists class_join_lead_minutes integer not null default 5,
  add column if not exists class_timezone text;

alter table portals
  add constraint class_join_lead_range
  check (class_join_lead_minutes between 0 and 120);

comment on column portals.default_meet_url is
  'Recurring meeting link (Google Meet/Zoom/Teams) used when a session has none of its own.';
comment on column portals.class_join_lead_minutes is
  'How many minutes before start the Join button unlocks.';
comment on column portals.class_timezone is
  'IANA timezone label shown alongside class times (display only; starts_at is absolute).';

-- ---------------------------------------------------------------------------
-- class_sessions
-- ---------------------------------------------------------------------------
create table class_sessions (
  id               uuid primary key default gen_random_uuid(),
  portal_id        uuid not null references portals (id) on delete cascade,
  title            text not null,
  topic            text,
  starts_at        timestamptz not null,
  duration_minutes integer not null default 60,
  meet_url         text,
  status           class_session_status not null default 'scheduled',
  status_reason    text,
  -- When a class is moved, the original slot is kept here so the tracker can
  -- show "was Sun 5 Sep, moved to Tue 7 Sep" instead of silently rewriting time.
  moved_from       timestamptz,
  is_published     boolean not null default true,
  -- Roadmap ordering. Ties (and the common case) fall back to starts_at.
  position         integer not null default 0,
  -- Reminder bookkeeping so the scheduled job is idempotent: a class is only
  -- ever announced once, no matter how often the job runs or retries.
  reminded_at      timestamptz,
  live_notified_at timestamptz,
  created_by       uuid not null references profiles (id),
  updated_by       uuid references profiles (id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint class_duration_range check (duration_minutes between 5 and 600),
  constraint class_reason_required check (
    status not in ('cancelled', 'rescheduled') or nullif(btrim(coalesce(status_reason, '')), '') is not null
  )
);

-- The hot query is "this portal's sessions in time order".
create index class_sessions_portal_time_idx on class_sessions (portal_id, starts_at);
-- The countdown asks for the next published, non-cancelled session.
create index class_sessions_next_idx
  on class_sessions (portal_id, starts_at)
  where is_published and status <> 'cancelled';

-- Assignment due-date reminders reuse the same idempotency trick.
alter table assignments add column if not exists due_reminded_at timestamptz;

create trigger class_sessions_set_updated_at
  before update on class_sessions
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table class_sessions enable row level security;

create policy class_sessions_select on class_sessions for select using (
  is_active_admin(portal_id)
  or (is_published and portal_published_readable(portal_id))
);
create policy class_sessions_insert on class_sessions for insert to authenticated
  with check (is_active_admin(portal_id) and created_by = auth.uid());
create policy class_sessions_update on class_sessions for update to authenticated
  using (is_active_admin(portal_id)) with check (is_active_admin(portal_id));
create policy class_sessions_delete on class_sessions for delete to authenticated
  using (is_active_admin(portal_id));
