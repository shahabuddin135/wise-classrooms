-- =============================================================================
-- 0033_new_user_names — one rule for naming a new profile (Google and guests)
-- =============================================================================
-- Two migrations each replaced handle_new_user() with a rule of their own:
--
--   0028_oauth_profile_names takes the name Google sends (full_name, name), but
--   falls back to the email prefix. A guest has no email, so that is NULL, the
--   insert into the NOT NULL display_name fails, and so does the guest's whole
--   sign-in ("Database error saving new user").
--
--   0030_guests falls back to 'Guest' and sets is_guest, but ignores Google's
--   name, so a Google user starts out named after their email prefix.
--
-- Whichever ran last won. This runs after both and keeps both: the name typed
-- at sign-up, then Google's, then the email prefix, then 'Guest'; trimmed and
-- capped at 60 characters, the limit the app validates names to.
--
-- Same function, same trigger. Existing profiles are left alone.
-- =============================================================================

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
        nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
        nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
        nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
        'Guest'
      ),
      60
    ),
    coalesce(new.is_anonymous, false)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
