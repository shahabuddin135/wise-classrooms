-- 0004_portals_phase2.sql — Portals & membership writes (BE-P2, BE-P2-09)
-- Security posture: portal/membership writes do NOT go through broad client RLS.
-- They go through SECURITY DEFINER functions (atomic, invariant-enforcing) or the
-- server-side admin client (after app-level role checks). We also stop exposing
-- the join_code_hash column to clients.

-- ---------------------------------------------------------------------------
-- Remove broad client write policies from 0002 (replaced by functions/admin).
-- Reads (portals_select_visible, portal_members_select_comembers) remain.
-- ---------------------------------------------------------------------------
drop policy if exists portals_insert_self_owner on portals;
drop policy if exists portals_update_admin on portals;

-- Never expose the class-code hash to anon/authenticated (offline brute-force).
revoke select (join_code_hash) on portals from anon, authenticated;

-- ---------------------------------------------------------------------------
-- create_portal — atomic portal + owner membership. Runs as definer so it can
-- insert the owner membership row (no client insert policy exists).
-- ---------------------------------------------------------------------------
create or replace function create_portal(
  p_name text,
  p_slug text,
  p_description text,
  p_icon text,
  p_accent text,
  p_visibility visibility,
  p_join_mode join_mode,
  p_join_code_hash text
)
returns portals
language plpgsql
security definer
set search_path = public
as $$
declare
  v_portal portals;
begin
  if auth.uid() is null then
    raise exception 'UNAUTHENTICATED';
  end if;

  insert into portals (owner_id, name, slug, description, icon, accent, visibility, join_mode, join_code_hash)
  values (auth.uid(), p_name, p_slug, nullif(p_description, ''), nullif(p_icon, ''),
          nullif(p_accent, ''), p_visibility, p_join_mode, p_join_code_hash)
  returning * into v_portal;

  insert into portal_members (portal_id, user_id, role, status, joined_at)
  values (v_portal.id, auth.uid(), 'owner', 'active', now());

  return v_portal;
end;
$$;

-- ---------------------------------------------------------------------------
-- join_portal — self-service join for open/code modes. p_code_hash is the
-- HASH of the submitted code (hashing happens server-side before the call), so
-- the raw code never travels to the DB in comparable form.
-- ---------------------------------------------------------------------------
create or replace function join_portal(p_slug text, p_code_hash text)
returns portal_members
language plpgsql
security definer
set search_path = public
as $$
declare
  v_portal portals;
  v_member portal_members;
begin
  if auth.uid() is null then
    raise exception 'UNAUTHENTICATED';
  end if;

  select * into v_portal from portals where slug = p_slug and deleted_at is null;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if exists (select 1 from portal_members where portal_id = v_portal.id and user_id = auth.uid()) then
    raise exception 'ALREADY_MEMBER';
  end if;

  if v_portal.join_mode = 'disabled' then
    raise exception 'JOIN_DISABLED';
  elsif v_portal.join_mode = 'invite' then
    raise exception 'INVITE_ONLY';
  elsif v_portal.join_mode = 'code' then
    if p_code_hash is null or v_portal.join_code_hash is null or v_portal.join_code_hash <> p_code_hash then
      raise exception 'INVALID_CODE';
    end if;
  end if;

  insert into portal_members (portal_id, user_id, role, status, joined_at)
  values (v_portal.id, auth.uid(), 'student', 'active', now())
  returning * into v_member;

  return v_member;
end;
$$;

-- ---------------------------------------------------------------------------
-- transfer_ownership — atomic demote current owner → admin, promote target →
-- owner (order respects the one-active-owner unique index). Caller must be the
-- current owner; recent-reauth is enforced in the server action.
-- ---------------------------------------------------------------------------
create or replace function transfer_ownership(p_portal uuid, p_new_owner uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_portal_owner(p_portal) then
    raise exception 'FORBIDDEN';
  end if;
  if not exists (
    select 1 from portal_members
    where portal_id = p_portal and user_id = p_new_owner and status = 'active'
  ) then
    raise exception 'TARGET_NOT_MEMBER';
  end if;

  update portal_members set role = 'admin'
    where portal_id = p_portal and user_id = auth.uid() and role = 'owner';
  update portal_members set role = 'owner'
    where portal_id = p_portal and user_id = p_new_owner;
  update portals set owner_id = p_new_owner where id = p_portal;
end;
$$;
