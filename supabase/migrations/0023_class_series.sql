-- 0023_class_series.sql — recurring classes + live schedule updates (R2 P11)
--
-- A class_series is the rule a teacher sets once ("Sat and Sun, 20:00, Asia/
-- Karachi, 5 Sep – 18 Dec"). Its occurrences stay real class_sessions rows,
-- because assignments, resources and recordings attach to a class (0021). The
-- app expands the rule in the series' own IANA zone (src/lib/schedule/
-- recurrence.ts) so daylight saving never shifts the local time.
--
-- The calendar-app model:
--   * editing the series rewrites only FUTURE occurrences that nobody changed
--     by hand;
--   * changing one occurrence (moving, retitling) marks it `detached`, and the
--     series leaves it alone from then on;
--   * `series_slot` is the instant the rule originally produced for that row,
--     so a moved class can still be matched to its place in the rule.
--
-- Deleting a series never deletes a class: sessions keep their rows and their
-- content, and simply stop belonging to a series (SET NULL on the column only).

create table class_series (
  id               uuid primary key default gen_random_uuid(),
  portal_id        uuid not null references portals (id) on delete cascade,
  title_prefix     text not null default 'Class',
  rrule            text not null,
  start_date       date not null,
  start_time       time not null,
  duration_minutes integer not null default 60,
  timezone         text not null,
  meet_url         text,
  created_by       uuid not null references profiles (id),
  updated_by       uuid references profiles (id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint class_series_duration_range check (duration_minutes between 5 and 600),
  constraint class_series_prefix_len check (char_length(btrim(title_prefix)) between 1 and 80),
  constraint class_series_rrule_shape check (rrule ~ '^FREQ=(WEEKLY|DAILY)(;[A-Z]+=[A-Z0-9,]+)*$' and char_length(rrule) <= 200),
  constraint class_series_meet_url_http check (meet_url is null or meet_url ~* '^https://'),
  -- Target of the composite FK below: a session can only join a series in its own portal.
  unique (portal_id, id)
);

create index class_series_portal_idx on class_series (portal_id, created_at);

create trigger class_series_set_updated_at
  before update on class_series
  for each row execute function set_updated_at();

alter table class_sessions
  add column series_id uuid,
  add column series_slot timestamptz,
  add column detached boolean not null default false;

alter table class_sessions
  add constraint class_sessions_series_fk
  foreign key (portal_id, series_id) references class_series (portal_id, id)
  on delete set null (series_id);

create index class_sessions_series_idx on class_sessions (series_id, starts_at) where series_id is not null;

comment on column class_sessions.series_slot is
  'The instant the series rule produced for this class; unchanged when the class is moved.';
comment on column class_sessions.detached is
  'Changed by hand, so edits to its series no longer touch it.';

-- Same visibility as the classes themselves.
alter table class_series enable row level security;

create policy class_series_select on class_series for select using (
  is_active_admin(portal_id) or portal_published_readable(portal_id)
);
create policy class_series_insert on class_series for insert to authenticated
  with check (is_active_admin(portal_id) and created_by = auth.uid());
create policy class_series_update on class_series for update to authenticated
  using (is_active_admin(portal_id)) with check (is_active_admin(portal_id));
create policy class_series_delete on class_series for delete to authenticated
  using (is_active_admin(portal_id));

-- Live updates: when a teacher moves or cancels a class, open countdowns and
-- calendars refresh. Realtime applies the table's RLS to each subscriber, so a
-- private portal's changes only reach people who could read them anyway.
-- Guarded so the migration also applies where Realtime isn't installed.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'class_sessions'
     ) then
    alter publication supabase_realtime add table class_sessions;
  end if;
end $$;
