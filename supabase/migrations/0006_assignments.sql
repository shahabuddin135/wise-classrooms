-- 0006_assignments.sql — Assignments, submissions, versions, files, feedback (BE-P4)
-- Submissions are written only via the submit_assignment() definer function
-- (trusted server timestamp + version history). Reviews + file rows go through
-- server actions using the admin client after role checks. Reads are RLS-gated.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type assignment_status as enum ('draft', 'published', 'closed', 'archived');
create type late_policy as enum ('block', 'allow', 'allow_marked');
create type resubmission_policy as enum ('disallow', 'until_due', 'until_approved', 'always');
create type attachment_type as enum ('file', 'link');
create type submission_status as enum
  ('draft', 'submitted', 'under_review', 'needs_changes', 'approved', 'rejected');
create type feedback_decision as enum ('comment', 'approve', 'request_changes', 'reject');

-- ---------------------------------------------------------------------------
-- assignments
-- badge_reward_id is intentionally FK-less until badges exists (Phase 5).
-- ---------------------------------------------------------------------------
create table assignments (
  id                   uuid primary key default gen_random_uuid(),
  portal_id            uuid not null references portals (id) on delete cascade,
  title                text not null,
  summary              text,
  instructions         text,
  due_at               timestamptz,
  points               integer,
  xp_reward            integer not null default 0,
  badge_reward_id      uuid,
  submission_config    jsonb not null default
    '{"types":["text"],"max_files":3,"allowed_ext":["pdf","png","jpg","jpeg","doc","docx","zip"],"max_bytes":26214400}'::jsonb,
  late_policy          late_policy not null default 'allow_marked',
  resubmission_policy  resubmission_policy not null default 'until_approved',
  early_deadline_at    timestamptz,
  status               assignment_status not null default 'draft',
  created_by           uuid not null references profiles (id),
  updated_by           uuid references profiles (id),
  published_at         timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index assignments_portal_idx on assignments (portal_id, status, due_at);
create trigger assignments_set_updated_at before update on assignments
  for each row execute function set_updated_at();

create table assignment_attachments (
  id                 uuid primary key default gen_random_uuid(),
  assignment_id      uuid not null references assignments (id) on delete cascade,
  type               attachment_type not null,
  title              text,
  url_or_storage_path text not null,
  created_at         timestamptz not null default now()
);
create index attachments_assignment_idx on assignment_attachments (assignment_id);

-- ---------------------------------------------------------------------------
-- submissions + versions + files + feedback
-- ---------------------------------------------------------------------------
create table submissions (
  id              uuid primary key default gen_random_uuid(),
  portal_id       uuid not null references portals (id) on delete cascade,
  assignment_id   uuid not null references assignments (id) on delete cascade,
  student_id      uuid not null references profiles (id) on delete cascade,
  current_version integer not null default 0,
  status          submission_status not null default 'draft',
  submitted_at    timestamptz,
  reviewed_at     timestamptz,
  reviewed_by     uuid references profiles (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (assignment_id, student_id)
);
create index submissions_portal_status_idx on submissions (portal_id, status);
create index submissions_assignment_idx on submissions (assignment_id);
create trigger submissions_set_updated_at before update on submissions
  for each row execute function set_updated_at();

create table submission_versions (
  id             uuid primary key default gen_random_uuid(),
  submission_id  uuid not null references submissions (id) on delete cascade,
  version_number integer not null,
  text_response  text,
  url_response   text,
  submitted_at   timestamptz not null default now(),
  created_at     timestamptz not null default now(),
  unique (submission_id, version_number)
);

create table submission_files (
  id                   uuid primary key default gen_random_uuid(),
  submission_version_id uuid not null references submission_versions (id) on delete cascade,
  storage_path         text not null,
  original_name        text not null,
  mime_type            text not null,
  size_bytes           bigint not null,
  created_at           timestamptz not null default now()
);

create table submission_feedback (
  id            uuid primary key default gen_random_uuid(),
  submission_id uuid not null references submissions (id) on delete cascade,
  author_id     uuid not null references profiles (id),
  message       text not null,
  decision      feedback_decision not null,
  created_at    timestamptz not null default now()
);
create index feedback_submission_idx on submission_feedback (submission_id);

-- ---------------------------------------------------------------------------
-- Visibility helpers (definer — bypass RLS to answer ownership questions)
-- ---------------------------------------------------------------------------
create or replace function submission_visible(p_submission uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from submissions s
    where s.id = p_submission
      and (s.student_id = auth.uid() or is_active_admin(s.portal_id))
  );
$$;

create or replace function submission_version_visible(p_version uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from submission_versions v
    join submissions s on s.id = v.submission_id
    where v.id = p_version
      and (s.student_id = auth.uid() or is_active_admin(s.portal_id))
  );
$$;

-- ---------------------------------------------------------------------------
-- submit_assignment — create/append a version atomically with a trusted timestamp
-- ---------------------------------------------------------------------------
create or replace function submit_assignment(
  p_assignment uuid,
  p_text text,
  p_url text,
  p_files jsonb
)
returns submissions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_assignment assignments;
  v_submission submissions;
  v_version submission_versions;
  v_next integer;
  f jsonb;
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED'; end if;

  select * into v_assignment from assignments where id = p_assignment;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_assignment.status <> 'published' then raise exception 'CLOSED'; end if;
  if not is_portal_member(v_assignment.portal_id) then raise exception 'NOT_MEMBER'; end if;
  if v_assignment.late_policy = 'block'
     and v_assignment.due_at is not null and now() > v_assignment.due_at then
    raise exception 'LATE_BLOCKED';
  end if;

  select * into v_submission from submissions
    where assignment_id = p_assignment and student_id = auth.uid();

  if found then
    if v_assignment.resubmission_policy = 'disallow' then
      raise exception 'RESUBMIT_NOT_ALLOWED';
    elsif v_assignment.resubmission_policy = 'until_due'
          and v_assignment.due_at is not null and now() > v_assignment.due_at then
      raise exception 'RESUBMIT_NOT_ALLOWED';
    elsif v_assignment.resubmission_policy = 'until_approved'
          and v_submission.status = 'approved' then
      raise exception 'RESUBMIT_NOT_ALLOWED';
    end if;
    v_next := v_submission.current_version + 1;
  else
    insert into submissions (portal_id, assignment_id, student_id, current_version, status)
    values (v_assignment.portal_id, p_assignment, auth.uid(), 0, 'draft')
    returning * into v_submission;
    v_next := 1;
  end if;

  insert into submission_versions (submission_id, version_number, text_response, url_response, submitted_at)
  values (v_submission.id, v_next, nullif(p_text, ''), nullif(p_url, ''), now())
  returning * into v_version;

  if p_files is not null then
    for f in select * from jsonb_array_elements(p_files) loop
      insert into submission_files (submission_version_id, storage_path, original_name, mime_type, size_bytes)
      values (v_version.id, f->>'storage_path', f->>'original_name', f->>'mime_type', (f->>'size_bytes')::bigint);
    end loop;
  end if;

  update submissions
    set current_version = v_next, status = 'submitted', submitted_at = now()
    where id = v_submission.id
    returning * into v_submission;

  return v_submission;
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table assignments           enable row level security;
alter table assignment_attachments enable row level security;
alter table submissions           enable row level security;
alter table submission_versions   enable row level security;
alter table submission_files      enable row level security;
alter table submission_feedback   enable row level security;

-- assignments (same visibility rule as content)
create policy assignments_select on assignments for select using (
  is_active_admin(portal_id)
  or (status = 'published' and portal_published_readable(portal_id))
);
create policy assignments_insert on assignments for insert to authenticated
  with check (is_active_admin(portal_id) and created_by = auth.uid());
create policy assignments_update on assignments for update to authenticated
  using (is_active_admin(portal_id)) with check (is_active_admin(portal_id));
create policy assignments_delete on assignments for delete to authenticated
  using (is_active_admin(portal_id));

-- attachments (readable iff the parent assignment is readable; admin writes)
create policy attachments_select on assignment_attachments for select using (
  exists (select 1 from assignments a where a.id = assignment_id)
);
create policy attachments_insert on assignment_attachments for insert to authenticated
  with check (exists (select 1 from assignments a where a.id = assignment_id and is_active_admin(a.portal_id)));
create policy attachments_delete on assignment_attachments for delete to authenticated
  using (exists (select 1 from assignments a where a.id = assignment_id and is_active_admin(a.portal_id)));

-- submissions: student sees own; admins see all in portal. No client writes.
create policy submissions_select on submissions for select using (
  student_id = auth.uid() or is_active_admin(portal_id)
);
create policy versions_select on submission_versions for select using (
  submission_version_visible(id)
);
create policy files_select on submission_files for select using (
  submission_version_visible(submission_version_id)
);
create policy feedback_select on submission_feedback for select using (
  submission_visible(submission_id)
);
