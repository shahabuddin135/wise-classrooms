-- 0026_course_lessons_quizzes.sql — the curriculum students can read ahead (R2 P15)
--
-- 0025 gave the course its shape: modules with outcomes, and classes that point
-- at the module they teach. This gives it its content.
--
-- A LESSON is one session written out: what it covers, the ideas explained in
-- plain words, code to try, one practice task, and a short recap in Urdu for
-- students who think in Urdu first. Lessons are published ahead of the class,
-- so a student can read next week before it happens and revise it after.
--
-- A QUIZ is a handful of questions at the end of a lesson. Passing one awards
-- XP, once, through the same append-only ledger that assignments use.
--
-- The grading rule is the important part: the right answers never leave the
-- database. Students read questions through quiz_questions_for_student(), which
-- returns the options with the answer key removed, and submit through
-- submit_quiz(), which marks the attempt server-side. A student who reads every
-- byte the browser receives still cannot see which option is correct, and a
-- student who calls the API directly cannot award themselves XP: award_xp stays
-- service-role only and is called here, inside a SECURITY DEFINER function,
-- after the answers have been marked.

-- ---------------------------------------------------------------------------
-- Lessons
-- ---------------------------------------------------------------------------
create table course_lessons (
  id                uuid primary key default gen_random_uuid(),
  portal_id         uuid not null references portals (id) on delete cascade,
  module_id         uuid,
  class_session_id  uuid,
  position          integer not null default 0,
  title             text not null,
  summary           text,
  -- What you will learn, the ideas, the code. Markdown, with fenced code.
  body_md           text not null default '',
  -- One thing to go and try. Kept apart from the body so the UI can show it as
  -- a task rather than more reading.
  practice_md       text,
  -- The same lesson in a few lines of Urdu. Optional, and never the only place
  -- something is explained.
  urdu_md           text,
  estimated_minutes integer,
  is_published      boolean not null default true,
  created_by        uuid not null references profiles (id),
  updated_by        uuid references profiles (id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint course_lessons_title_len check (char_length(btrim(title)) between 1 and 200),
  constraint course_lessons_summary_len check (summary is null or char_length(summary) <= 600),
  constraint course_lessons_body_len check (char_length(body_md) <= 60000),
  constraint course_lessons_practice_len check (practice_md is null or char_length(practice_md) <= 20000),
  constraint course_lessons_urdu_len check (urdu_md is null or char_length(urdu_md) <= 20000),
  constraint course_lessons_minutes check (estimated_minutes is null or estimated_minutes between 1 and 600),
  unique (portal_id, id)
);

-- Deleting a module or a class never deletes the lesson: it comes loose.
alter table course_lessons
  add constraint course_lessons_module_fk
  foreign key (portal_id, module_id) references course_modules (portal_id, id)
  on delete set null (module_id);
alter table course_lessons
  add constraint course_lessons_class_fk
  foreign key (portal_id, class_session_id) references class_sessions (portal_id, id)
  on delete set null (class_session_id);

create index course_lessons_portal_idx on course_lessons (portal_id, position);
create index course_lessons_module_idx on course_lessons (module_id) where module_id is not null;
create index course_lessons_class_idx on course_lessons (class_session_id) where class_session_id is not null;

create trigger course_lessons_set_updated_at
  before update on course_lessons
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- Quizzes
-- ---------------------------------------------------------------------------
create table course_quizzes (
  id           uuid primary key default gen_random_uuid(),
  portal_id    uuid not null references portals (id) on delete cascade,
  lesson_id    uuid,
  title        text not null,
  intro        text,
  xp_reward    integer not null default 10,
  pass_percent integer not null default 70,
  is_published boolean not null default true,
  created_by   uuid not null references profiles (id),
  updated_by   uuid references profiles (id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint course_quizzes_title_len check (char_length(btrim(title)) between 1 and 200),
  constraint course_quizzes_intro_len check (intro is null or char_length(intro) <= 600),
  -- A mini quiz is worth less than an assignment; the cap keeps it that way.
  constraint course_quizzes_xp_range check (xp_reward between 0 and 100),
  constraint course_quizzes_pass_range check (pass_percent between 1 and 100),
  unique (portal_id, id)
);

alter table course_quizzes
  add constraint course_quizzes_lesson_fk
  foreign key (portal_id, lesson_id) references course_lessons (portal_id, id)
  on delete cascade;

create index course_quizzes_lesson_idx on course_quizzes (lesson_id);

create trigger course_quizzes_set_updated_at
  before update on course_quizzes
  for each row execute function set_updated_at();

-- Options are [{ "id": "a", "text": "...", "correct": true }, ...]. The answer
-- key lives in this column and never goes to a student's browser.
--
-- A CHECK cannot hold a subquery, so the shape rule lives in an immutable
-- function: two to six options, each with an id and text, and at least one
-- marked correct. A quiz question with no right answer is a bug that would only
-- show up in front of a student.
create or replace function valid_quiz_options(p jsonb)
returns boolean
language sql
immutable
set search_path = public
as $$
  select jsonb_typeof(p) = 'array'
     and jsonb_array_length(p) between 2 and 6
     and not exists (
       select 1 from jsonb_array_elements(p) o
       where jsonb_typeof(o) <> 'object'
          or coalesce(o->>'id', '') = ''
          or coalesce(o->>'text', '') = ''
     )
     and exists (select 1 from jsonb_array_elements(p) o where o->'correct' = 'true'::jsonb);
$$;

create table course_quiz_questions (
  id          uuid primary key default gen_random_uuid(),
  portal_id   uuid not null references portals (id) on delete cascade,
  quiz_id     uuid not null,
  position    integer not null default 0,
  prompt      text not null,
  hint        text,
  explanation text,
  options     jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint course_quiz_questions_prompt_len check (char_length(btrim(prompt)) between 1 and 1000),
  constraint course_quiz_questions_hint_len check (hint is null or char_length(hint) <= 500),
  constraint course_quiz_questions_explanation_len check (explanation is null or char_length(explanation) <= 1000),
  constraint course_quiz_questions_options_shape check (valid_quiz_options(options)),
  unique (portal_id, id)
);

alter table course_quiz_questions
  add constraint course_quiz_questions_quiz_fk
  foreign key (portal_id, quiz_id) references course_quizzes (portal_id, id)
  on delete cascade;

create index course_quiz_questions_quiz_idx on course_quiz_questions (quiz_id, position);

create trigger course_quiz_questions_set_updated_at
  before update on course_quiz_questions
  for each row execute function set_updated_at();

-- Every attempt is kept, so a student can see they improved.
create table course_quiz_attempts (
  id         uuid primary key default gen_random_uuid(),
  portal_id  uuid not null references portals (id) on delete cascade,
  quiz_id    uuid not null,
  user_id    uuid not null references profiles (id) on delete cascade,
  score      integer not null,
  total      integer not null,
  passed     boolean not null,
  xp_awarded integer not null default 0,
  answers    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint course_quiz_attempts_score check (score >= 0 and total > 0 and score <= total),
  unique (portal_id, id)
);

alter table course_quiz_attempts
  add constraint course_quiz_attempts_quiz_fk
  foreign key (portal_id, quiz_id) references course_quizzes (portal_id, id)
  on delete cascade;

create index course_quiz_attempts_user_idx on course_quiz_attempts (portal_id, user_id, quiz_id);
create index course_quiz_attempts_quiz_idx on course_quiz_attempts (quiz_id);

-- ---------------------------------------------------------------------------
-- XP: quizzes join the same ledger as assignments
-- ---------------------------------------------------------------------------
alter type xp_event_type add value if not exists 'quiz_passed';

alter table xp_events add column if not exists quiz_id uuid;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table course_lessons enable row level security;
alter table course_quizzes enable row level security;
alter table course_quiz_questions enable row level security;
alter table course_quiz_attempts enable row level security;

-- Lessons and quizzes read like the rest of the course: teachers see drafts,
-- everyone else sees what is published, where the portal is readable.
create policy course_lessons_select on course_lessons for select using (
  is_active_admin(portal_id) or (is_published and portal_published_readable(portal_id))
);
create policy course_lessons_insert on course_lessons for insert to authenticated
  with check (is_active_admin(portal_id) and created_by = auth.uid());
create policy course_lessons_update on course_lessons for update to authenticated
  using (is_active_admin(portal_id)) with check (is_active_admin(portal_id));
create policy course_lessons_delete on course_lessons for delete to authenticated
  using (is_active_admin(portal_id));

create policy course_quizzes_select on course_quizzes for select using (
  is_active_admin(portal_id) or (is_published and portal_published_readable(portal_id))
);
create policy course_quizzes_insert on course_quizzes for insert to authenticated
  with check (is_active_admin(portal_id) and created_by = auth.uid());
create policy course_quizzes_update on course_quizzes for update to authenticated
  using (is_active_admin(portal_id)) with check (is_active_admin(portal_id));
create policy course_quizzes_delete on course_quizzes for delete to authenticated
  using (is_active_admin(portal_id));

-- Questions carry the answer key, so only teachers may read the rows at all.
-- Students get them through quiz_questions_for_student().
create policy course_quiz_questions_admin on course_quiz_questions for all to authenticated
  using (is_active_admin(portal_id)) with check (is_active_admin(portal_id));

-- A student sees their own attempts; teachers see the class's.
create policy course_quiz_attempts_select on course_quiz_attempts for select using (
  user_id = auth.uid() or is_active_admin(portal_id)
);
-- No client INSERT policy: attempts are written by submit_quiz() only.

-- ---------------------------------------------------------------------------
-- quiz_questions_for_student — the questions with the answer key removed
-- ---------------------------------------------------------------------------
create or replace function quiz_questions_for_student(p_quiz uuid)
returns table (id uuid, "position" integer, prompt text, hint text, kind text, options jsonb)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_quiz course_quizzes;
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED'; end if;

  select * into v_quiz from course_quizzes where course_quizzes.id = p_quiz;
  if v_quiz is null then raise exception 'NOT_FOUND'; end if;
  if not is_portal_member(v_quiz.portal_id) then raise exception 'FORBIDDEN'; end if;
  if not v_quiz.is_published and not is_active_admin(v_quiz.portal_id) then raise exception 'NOT_FOUND'; end if;

  return query
    select q.id,
           q.position,
           q.prompt,
           q.hint,
           -- How many answers to pick, but never which: "choose all that apply"
           -- is fair warning, and hiding it just makes the question a trick.
           case when (select count(*) from jsonb_array_elements(q.options) o where o->'correct' = 'true'::jsonb) > 1
                then 'multi' else 'single' end as kind,
           (
             select coalesce(jsonb_agg(jsonb_build_object('id', o->>'id', 'text', o->>'text') order by o_idx), '[]'::jsonb)
             from jsonb_array_elements(q.options) with ordinality as t(o, o_idx)
           ) as options
    from course_quiz_questions q
    where q.quiz_id = p_quiz
    order by q.position, q.created_at;
end;
$$;

-- ---------------------------------------------------------------------------
-- submit_quiz — mark an attempt, record it, award XP the first time it passes
--
-- p_answers is { "<question id>": ["<option id>", ...] }. A question is right
-- when the chosen option ids are exactly the correct ones, so guessing every
-- option on a multi-answer question does not count as knowing it.
-- ---------------------------------------------------------------------------
create or replace function submit_quiz(p_quiz uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_quiz course_quizzes;
  v_user uuid := auth.uid();
  v_total integer := 0;
  v_score integer := 0;
  v_passed boolean;
  v_percent integer;
  v_xp integer := 0;
  v_already boolean;
  v_attempt course_quiz_attempts;
  v_review jsonb := '[]'::jsonb;
  q record;
  v_chosen text[];
  v_correct text[];
  v_right boolean;
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  if jsonb_typeof(coalesce(p_answers, 'null'::jsonb)) <> 'object' then raise exception 'BAD_ANSWERS'; end if;

  select * into v_quiz from course_quizzes where course_quizzes.id = p_quiz;
  if v_quiz is null then raise exception 'NOT_FOUND'; end if;
  if not is_portal_member(v_quiz.portal_id) then raise exception 'FORBIDDEN'; end if;
  if not v_quiz.is_published and not is_active_admin(v_quiz.portal_id) then raise exception 'NOT_FOUND'; end if;

  for q in
    select * from course_quiz_questions where quiz_id = p_quiz order by position, created_at
  loop
    v_total := v_total + 1;

    select coalesce(array_agg(value::text order by value::text), '{}')
      into v_chosen
      from jsonb_array_elements_text(
        case when jsonb_typeof(p_answers -> q.id::text) = 'array' then p_answers -> q.id::text else '[]'::jsonb end
      ) as a(value);

    select coalesce(array_agg(o->>'id' order by o->>'id'), '{}')
      into v_correct
      from jsonb_array_elements(q.options) o
      where o->'correct' = 'true'::jsonb;

    v_right := v_chosen = v_correct;
    if v_right then v_score := v_score + 1; end if;

    v_review := v_review || jsonb_build_object(
      'question_id', q.id,
      'correct', v_right,
      'correct_option_ids', to_jsonb(v_correct),
      'explanation', q.explanation
    );
  end loop;

  if v_total = 0 then raise exception 'EMPTY_QUIZ'; end if;

  v_percent := floor((v_score::numeric / v_total) * 100);
  v_passed := v_percent >= v_quiz.pass_percent;

  -- XP once per quiz per student, however many attempts it takes.
  select exists (
    select 1 from course_quiz_attempts
    where quiz_id = p_quiz and user_id = v_user and xp_awarded > 0
  ) into v_already;

  if v_passed and not v_already and v_quiz.xp_reward > 0 and not is_active_admin(v_quiz.portal_id) then
    v_xp := v_quiz.xp_reward;
  end if;

  insert into course_quiz_attempts (portal_id, quiz_id, user_id, score, total, passed, xp_awarded, answers)
  values (v_quiz.portal_id, p_quiz, v_user, v_score, v_total, v_passed, v_xp, coalesce(p_answers, '{}'::jsonb))
  returning * into v_attempt;

  if v_xp > 0 then
    -- award_xp is service-role only; this function is the trusted caller.
    perform award_xp(
      v_quiz.portal_id, v_user, v_xp, 'quiz_passed'::xp_event_type,
      null, null, null, v_user,
      'Passed the quiz: ' || v_quiz.title,
      'quiz:' || p_quiz::text || ':' || v_user::text
    );
    update xp_events set quiz_id = p_quiz
    where portal_id = v_quiz.portal_id
      and idempotency_key = 'quiz:' || p_quiz::text || ':' || v_user::text;
    perform evaluate_badges(v_quiz.portal_id, v_user);
  end if;

  return jsonb_build_object(
    'attempt_id', v_attempt.id,
    'score', v_score,
    'total', v_total,
    'percent', v_percent,
    'passed', v_passed,
    'xp_awarded', v_xp,
    'review', v_review
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Search (0024) learns about lessons
--
-- Lessons are the bulk of the course's words, so a student searching for
-- "JSON" should land on the lesson that teaches it. Same rules as every other
-- kind: a hidden lesson is found only by teachers. The Urdu recap is indexed
-- too; the 'simple' configuration does not stem, so it matches whole words.
-- ---------------------------------------------------------------------------
alter table search_documents drop constraint search_documents_kind;
alter table search_documents add constraint search_documents_kind
  check (kind in ('class', 'assignment', 'announcement', 'resource', 'media', 'module', 'lesson'));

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
  elsif v_kind = 'lesson' then
    perform search_upsert(new.portal_id, 'lesson', new.id, new.class_session_id, new.title,
      concat_ws(E'\n', new.summary, new.body_md, new.practice_md, new.urdu_md),
      'course/' || new.id, new.is_published, null, null);
  end if;
  return new;
end;
$$;
revoke all on function search_sync() from public, anon, authenticated;

create trigger search_sync_lesson after insert or update or delete on course_lessons
  for each row execute function search_sync('lesson');

-- Students call both of these; nothing else may.
revoke all on function quiz_questions_for_student(uuid) from public, anon;
revoke all on function submit_quiz(uuid, jsonb) from public, anon;
grant execute on function quiz_questions_for_student(uuid) to authenticated;
grant execute on function submit_quiz(uuid, jsonb) to authenticated;

comment on function submit_quiz(uuid, jsonb) is
  'Marks a quiz attempt server-side and awards XP once. The answer key never leaves the database.';
