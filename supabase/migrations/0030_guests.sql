-- ---------------------------------------------------------------------------
-- 0030 — Guests (MEMORY D46)
--
-- A guest is a Supabase anonymous user: role 'authenticated', JWT claim
-- is_anonymous = true, and no email. Saving the account later links an email
-- (or Google) to the SAME user id, so nothing a guest made has to move.
--
-- This migration:
--   1. stops new-user sign-up failing for a user with no email,
--   2. keeps profiles.is_guest in step with auth.users.is_anonymous,
--   3. gives SQL an is_guest() test for functions guests may not use,
--   4. limits a guest to one live classroom,
--   5. narrows who may read a profile (guests make the old rule too open),
--   6. adds purge_stale_guests(), which nothing in the app ever calls.
--
-- Turning guests on is a project setting (Authentication, Sign In / Providers,
-- "Allow anonymous sign-ins"). Until it is on, none of this changes anything.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 1 + 2. Profiles for users without an email, and the guest flag.
--
-- handle_new_user used split_part(new.email, '@', 1) as the fallback name. For
-- a user with no email that is NULL, and inserting NULL into the NOT NULL
-- display_name failed the whole sign-in ("Database error saving new user").
-- The name a guest typed arrives as raw_user_meta_data.display_name; anyone
-- calling the Auth API by hand could send any length, so it is trimmed and
-- capped here rather than trusted.
-- ---------------------------------------------------------------------------
alter table profiles add column if not exists is_guest boolean not null default false;

update profiles p
   set is_guest = true
  from auth.users u
 where u.id = p.id
   and coalesce(u.is_anonymous, false)
   and not p.is_guest;

