-- 0019_push_channels.sql — ntfy push delivery channel, one per user.
--
-- Wise Classrooms installs as a PWA, but a PWA that is closed cannot show a
-- notification without a push server. Rather than run our own VAPID stack we
-- publish to ntfy (https://ntfy.sh, self-hostable) over plain HTTPS, and the
-- person subscribes from the free ntfy app or the ntfy web app.
--
-- SECURITY: an ntfy topic IS the credential — anyone who knows it can read (and
-- publish to) that person's notifications. So:
--   * topics are generated server-side from a CSPRNG, never chosen by the user
--   * a topic is readable ONLY by its owner (RLS below) and never leaves the
--     server for anyone else
--   * no client INSERT policy — rotation/creation goes through a server action
--     using the admin client, so a user can never claim someone else's topic
--   * message bodies stay title-level ("Assignment approved"), never grades,
--     feedback text, or anything private

create table push_channels (
  user_id      uuid primary key references profiles (id) on delete cascade,
  topic        text not null unique,
  enabled      boolean not null default true,
  -- Types the person has switched off. Empty array = send everything.
  muted_types  notification_type[] not null default '{}',
  -- Set the first time a push is accepted by ntfy, so the UI can say "working".
  verified_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  -- ntfy allows [-_A-Za-z0-9], max 64. We generate 32 chars after a prefix.
  constraint push_topic_format check (topic ~ '^[A-Za-z0-9_-]{12,64}$')
);

create trigger push_channels_set_updated_at
  before update on push_channels
  for each row execute function set_updated_at();

alter table push_channels enable row level security;

-- Read + adjust your own channel. No INSERT policy: creation and rotation are
-- server-side only so the topic is always CSPRNG-generated.
create policy push_channels_select on push_channels for select to authenticated
  using (user_id = auth.uid());
create policy push_channels_update on push_channels for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy push_channels_delete on push_channels for delete to authenticated
  using (user_id = auth.uid());
