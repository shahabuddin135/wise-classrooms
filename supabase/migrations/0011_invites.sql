-- 0011_invites.sql — Invite links for students and co-teachers (admins).
-- An admin/owner generates a tokened link; anyone signed-in who opens it joins
-- with the invite's role. redeem_invite / invite_info are SECURITY DEFINER so a
-- not-yet-member can resolve + redeem a token.

create table portal_invites (
  id          uuid primary key default gen_random_uuid(),
  portal_id   uuid not null references portals (id) on delete cascade,
  token       text not null unique,
  role        member_role not null default 'student',
  created_by  uuid references profiles (id),
  expires_at  timestamptz,
  max_uses    integer,
  uses        integer not null default 0,
  created_at  timestamptz not null default now(),
  constraint invite_role_valid check (role in ('admin', 'student'))
);
create index portal_invites_portal_idx on portal_invites (portal_id, created_at desc);

-- ---------------------------------------------------------------------------
-- invite_info — public-safe details for the accept screen.
-- ---------------------------------------------------------------------------
create or replace function invite_info(p_token text)
returns table (portal_name text, portal_slug text, invite_role member_role, valid boolean)
language sql
stable
security definer
set search_path = public
as $$
  select p.name, p.slug, i.role,
         (i.expires_at is null or i.expires_at > now())
         and (i.max_uses is null or i.uses < i.max_uses)
         and p.deleted_at is null
  from portal_invites i
  join portals p on p.id = i.portal_id
  where i.token = p_token;
$$;

-- ---------------------------------------------------------------------------
-- redeem_invite — join the portal with the invite's role. Idempotent for
-- existing members. Returns the portal slug.
-- ---------------------------------------------------------------------------
create or replace function redeem_invite(p_token text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inv portal_invites;
  v_slug text;
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED'; end if;

  select * into v_inv from portal_invites where token = p_token;
  if not found then raise exception 'INVALID'; end if;
  if v_inv.expires_at is not null and v_inv.expires_at < now() then raise exception 'EXPIRED'; end if;
  if v_inv.max_uses is not null and v_inv.uses >= v_inv.max_uses then raise exception 'USED_UP'; end if;

  select slug into v_slug from portals where id = v_inv.portal_id and deleted_at is null;
  if v_slug is null then raise exception 'INVALID'; end if;

  if exists (select 1 from portal_members where portal_id = v_inv.portal_id and user_id = auth.uid()) then
    -- Already a member: reactivate if needed; don't change an existing role.
    update portal_members
      set status = 'active', joined_at = coalesce(joined_at, now())
      where portal_id = v_inv.portal_id and user_id = auth.uid() and status <> 'active';
    return v_slug;
  end if;

  insert into portal_members (portal_id, user_id, role, status, joined_at)
  values (v_inv.portal_id, auth.uid(), v_inv.role, 'active', now());
  update portal_invites set uses = uses + 1 where id = v_inv.id;
  return v_slug;
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS — admins of the portal can see its invites; writes go via the admin client.
-- ---------------------------------------------------------------------------
alter table portal_invites enable row level security;
create policy invites_select on portal_invites for select using (is_active_admin(portal_id));
