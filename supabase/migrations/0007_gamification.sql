-- 0007_gamification.sql — XP ledger, levels, badges, leaderboard (BE-P5)
-- XP is append-only with a unique idempotency key. award_xp / evaluate_badges are
-- SERVICE-ROLE ONLY (execute revoked from clients) so students can never self-grant.
-- They are invoked by trusted server actions via the admin client.

create type xp_event_type as enum
  ('assignment_approved', 'approved_bonus', 'badge_reward', 'owner_correction', 'xp_reversal');
create type badge_rule_type as enum
  ('first_approved', 'n_approved', 'resource_assignment', 'early_bird', 'perfect_week', 'xp_milestone', 'manual');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table xp_events (
  id              uuid primary key default gen_random_uuid(),
  portal_id       uuid not null references portals (id) on delete cascade,
  user_id         uuid not null references profiles (id) on delete cascade,
  amount          integer not null,
  event_type      xp_event_type not null,
  assignment_id   uuid,
  submission_id   uuid,
  badge_id        uuid,
  created_by      uuid,
  reason          text,
  idempotency_key text not null,
  created_at      timestamptz not null default now(),
  unique (portal_id, idempotency_key)
);
create index xp_events_portal_user_idx on xp_events (portal_id, user_id, created_at);

create table badges (
  id          uuid primary key default gen_random_uuid(),
  portal_id   uuid references portals (id) on delete cascade, -- null = system template
  name        text not null,
  description text,
  icon        text,
  rule_type   badge_rule_type not null,
  rule_config jsonb not null default '{}'::jsonb,
  xp_reward   integer not null default 0,
  is_active   boolean not null default true,
  created_by  uuid references profiles (id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index badges_portal_idx on badges (portal_id);
create trigger badges_set_updated_at before update on badges
  for each row execute function set_updated_at();

create table user_badges (
  id               uuid primary key default gen_random_uuid(),
  portal_id        uuid not null references portals (id) on delete cascade,
  user_id          uuid not null references profiles (id) on delete cascade,
  badge_id         uuid not null references badges (id) on delete cascade,
  awarded_by       uuid references profiles (id),
  awarded_at       timestamptz not null default now(),
  source_reference text,
  unique (portal_id, user_id, badge_id)
);
create index user_badges_user_idx on user_badges (portal_id, user_id);

create table leaderboard_totals (
  portal_id  uuid not null references portals (id) on delete cascade,
  user_id    uuid not null references profiles (id) on delete cascade,
  total_xp   integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (portal_id, user_id)
);

-- Now that badges exists, tie assignment badge rewards to it.
alter table assignments
  add constraint assignments_badge_reward_fk
  foreign key (badge_reward_id) references badges (id) on delete set null;

-- ---------------------------------------------------------------------------
-- award_xp — idempotent ledger insert + aggregate maintenance. Service-role only.
-- ---------------------------------------------------------------------------
create or replace function award_xp(
  p_portal uuid,
  p_user uuid,
  p_amount integer,
  p_event_type xp_event_type,
  p_assignment uuid,
  p_submission uuid,
  p_badge uuid,
  p_created_by uuid,
  p_reason text,
  p_idempotency_key text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rows integer;
begin
  insert into xp_events (portal_id, user_id, amount, event_type, assignment_id,
                         submission_id, badge_id, created_by, reason, idempotency_key)
  values (p_portal, p_user, p_amount, p_event_type, p_assignment,
          p_submission, p_badge, p_created_by, p_reason, p_idempotency_key)
  on conflict (portal_id, idempotency_key) do nothing;

  get diagnostics v_rows = row_count;
  if v_rows > 0 then
    insert into leaderboard_totals (portal_id, user_id, total_xp)
    values (p_portal, p_user, p_amount)
    on conflict (portal_id, user_id)
    do update set total_xp = leaderboard_totals.total_xp + excluded.total_xp,
                  updated_at = now();
  end if;
  return v_rows > 0;
end;
$$;

-- ---------------------------------------------------------------------------
-- evaluate_badges — idempotent badge awards for a user. Service-role only.
-- Handles first_approved, n_approved, early_bird, xp_milestone automatically;
-- resource_assignment / perfect_week / manual are awarded manually.
-- ---------------------------------------------------------------------------
create or replace function evaluate_badges(p_portal uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  b record;
  v_count integer;
  v_total integer;
  v_qualifies boolean;
begin
  select count(*) into v_count from submissions
    where portal_id = p_portal and student_id = p_user and status = 'approved';
  select coalesce(total_xp, 0) into v_total from leaderboard_totals
    where portal_id = p_portal and user_id = p_user;
  v_total := coalesce(v_total, 0);

  for b in
    select * from badges
    where is_active and (portal_id = p_portal or portal_id is null)
  loop
    v_qualifies := false;
    if b.rule_type = 'first_approved' then
      v_qualifies := v_count >= 1;
    elsif b.rule_type = 'n_approved' then
      v_qualifies := v_count >= coalesce((b.rule_config->>'n')::int, 3);
    elsif b.rule_type = 'xp_milestone' then
      v_qualifies := v_total >= coalesce((b.rule_config->>'xp')::int, 500);
    elsif b.rule_type = 'early_bird' then
      select exists (
        select 1 from submissions s join assignments a on a.id = s.assignment_id
        where s.portal_id = p_portal and s.student_id = p_user
          and s.status = 'approved' and s.submitted_at is not null
          and (a.early_deadline_at is not null or a.due_at is not null)
          and s.submitted_at <= coalesce(a.early_deadline_at, a.due_at - interval '24 hours')
      ) into v_qualifies;
    end if;

    if v_qualifies then
      insert into user_badges (portal_id, user_id, badge_id, source_reference)
      values (p_portal, p_user, b.id, 'auto')
      on conflict (portal_id, user_id, badge_id) do nothing;
      if found and b.xp_reward > 0 then
        perform award_xp(p_portal, p_user, b.xp_reward, 'badge_reward',
                         null, null, b.id, null, 'Badge reward',
                         'badge:' || b.id || ':' || p_user);
      end if;
    end if;
  end loop;
end;
$$;

revoke execute on function award_xp(uuid, uuid, integer, xp_event_type, uuid, uuid, uuid, uuid, text, text)
  from public, anon, authenticated;
revoke execute on function evaluate_badges(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table xp_events          enable row level security;
alter table badges             enable row level security;
alter table user_badges        enable row level security;
alter table leaderboard_totals enable row level security;

create policy xp_events_select on xp_events for select using (
  user_id = auth.uid() or is_active_admin(portal_id)
);
create policy user_badges_select on user_badges for select using (
  user_id = auth.uid() or is_active_admin(portal_id)
);
create policy leaderboard_self on leaderboard_totals for select using (
  user_id = auth.uid() or is_active_admin(portal_id)
);

-- badges: system templates readable by all authenticated; custom by portal readers;
-- writes (custom only) by admins.
create policy badges_select on badges for select using (
  portal_id is null
  or portal_published_readable(portal_id)
  or is_active_admin(portal_id)
);
create policy badges_insert on badges for insert to authenticated
  with check (portal_id is not null and is_active_admin(portal_id));
create policy badges_update on badges for update to authenticated
  using (portal_id is not null and is_active_admin(portal_id))
  with check (portal_id is not null and is_active_admin(portal_id));

-- ---------------------------------------------------------------------------
-- Seed default system badge templates (portal_id null)
-- ---------------------------------------------------------------------------
insert into badges (portal_id, name, description, icon, rule_type, rule_config, xp_reward) values
  (null, 'First Step', 'Your first approved assignment', '🎯', 'first_approved', '{}', 0),
  (null, 'On a Roll', 'Three approved assignments', '🔥', 'n_approved', '{"n":3}', 0),
  (null, 'Resource Explorer', 'Completed a resource-related assignment', '🧭', 'resource_assignment', '{}', 0),
  (null, 'Early Bird', 'Approved before the early deadline', '🐦', 'early_bird', '{}', 0),
  (null, 'Perfect Week', 'All weekly assignments approved', '⭐', 'perfect_week', '{}', 0),
  (null, 'Class Champion', 'Reached a portal XP milestone', '🏆', 'xp_milestone', '{"xp":500}', 0);
