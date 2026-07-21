-- 0016_notification_more.sql — more notification kinds.
--   new_submission     → teachers, when a student submits work to review
--   submission_rejected → the student, when their submission is rejected

alter type notification_type add value if not exists 'new_submission';
alter type notification_type add value if not exists 'submission_rejected';
