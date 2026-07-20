-- 0008_audit_notifications.sql — Audit log + in-app notifications (BE-P6)
-- Both are written server-side only (admin client after role checks). Audit is
-- append-only and owner-readable; notifications are recipient-scoped.

create type notification_type as enum (
  'new_assignment', 'due_soon', 'submission_approved', 'changes_requested',
  'badge_unlocked', 'level_gained', 'invited', 'role_changed'
);

-- ---------------------------------------------------------------------------
-- audit_logs
-- ---------------------------------------------------------------------------
create table audit_logs (
  id            uuid primary key default gen_random_uuid(),
  portal_id     uuid not null references portals (id) on delete cascade,
  actor_id      uuid references profiles (id),
  action        text not null,
  entity_type   text,
  entity_id     uuid,
  safe_metadata jsonb,
  created_at    timestamptz not null default now()
);
create index audit_logs_portal_idx on audit_logs (portal_id, created_at desc);

-- ---------------------------------------------------------------------------
-- notifications
-- ---------------------------------------------------------------------------
create table notifications (
  id         uuid primary key default gen_random_uuid(),
  portal_id  uuid not null references portals (id) on delete cascade,
  user_id    uuid not null references profiles (id) on delete cascade,
  type       notification_type not null,
  payload    jsonb not null default '{}'::jsonb,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on notifications (user_id, read_at, created_at desc);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table audit_logs    enable row level security;
alter table notifications enable row level security;

-- Audit: readable by the portal owner only; append-only; no client writes.
create policy audit_select on audit_logs for select using (is_portal_owner(portal_id));

-- Notifications: recipient reads + updates (read state) their own; no client insert.
create policy notifications_select on notifications for select using (user_id = auth.uid());
create policy notifications_update on notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
