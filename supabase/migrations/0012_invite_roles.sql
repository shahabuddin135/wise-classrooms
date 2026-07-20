-- 0012_invite_roles.sql — Harden invite redemption.
-- Adds role-aware handling on top of 0011:
--   * Never downgrades an existing member (an owner/admin who opens a student
--     link keeps their higher role).
--   * A co-teacher (admin) link upgrades an existing student to admin.
--   * A "use" is consumed only when the invite actually changes the person's
--     standing (a genuine join, a reactivation, or a role upgrade) — re-clicking
--     a link you've already used is a harmless no-op and does not burn a seat.
--     Combined with single-use co-teacher links (see the app layer), this makes
--     admin invites self-invalidate after the co-teacher joins.

create or replace function redeem_invite(p_token text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inv      portal_invites;
  v_slug     text;
  v_existing portal_members;
  v_upgrade  boolean;
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED'; end if;

  select * into v_inv from portal_invites where token = p_token;
  if not found then raise exception 'INVALID'; end if;
  if v_inv.expires_at is not null and v_inv.expires_at < now() then raise exception 'EXPIRED'; end if;
  if v_inv.max_uses is not null and v_inv.uses >= v_inv.max_uses then raise exception 'USED_UP'; end if;

  select slug into v_slug from portals where id = v_inv.portal_id and deleted_at is null;
  if v_slug is null then raise exception 'INVALID'; end if;

  select * into v_existing from portal_members
    where portal_id = v_inv.portal_id and user_id = auth.uid();

  if found then
    -- Already linked to this portal. An admin link may promote a student; no
    -- link ever demotes an existing member.
    v_upgrade := v_inv.role = 'admin' and v_existing.role = 'student';
    update portal_members
       set status    = 'active',
           joined_at = coalesce(joined_at, now()),
           role      = case when v_upgrade then 'admin' else role end
     where portal_id = v_inv.portal_id and user_id = auth.uid();

    if v_existing.status <> 'active' or v_upgrade then
      update portal_invites set uses = uses + 1 where id = v_inv.id;
    end if;
    return v_slug;
  end if;

  insert into portal_members (portal_id, user_id, role, status, joined_at)
  values (v_inv.portal_id, auth.uid(), v_inv.role, 'active', now());
  update portal_invites set uses = uses + 1 where id = v_inv.id;
  return v_slug;
end;
$$;
