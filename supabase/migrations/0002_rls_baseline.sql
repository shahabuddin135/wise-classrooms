-- 0002_rls_baseline.sql — RLS baseline + membership helpers (BE-P0-04)
-- Default posture is DENY: RLS is enabled and only the policies below grant access.
-- Full portal/membership write policies are refined in Phase 2 (BE-P2-09).

-- ---------------------------------------------------------------------------
-- Membership helper functions
-- SECURITY DEFINER so they can read portal_members without triggering the
-- calling user's RLS (prevents infinite policy recursion). They only ever
-- answer questions about the CURRENT auth.uid().
-- ---------------------------------------------------------------------------
create or replace function is_portal_member(p_portal uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from portal_members
    where portal_id = p_portal
      and user_id = auth.uid()
      and status = 'active'
  );
$$;

create or replace function portal_role(p_portal uuid)
returns member_role
language sql
stable
security definer
set search_path = public
as $$
  select role from portal_members
  where portal_id = p_portal
    and user_id = auth.uid()
    and status = 'active';
$$;

create or replace function is_active_admin(p_portal uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from portal_members
    where portal_id = p_portal
      and user_id = auth.uid()
      and status = 'active'
      and role in ('owner', 'admin')
  );
$$;

create or replace function is_portal_owner(p_portal uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from portal_members
    where portal_id = p_portal
      and user_id = auth.uid()
      and status = 'active'
      and role = 'owner'
  );
$$;

-- ---------------------------------------------------------------------------
-- Enable RLS (default-deny) on all base tables
-- ---------------------------------------------------------------------------
alter table profiles        enable row level security;
alter table portals         enable row level security;
alter table portal_members  enable row level security;

-- ---------------------------------------------------------------------------
-- profiles policies
--   read: public display fields readable by any authenticated user (for display);
--   write: a user may update only their own row. Inserts happen via the signup
--   trigger (security definer), so no INSERT policy is granted to clients.
-- ---------------------------------------------------------------------------
create policy profiles_select_authenticated
  on profiles for select
  to authenticated
  using (true);

create policy profiles_update_self
  on profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- ---------------------------------------------------------------------------
-- portals policies (baseline; refined in BE-P2-09)
--   read: published portals (public/unlisted, not deleted) are readable by
--   anyone; private portals only by active members; deleted only by owner.
--   write: create by any authenticated user (owner_id must be self); update by
--   active admins/owners; no client DELETE (soft-delete via server action).
-- ---------------------------------------------------------------------------
create policy portals_select_visible
  on portals for select
  using (
    (deleted_at is null and visibility in ('public', 'unlisted'))
    or is_portal_member(id)
    or is_portal_owner(id)
  );

create policy portals_insert_self_owner
  on portals for insert
  to authenticated
  with check (owner_id = auth.uid());

create policy portals_update_admin
  on portals for update
  to authenticated
  using (is_active_admin(id))
  with check (is_active_admin(id));

-- ---------------------------------------------------------------------------
-- portal_members policies (baseline)
--   read: active members can see co-members of the same portal.
--   Role/status writes are handled by server actions using the service-role
--   client (which enforces app-level authorization), so no broad client
--   INSERT/UPDATE policy is granted here. The owner membership row on portal
--   creation is inserted by the create-portal server action.
-- ---------------------------------------------------------------------------
create policy portal_members_select_comembers
  on portal_members for select
  to authenticated
  using (is_portal_member(portal_id) or user_id = auth.uid());
