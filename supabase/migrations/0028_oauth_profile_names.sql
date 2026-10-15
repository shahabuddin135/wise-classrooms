-- =============================================================================
-- 0028_oauth_profile_names — name new profiles from what Google sends (AUTH-11)
-- =============================================================================
-- Email sign-up stores the name the user typed as `display_name` in the auth
-- user's metadata. Google sends `full_name` and `name` instead, so until now a
-- Google user's profile was named after the part of their address before the @.
--
-- Same function, same trigger; only the name it picks changes. The provider's
-- name is trimmed and capped at 60 characters, the limit the app validates
-- names to. Existing profiles are left alone. The provider's avatar is not
-- copied: profiles.avatar_url holds a Storage path, not a URL.
--
-- Without this migration Google sign-in still works; the user just starts with
-- their email prefix as a name and can change it under Settings → Profile.
-- =============================================================================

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
    left(
      coalesce(
        nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
        nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
        nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
        split_part(new.email, '@', 1)
      ),
      60
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