create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, is_guest)
  values (
    new.id,
    left(
      coalesce(
        nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
        nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
        'Guest'
      ),
      80
    ),
    coalesce(new.is_anonymous, false)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- When a guest saves the account, Auth flips is_anonymous to false.
create or replace function sync_guest_flag()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.is_anonymous is distinct from old.is_anonymous then
    update public.profiles
       set is_guest = coalesce(new.is_anonymous, false)
     where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_guest_change on auth.users;
create trigger on_auth_user_guest_change
  after update of is_anonymous on auth.users
  for each row execute function sync_guest_flag();

-- profiles_update_self lets a person edit their own row. The guest flag is not
-- theirs to edit: only the trigger above (running as the table owner) may.
-- Deliberately NOT security definer, so current_user is the caller.
create or replace function profiles_guard_guest_flag()
returns trigger
language plpgsql
as $$
begin
  if new.is_guest is distinct from old.is_guest and current_user in ('authenticated', 'anon') then
    new.is_guest := old.is_guest;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_guest_flag on profiles;
create trigger profiles_guard_guest_flag
  before update on profiles
  for each row execute function profiles_guard_guest_flag();

-- A name is a name, not a payload. NOT VALID: existing rows are not re-checked.
alter table profiles drop constraint if exists display_name_length;
alter table profiles
  add constraint display_name_length
  check (char_length(btrim(display_name)) between 1 and 80) not valid;

-- ---------------------------------------------------------------------------
-- 3. is_guest() — true when the caller's JWT says anonymous.
-- Read from the token, not from profiles, so it cannot be argued with.
-- ---------------------------------------------------------------------------
create or replace function is_guest()
returns boolean
language sql
stable
as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
$$;

grant execute on function is_guest() to authenticated, anon;

-- ---------------------------------------------------------------------------
-- 4. One live classroom per guest. More needs a saved account, so that a
-- classroom other people depend on always has an owner who can sign back in.
-- ---------------------------------------------------------------------------
create or replace function portals_guest_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if is_guest() and exists (
    select 1 from portals where owner_id = new.owner_id and deleted_at is null
  ) then
    raise exception 'GUEST_LIMIT';
  end if;
  return new;
end;
$$;

drop trigger if exists portals_guest_limit on portals;
create trigger portals_guest_limit
  before insert on portals
  for each row execute function portals_guest_limit();

-- A guest never becomes a co-teacher, and a classroom is never handed to one:
-- someone running other people's class must be able to sign back in. Checked
-- on the membership row itself, so an invite link, a role change and an
-- ownership transfer are all covered, however they are called. A guest still
-- owns the classroom they created (that row is inserted, not changed).
create or replace function members_guest_roles()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_guarded boolean := false;
begin
  if new.role = 'admin' then
    v_guarded := true;
  elsif new.role = 'owner' and tg_op = 'UPDATE' then
    v_guarded := old.role is distinct from 'owner';
  end if;
  if v_guarded and exists (select 1 from profiles where id = new.user_id and is_guest) then
    raise exception 'GUEST_ROLE';
  end if;
  return new;
end;
$$;

drop trigger if exists members_guest_roles on portal_members;
create trigger members_guest_roles
  before insert or update of role on portal_members
  for each row execute function members_guest_roles();

-- ---------------------------------------------------------------------------
-- 5. Who may read a profile.
--
-- 0002 let every signed-in user read every profile: names, avatars and
-- last_seen_at for everyone on the platform, students included (D15 names
-- them carefully on screen, and this undid that through the API). With guests,
-- "signed in" costs nothing, so the rule becomes what the app already assumes:
-- yourself, anyone whose membership row you can see (it mirrors
-- portal_members_select_comembers), and the teachers of a public or unlisted
-- classroom, whose names its page shows to visitors.
-- ---------------------------------------------------------------------------
create or replace function can_see_profile(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_user = auth.uid()
      or exists (
        select 1 from portal_members them
         where them.user_id = p_user
           and is_portal_member(them.portal_id)
      )
      or exists (
        select 1
          from portal_members t
          join portals p on p.id = t.portal_id
         where t.user_id = p_user
           and t.status = 'active'
           and t.role in ('owner', 'admin')
           and p.deleted_at is null
           and p.visibility in ('public', 'unlisted')
      );
$$;

grant execute on function can_see_profile(uuid) to authenticated;

drop policy if exists profiles_select_authenticated on profiles;
drop policy if exists profiles_select_visible on profiles;
create policy profiles_select_visible
  on profiles for select
  to authenticated
  using (can_see_profile(id));

-- ---------------------------------------------------------------------------
-- 6. purge_stale_guests — the owner's to run or schedule; the app never calls
-- it (no unasked deletes). A dry run is the default and changes nothing.
--
-- A guest is removed only when ALL of these hold:
--   * created more than p_days ago, and not seen for p_days (floor: 7 days);
--   * owns no classroom (live or deleted);
--   * belongs to no classroom whose owner is a saved account — a real
--     teacher's register, marks and submissions include them, so they stay.
-- Each deletion stands alone: a row something still points at skips that
-- guest and is counted, it does not stop the run.
-- ---------------------------------------------------------------------------
create or replace function purge_stale_guests(p_days integer default 30, p_dry_run boolean default true)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_days       integer := greatest(coalesce(p_days, 30), 7);
  v_cutoff     timestamptz := now() - make_interval(days => greatest(coalesce(p_days, 30), 7));
  v_id         uuid;
  v_candidates integer := 0;
  v_deleted    integer := 0;
  v_skipped    integer := 0;
begin
  for v_id in
    select u.id
      from auth.users u
      left join public.profiles p on p.id = u.id
     where coalesce(u.is_anonymous, false)
       and u.created_at < v_cutoff
       and coalesce(p.last_seen_at, u.last_sign_in_at, u.created_at) < v_cutoff
       and not exists (select 1 from public.portals o where o.owner_id = u.id)
       and not exists (
         select 1
           from public.portal_members m
           join public.portals o on o.id = m.portal_id
           join auth.users ou on ou.id = o.owner_id
          where m.user_id = u.id
            and not coalesce(ou.is_anonymous, false)
       )
  loop
    v_candidates := v_candidates + 1;
    if not p_dry_run then
      begin
        delete from auth.users where id = v_id;
        v_deleted := v_deleted + 1;
      exception when others then
        v_skipped := v_skipped + 1;
      end;
    end if;
  end loop;

  return jsonb_build_object(
    'dry_run', p_dry_run,
    'older_than_days', v_days,
    'candidates', v_candidates,
    'deleted', v_deleted,
    'skipped', v_skipped
  );
end;
$$;

revoke execute on function purge_stale_guests(integer, boolean) from public, anon, authenticated;
