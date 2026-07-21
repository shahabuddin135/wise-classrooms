-- 0015_notification_types.sql — notify students & teachers about new/updated
-- announcements and assignment edits. Adds enum values used by the app layer.
-- (ALTER TYPE ... ADD VALUE only adds the label; no data is rewritten.)

alter type notification_type add value if not exists 'new_announcement';
alter type notification_type add value if not exists 'announcement_updated';
alter type notification_type add value if not exists 'assignment_updated';
