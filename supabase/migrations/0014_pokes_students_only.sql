-- 0014_pokes_students_only.sql — only students may poke teachers.
-- Adds a poker-role check on top of 0013: teachers/owners can no longer poke
-- each other (or anyone). Everything else is unchanged.

create or replace function poke_teacher(p_portal uuid, p_teacher uuid)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count bigint;
  v_role  member_role;
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED'; end if;
  if auth.uid() = p_teacher then raise exception 'SELF_POKE'; end if;

  select role into v_role from portal_members
    where portal_id = p_portal and user_id = auth.uid() and status = 'active';
  if v_role is null then raise exception 'NOT_MEMBER'; end if;
  if v_role <> 'student' then raise exception 'TEACHERS_CANT_POKE'; end if;

  if not exists (
    select 1 from portal_members
    where portal_id = p_portal and user_id = p_teacher
      and status = 'active' and role in ('owner', 'admin')
  ) then raise exception 'NOT_TEACHER'; end if;

  insert into teacher_pokes (portal_id, teacher_id, poker_id)
  values (p_portal, p_teacher, auth.uid());

  select count(*) into v_count
  from teacher_pokes where portal_id = p_portal and teacher_id = p_teacher;
  return v_count;
end;
$$;
