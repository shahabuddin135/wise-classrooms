-- 0020_drop_push_channels.sql — remove the external push channel table.
--
-- Reverses 0019. Notifications are in-app only again (the bell + the installed
-- app's icon badge): routing every classroom event through a third-party HTTPS
-- service added a setup step between a student and their notifications, and was
-- more moving parts than the value justified. See MEMORY D24.
--
-- Safe whether or not 0019 was ever applied.

drop table if exists push_channels;
