-- 0001_base.sql — Wise Portals base schema (BE-P0-03)
-- Enums, profiles, portals, portal_members, indexes, one-owner constraint, triggers.
-- RLS is enabled in 0002_rls_baseline.sql. Later phases add content/assignments/etc.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type visibility as enum ('public', 'unlisted', 'private');
create type join_mode as enum ('open', 'code', 'invite', 'disabled');
create type leaderboard_visibility as enum ('everyone', 'members', 'hidden');
create type leaderboard_name_mode as enum ('full', 'first_initial', 'nickname');
create type member_role as enum ('owner', 'admin', 'student');
create type member_status as enum ('invited', 'active', 'suspended');

-- ---------------------------------------------------------------------------
-- updated_at helper
-- ---------------------------------------------------------------------------
create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles  (public projection of auth.users; never stores email)
-- ---------------------------------------------------------------------------
create table profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'New user',
  username     text unique,
  avatar_url   text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint username_format check (
    username is null or username ~ '^[a-z0-9_]{3,30}$'
  )
);

create trigger profiles_set_updated_at
  before update on profiles
  for each row execute function set_updated_at();

-- Create a profile row automatically on signup.
create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ---------------------------------------------------------------------------
-- portals
-- ---------------------------------------------------------------------------
create table portals (
  id                     uuid primary key default gen_random_uuid(),
  owner_id               uuid not null references profiles (id),
  name                   text not null,
  slug                   text not null unique,
  description            text,
  icon                   text,
  cover_path             text,
  accent                 text,
  visibility             visibility not null default 'private',
  join_mode              join_mode not null default 'code',
  join_code_hash         text,
  leaderboard_visibility leaderboard_visibility not null default 'members',
  leaderboard_name_mode  leaderboard_name_mode not null default 'first_initial',
  deleted_at             timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  constraint slug_format check (slug ~ '^[a-z0-9-]{3,40}$')
);

create trigger portals_set_updated_at
  before update on portals
  for each row execute function set_updated_at();

create index portals_owner_id_idx on portals (owner_id);
create index portals_visibility_idx on portals (visibility) where deleted_at is null;

-- ---------------------------------------------------------------------------
-- portal_members
-- ---------------------------------------------------------------------------
create table portal_members (
  portal_id  uuid not null references portals (id) on delete cascade,
  user_id    uuid not null references profiles (id) on delete cascade,
  role       member_role not null,
  status     member_status not null default 'active',
  nickname   text,
  joined_at  timestamptz,
  created_at timestamptz not null default now(),
  primary key (portal_id, user_id)
);

create index portal_members_user_id_idx on portal_members (user_id);
create index portal_members_portal_role_idx on portal_members (portal_id, role);

-- Exactly one ACTIVE owner per portal (D6, database-safe).
create unique index one_active_owner_per_portal
  on portal_members (portal_id)
  where role = 'owner' and status = 'active';
