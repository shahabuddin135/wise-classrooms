-- 0018_notification_routes.sql — more notification kinds.
--
-- Every notification now also carries a `url` in its payload (written by the app
-- layer, no schema change needed) so tapping one lands on the exact thing that
-- changed instead of the portal home. These new labels cover the events people
-- actually asked to hear about: classes, library additions, review feedback,
-- XP, and roster changes.
--
-- (ALTER TYPE ... ADD VALUE only adds the label; no data is rewritten. The new
-- values are deliberately NOT used in this migration — Postgres forbids using an
-- enum value in the same transaction that adds it.)

-- Class schedule
alter type notification_type add value if not exists 'class_scheduled';    -- a new class was put on the calendar
alter type notification_type add value if not exists 'class_reminder';     -- starting soon
alter type notification_type add value if not exists 'class_started';      -- live now, join link is open
alter type notification_type add value if not exists 'class_cancelled';    -- called off (with reason)
alter type notification_type add value if not exists 'class_rescheduled';  -- moved (with reason)

-- Library
alter type notification_type add value if not exists 'new_resource';
alter type notification_type add value if not exists 'new_media';

-- Review + progress
alter type notification_type add value if not exists 'feedback_received';  -- comment without a decision
alter type notification_type add value if not exists 'xp_awarded';         -- bonus / correction XP

-- Roster
alter type notification_type add value if not exists 'member_joined';      -- teachers: someone joined
alter type notification_type add value if not exists 'poked';              -- teachers: a student poked
