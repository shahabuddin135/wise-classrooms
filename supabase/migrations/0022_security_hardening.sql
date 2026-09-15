-- 0022_security_hardening.sql — audit fixes that must live in the database.
--
-- S1  submit_assignment stored file keys exactly as the browser sent them.
--     The function is callable directly (PostgREST exposes it to any signed-in
--     user), so a student could record a key pointing at a classmate's file — or
--     any object in the private bucket — and the download action would then sign
--     a working link to it. The app now checks keys too, but a direct call skips
--     the app, so the database enforces the rule no caller can bypass:
--
--       every file key must be exactly
--         {assignment's portal}/{caller}/submissions/{assignment}/{uuid}[.ext]
--       there may be no more files than the assignment allows
--       and each extension must be a supported kind (pdf, docx, md, txt,
--       png, jpg, jpeg, webp) on the assignment's allow-list.
--
--     What this deliberately does NOT do is read storage.objects to check the
--     upload exists or its real size. That table is owned by the storage admin
--     role with RLS on, and whether this function's owner bypasses that RLS is
--     not something we can verify from the repo — if it doesn't, every file
--     submission would fail. Existence and real size are checked instead in the
--     server action through the Storage API as service_role (documented to bypass
--     RLS), and a forged key that passes this pattern can only ever name the
--     caller's own folder, so it grants access to nothing new.
--
-- S3  portal_poke_counts returned teacher ids and poke counts for ANY portal,
--     private ones included, to anyone who asked. It now answers only for
--     portals the caller may read.
--
-- Both are CREATE OR REPLACE with unchanged signatures, so existing grants and
-- every caller keep working.

-- ---------------------------------------------------------------------------
-- S1 — submit_assignment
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
  v_path text;
  v_ext text;
  v_allowed jsonb;
  v_supported constant jsonb := '["pdf","docx","md","txt","png","jpg","jpeg","webp"]';
  v_key_pattern text;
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

  -- Validate every file BEFORE writing anything, so a bad file can never leave a
  -- half-recorded version behind.
  if p_files is not null then
    if jsonb_typeof(p_files) <> 'array' then raise exception 'INVALID_FILE'; end if;
    if jsonb_array_length(p_files) > coalesce((v_assignment.submission_config->>'max_files')::int, 10) then
      raise exception 'TOO_MANY_FILES';
    end if;

    v_allowed := coalesce(v_assignment.submission_config->'allowed_ext', '[]'::jsonb);
    -- The ids are canonical lowercase UUID text, so splicing them into the
    -- pattern introduces no regex metacharacters.
    v_key_pattern := '^' || v_assignment.portal_id::text || '/' || auth.uid()::text
      || '/submissions/' || p_assignment::text
      || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\.[a-z0-9]{1,10})?$';

    for f in select * from jsonb_array_elements(p_files) loop
      v_path := f->>'storage_path';
      if v_path is null or v_path !~ v_key_pattern then
        raise exception 'INVALID_FILE';
      end if;
      v_ext := substring(v_path from '\.([a-z0-9]{1,10})$');
      -- Only kinds the app can inspect byte-for-byte (src/lib/files/kinds.ts),
      -- whatever the assignment lists; an empty list means all of those, never
      -- "any file at all".
      if v_ext is null or not (v_supported ? v_ext) then
        raise exception 'FILE_TYPE_NOT_ALLOWED';
      end if;
      if jsonb_array_length(v_allowed) > 0 and not v_allowed ? v_ext then
        raise exception 'FILE_TYPE_NOT_ALLOWED';
      end if;
    end loop;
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
      values (
        v_version.id,
        f->>'storage_path',
        left(coalesce(nullif(f->>'original_name', ''), 'file'), 200),
        left(coalesce(nullif(f->>'mime_type', ''), 'application/octet-stream'), 160),
        greatest(coalesce((f->>'size_bytes')::bigint, 0), 0)
      );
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
-- S3 — portal_poke_counts
-- ---------------------------------------------------------------------------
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
    and portal_published_readable(p_portal)
  group by teacher_id;
$$;

-- ---------------------------------------------------------------------------
-- S4 — co-teacher invite tokens are owner-only
-- ---------------------------------------------------------------------------
-- Creating a co-teacher (admin) invite is owner-only in the app, but every
-- admin could still read those tokens back through this policy — and a token is
-- all anyone needs to join as a co-teacher. Admins keep seeing student links;
-- only the owner sees admin links.
drop policy if exists invites_select on portal_invites;
create policy invites_select on portal_invites for select using (
  is_portal_owner(portal_id)
  or (role = 'student' and is_active_admin(portal_id))
);
