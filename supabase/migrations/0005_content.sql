-- 0005_content.sql — Announcements, resources, media (BE-P3)
-- Reads: published content follows portal visibility (via portal_published_readable);
-- drafts/archived only to admins. Writes: active admins/owners only. Authorship is
-- pinned to auth.uid() via RLS WITH CHECK.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type importance as enum ('normal', 'important', 'urgent');
create type content_status as enum ('draft', 'published', 'archived');
create type resource_type as enum
  ('link', 'document', 'pdf', 'presentation', 'repo', 'download', 'tool', 'website');
create type media_type as enum ('image', 'video_file', 'embed');

-- ---------------------------------------------------------------------------
-- Helper: may the current user read PUBLISHED content in this portal?
-- (public/unlisted portals → anyone; private → active members). Definer so it
-- doesn't recurse through portals RLS.
-- ---------------------------------------------------------------------------
create or replace function portal_published_readable(p_portal uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from portals p
    where p.id = p_portal
      and p.deleted_at is null
      and (p.visibility in ('public', 'unlisted') or is_portal_member(p.id))
  );
$$;

-- ---------------------------------------------------------------------------
-- announcements
-- ---------------------------------------------------------------------------
create table announcements (
  id              uuid primary key default gen_random_uuid(),
  portal_id       uuid not null references portals (id) on delete cascade,
  title           text not null,
  body            text not null,
  importance      importance not null default 'normal',
  is_pinned       boolean not null default false,
  status          content_status not null default 'draft',
  publish_at      timestamptz,
  related_link    text,
  attachment_path text,
  created_by      uuid not null references profiles (id),
  updated_by      uuid references profiles (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  archived_at     timestamptz
);
create index announcements_portal_idx on announcements (portal_id, is_pinned desc, publish_at desc);
create trigger announcements_set_updated_at before update on announcements
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- resources
-- ---------------------------------------------------------------------------
create table resources (
  id             uuid primary key default gen_random_uuid(),
  portal_id      uuid not null references portals (id) on delete cascade,
  title          text not null,
  description    text,
  resource_type  resource_type not null default 'link',
  url            text,
  storage_path   text,
  thumbnail_path text,
  category       text,
  is_featured    boolean not null default false,
  status         content_status not null default 'draft',
  sort_order     integer not null default 0,
  created_by     uuid not null references profiles (id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index resources_portal_idx on resources (portal_id, sort_order, created_at);
create trigger resources_set_updated_at before update on resources
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- media_items
-- ---------------------------------------------------------------------------
create table media_items (
  id             uuid primary key default gen_random_uuid(),
  portal_id      uuid not null references portals (id) on delete cascade,
  title          text not null,
  caption        text,
  media_type     media_type not null,
  source_url     text,
  storage_path   text,
  thumbnail_path text,
  category       text,
  status         content_status not null default 'draft',
  sort_order     integer not null default 0,
  created_by     uuid not null references profiles (id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index media_portal_idx on media_items (portal_id, sort_order, created_at);
create trigger media_set_updated_at before update on media_items
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- RLS — enable + policies
-- ---------------------------------------------------------------------------
alter table announcements enable row level security;
alter table resources     enable row level security;
alter table media_items   enable row level security;

-- announcements
create policy announcements_select on announcements for select using (
  is_active_admin(portal_id)
  or (status = 'published'
      and (publish_at is null or publish_at <= now())
      and portal_published_readable(portal_id))
);
create policy announcements_insert on announcements for insert to authenticated
  with check (is_active_admin(portal_id) and created_by = auth.uid());
create policy announcements_update on announcements for update to authenticated
  using (is_active_admin(portal_id)) with check (is_active_admin(portal_id));
create policy announcements_delete on announcements for delete to authenticated
  using (is_active_admin(portal_id));

-- resources
create policy resources_select on resources for select using (
  is_active_admin(portal_id)
  or (status = 'published' and portal_published_readable(portal_id))
);
create policy resources_insert on resources for insert to authenticated
  with check (is_active_admin(portal_id) and created_by = auth.uid());
create policy resources_update on resources for update to authenticated
  using (is_active_admin(portal_id)) with check (is_active_admin(portal_id));
create policy resources_delete on resources for delete to authenticated
  using (is_active_admin(portal_id));

-- media
create policy media_select on media_items for select using (
  is_active_admin(portal_id)
  or (status = 'published' and portal_published_readable(portal_id))
);
create policy media_insert on media_items for insert to authenticated
  with check (is_active_admin(portal_id) and created_by = auth.uid());
create policy media_update on media_items for update to authenticated
  using (is_active_admin(portal_id)) with check (is_active_admin(portal_id));
create policy media_delete on media_items for delete to authenticated
  using (is_active_admin(portal_id));
