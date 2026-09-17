-- 0027_email_notifications.sql — email delivery for the notifications people
-- would otherwise only see the next time they open the app.
--
-- The bell stays the primary channel. Email exists for the small set of events
-- that are useless if you find out three days later: new work, a changed
-- deadline, a cancelled class, a teacher asking for changes. Everything else
-- stays in-app only, so the inbox does not become noise a student learns to
-- ignore.
--
-- This is NOT a reversal of the ntfy decision in 0020. That was a third-party
-- push service the student had to install an app for and subscribe to. Email is
-- an address every account already has, needs no setup, and is where school
-- announcements have always gone.
--
-- Three tables and one function:
--
--   email_prefs            one row per person: the master switch, per-type
--                          mutes, and their unsubscribe token
--   notification_emails    the send-once ledger, keyed by notification id
--   email_recipients()     who should get an email, resolved server-side
--
-- SECURITY
--   * The unsubscribe token is a credential: knowing it lets the holder turn
--     that person's emails off, so it is NEVER readable by the client, not even
--     by its owner (the column is excluded from the view the app reads and the
--     table itself is not client-readable). The app reaches it with the service
--     role when it builds a link, and the unsubscribe route looks a person up
--     BY the token and can do nothing else with it.
--   * A token can only ever turn emails off or open a person's own preferences.
--     It cannot read a name, an address, a classroom, or any classroom content.
--   * email_recipients() is security definer because it joins auth.users for
--     addresses, which no client role may read. It is revoked from anon and
--     authenticated entirely: only the service role calls it.
--   * Nothing here stores or returns an email address to a browser.

-- ---------------------------------------------------------------------------
-- Preferences
-- ---------------------------------------------------------------------------
create table if not exists email_prefs (
  user_id       uuid primary key references profiles (id) on delete cascade,
  -- The master switch. Off means we never email this person about a
  -- notification again, whatever the per-type list says.
  enabled       boolean not null default true,
  -- Types the person has switched off. Empty = every emailable type.
  muted_types   notification_type[] not null default '{}',
  -- CSPRNG, generated server-side, 32 hex chars. Never sent to a browser.
  unsub_token   text not null unique,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint unsub_token_format check (unsub_token ~ '^[a-f0-9]{32,64}$')
);

drop trigger if exists email_prefs_set_updated_at on email_prefs;
create trigger email_prefs_set_updated_at
  before update on email_prefs
  for each row execute function set_updated_at();

alter table email_prefs enable row level security;

-- No client policies at all. The settings UI reads and writes through server
-- actions with the service role, which keeps the token out of every response
-- shape the client could ask for. (Supabase grants table privileges to
-- authenticated directly, so RLS with no policy is what actually denies here;
-- the revoke below removes the privilege as well.)
revoke all on table email_prefs from anon, authenticated;

-- ---------------------------------------------------------------------------
-- The send-once ledger
-- ---------------------------------------------------------------------------
-- A server action can be retried, a deploy can replay a request, and a fan-out
-- to thirty students is thirty rows that must not become sixty emails. One row
-- per notification, inserted before the send, so a duplicate attempt loses the
-- race on the primary key and stops.
create table if not exists notification_emails (
  notification_id uuid primary key references notifications (id) on delete cascade,
  -- 'sent' once the provider accepted it, 'failed' if it did not. Kept either
  -- way: a failure that is retried forever is worse than one that is dropped.
  status          text not null default 'pending',
  provider_id     text,
  error           text,
  created_at      timestamptz not null default now(),
  constraint notification_email_status check (status in ('pending', 'sent', 'failed'))
);

create index if not exists notification_emails_created_idx
  on notification_emails (created_at desc);

alter table notification_emails enable row level security;
revoke all on table notification_emails from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Who gets an email
-- ---------------------------------------------------------------------------
-- Given the notification rows just written, return the ones that should also go
-- out by email, with the address and the name to greet. A person is included
-- only if all of these hold:
--   * they have a confirmed email address on their account
--   * their master switch is on and this type is not muted (no row at all means
--     default on, so a new account gets the important emails without opting in)
--   * this notification has not been emailed before
--   * they are still an active member of the portal
--
-- Returning the token here is what lets the caller build a working unsubscribe
-- link without a second round trip; the caller is the service role only.
create or replace function email_recipients(p_notifications uuid[])
returns table (
  notification_id uuid,
  user_id         uuid,
  email           text,
  display_name    text,
  portal_id       uuid,
  portal_name     text,
  portal_slug     text,
  type            notification_type,
  payload         jsonb,
  unsub_token     text
)
language sql
security definer
set search_path = public, auth
as $$
  select
    n.id,
    n.user_id,
    u.email::text,
    p.display_name,
    n.portal_id,
    po.name,
    po.slug,
    n.type,
    n.payload,
    coalesce(ep.unsub_token, '')
  from notifications n
    join profiles p        on p.id = n.user_id
    join auth.users u      on u.id = n.user_id
    join portals po        on po.id = n.portal_id
    join portal_members pm on pm.portal_id = n.portal_id
                          and pm.user_id = n.user_id
                          and pm.status = 'active'
    left join email_prefs ep on ep.user_id = n.user_id
  where n.id = any (p_notifications)
    and u.email is not null
    and u.email_confirmed_at is not null
    and coalesce(ep.enabled, true)
    and not (n.type = any (coalesce(ep.muted_types, '{}'::notification_type[])))
    and not exists (select 1 from notification_emails ne where ne.notification_id = n.id);
$$;

revoke all on function email_recipients(uuid[]) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Unsubscribing
-- ---------------------------------------------------------------------------
-- The one thing a token may do. Called by the service role from the unsubscribe
-- route; takes a token and either a single type to mute or nothing, which turns
-- the master switch off. Returns true when a person was found, so the route can
-- tell a bad link from a working one without revealing whose it was.
create or replace function email_unsubscribe(p_token text, p_type notification_type default null)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
begin
  select user_id into v_user from email_prefs where unsub_token = p_token;
  if v_user is null then
    return false;
  end if;

  if p_type is null then
    update email_prefs set enabled = false where user_id = v_user;
  else
    update email_prefs
       set muted_types = (
         select array_agg(distinct t)
         from unnest(muted_types || array[p_type]) as t
       )
     where user_id = v_user;
  end if;
  return true;
end;
$$;

revoke all on function email_unsubscribe(text, notification_type) from public, anon, authenticated;
