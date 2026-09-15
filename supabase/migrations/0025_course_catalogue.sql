-- 0025_course_catalogue.sql — the course outline (R2 P13)
--
-- What the course teaches, as ordered modules (a module might be "Week 3 ·
-- Python data structures"), each with a summary, a Markdown body and learning
-- outcomes. Classes point at the module they teach, so a student can see where
-- a class sits in the course and the assistant (P14) can explain it.
--
-- The outline is written by the teacher (or imported from their Markdown); it
-- is course content like any other, so it follows the same rules: published
-- modules are readable where the portal is, drafts only by teachers, writes by
-- teachers only. Deleting a module never deletes a class.

alter table portals
  add column if not exists course_intro_md text;

alter table portals
  add constraint portals_course_intro_len check (course_intro_md is null or char_length(course_intro_md) <= 20000);

create table course_modules (
  id           uuid primary key default gen_random_uuid(),
  portal_id    uuid not null references portals (id) on delete cascade,
  position     integer not null default 0,
  title        text not null,
  summary      text,
  body_md      text not null default '',
  outcomes     text[] not null default '{}',
  is_published boolean not null default true,
  created_by   uuid not null references profiles (id),
  updated_by   uuid references profiles (id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint course_modules_title_len check (char_length(btrim(title)) between 1 and 200),
  constraint course_modules_summary_len check (summary is null or char_length(summary) <= 600),
  constraint course_modules_body_len check (char_length(body_md) <= 50000),
  constraint course_modules_outcomes_count check (coalesce(array_length(outcomes, 1), 0) <= 40),
  unique (portal_id, id)
);

create index course_modules_portal_idx on course_modules (portal_id, position);

create trigger course_modules_set_updated_at
  before update on course_modules
  for each row execute function set_updated_at();

alter table class_sessions add column module_id uuid;
alter table class_sessions
  add constraint class_sessions_module_fk
  foreign key (portal_id, module_id) references course_modules (portal_id, id)
  on delete set null (module_id);
create index class_sessions_module_idx on class_sessions (module_id) where module_id is not null;

alter table course_modules enable row level security;
create policy course_modules_select on course_modules for select using (
  is_active_admin(portal_id) or (is_published and portal_published_readable(portal_id))
);
create policy course_modules_insert on course_modules for insert to authenticated
  with check (is_active_admin(portal_id) and created_by = auth.uid());
create policy course_modules_update on course_modules for update to authenticated
  using (is_active_admin(portal_id)) with check (is_active_admin(portal_id));
create policy course_modules_delete on course_modules for delete to authenticated
  using (is_active_admin(portal_id));

-- ---------------------------------------------------------------------------
-- Search (0024) learns about modules
-- ---------------------------------------------------------------------------
alter table search_documents drop constraint search_documents_kind;
alter table search_documents add constraint search_documents_kind
  check (kind in ('class', 'assignment', 'announcement', 'resource', 'media', 'module'));

create or replace function search_sync() returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kind text := tg_argv[0];
begin
  if tg_op = 'DELETE' then
    delete from search_documents where kind = v_kind and source_id = old.id;
    return old;
  end if;

  if v_kind = 'class' then
    perform search_upsert(new.portal_id, 'class', new.id, new.id, new.title, coalesce(new.topic, ''),
      'classes/' || new.id, new.is_published, null, new.starts_at);
  elsif v_kind = 'assignment' then
    perform search_upsert(new.portal_id, 'assignment', new.id, new.class_session_id, new.title,
      concat_ws(E'\n', new.summary, new.instructions),
      'a/' || new.id, new.status = 'published', null, new.due_at);
  elsif v_kind = 'announcement' then
    perform search_upsert(new.portal_id, 'announcement', new.id, null, new.title, new.body,
      'announcements', new.status = 'published', new.publish_at, null);
  elsif v_kind = 'resource' then
    perform search_upsert(new.portal_id, 'resource', new.id, new.class_session_id, new.title,
      concat_ws(E'\n', new.description, new.category), 'resources', new.status = 'published', null, null);
  elsif v_kind = 'media' then
    perform search_upsert(new.portal_id, 'media', new.id, new.class_session_id, new.title,
      concat_ws(E'\n', new.caption, new.category), 'media', new.status = 'published', null, null);
  elsif v_kind = 'module' then
    perform search_upsert(new.portal_id, 'module', new.id, null, new.title,
      concat_ws(E'\n', new.summary, array_to_string(new.outcomes, E'\n'), new.body_md),
      'course#module-' || new.id, new.is_published, null, null);
  end if;
  return new;
end;
$$;
revoke all on function search_sync() from public, anon, authenticated;

create trigger search_sync_module after insert or update or delete on course_modules
  for each row execute function search_sync('module');
