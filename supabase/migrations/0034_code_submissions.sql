-- =============================================================================
-- 0034_code_submissions — students can hand in code files (.py, .js, .html …)
-- =============================================================================
-- submit_assignment keeps its own list of the file kinds the app can inspect
-- byte for byte (src/lib/files/kinds.ts); a file whose extension is not on it
-- is refused here, whatever an assignment's settings say. This adds the code
-- kinds the course uses: py, js, ts, jsx, tsx, html, css, json, sql.
--
-- Nothing else changes: the function below is 0022's, word for word, with the
-- longer list. Same signature, so grants and callers are untouched.
--
-- Why code is safe to accept: the app checks every code file is plain UTF-8
-- text with no binary bytes, stores it as text/plain (never as a web page or a
-- script), always serves it as a download, and shows teachers a read-only,
-- highlighted copy. Nothing a student uploads is ever run.
--
-- Until this is applied, an assignment set to accept code files refuses them
-- with "file type not allowed"; everything else keeps working.
-- =============================================================================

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
  v_supported constant jsonb := '["pdf","docx","md","txt","png","jpg","jpeg","webp","py","js","ts","jsx","tsx","html","css","json","sql"]';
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
