-- 0021_class_content.sql — classes become containers for their content (BE-P8-02).
--
-- Until now every assignment, resource and media item hung directly off the
-- portal, so a whole term's work landed in one undifferentiated feed that
-- students navigated by eye and scroll. This lets each piece optionally belong
-- to a class (a row in class_sessions), which the class pages, calendar, search
-- index and course assistant in later phases all build on.
--
-- Rules this migration encodes in the database rather than in app code:
--
--   * NULLABLE. class_session_id IS NULL means "portal-wide". Every existing row
--     stays exactly where it is — nothing is reassigned, hidden or reordered.
--
--   * SAME PORTAL BY CONSTRUCTION. The foreign key is composite on
--     (portal_id, class_session_id), so a row can only point at a class inside
--     its own portal. A class id taken from another portal fails the FK. That
--     is the hard rule "content from one portal can never be reached through
--     another portal's IDs" enforced by Postgres, not by a check a future code
--     path could forget.
--
--   * DELETING A CLASS NEVER DELETES WORK. ON DELETE SET NULL (class_session_id)
--     returns its content to portal-wide. The column list (Postgres 15+) is
--     essential: a bare SET NULL on a composite key would also null portal_id,
--     which is NOT NULL, and the delete would fail instead.
--
--   * RLS IS UNCHANGED. Visibility is still decided by portal_id and the
--     existing policies; the FK guarantees the class sits in that same portal,
--     so no policy needs to know about classes.
--
-- Announcements deliberately stay portal-wide: they address the whole class.

-- Child rows reference (portal_id, id), so that pair must be unique. id alone is
-- already the primary key, so this adds no new restriction — it only makes the
-- pair addressable by a foreign key.
alter table class_sessions
  add constraint class_sessions_portal_id_id_key unique (portal_id, id);

-- ---------------------------------------------------------------------------
-- assignments
-- ---------------------------------------------------------------------------
alter table assignments add column class_session_id uuid;

alter table assignments
  add constraint assignments_class_session_fk
  foreign key (portal_id, class_session_id)
  references class_sessions (portal_id, id)
  on delete set null (class_session_id);

create index assignments_class_session_idx
  on assignments (class_session_id)
  where class_session_id is not null;

-- ---------------------------------------------------------------------------
-- resources
-- ---------------------------------------------------------------------------
alter table resources add column class_session_id uuid;

alter table resources
  add constraint resources_class_session_fk
  foreign key (portal_id, class_session_id)
  references class_sessions (portal_id, id)
  on delete set null (class_session_id);

create index resources_class_session_idx
  on resources (class_session_id)
  where class_session_id is not null;

-- ---------------------------------------------------------------------------
-- media_items
-- ---------------------------------------------------------------------------
alter table media_items add column class_session_id uuid;

alter table media_items
  add constraint media_items_class_session_fk
  foreign key (portal_id, class_session_id)
  references class_sessions (portal_id, id)
  on delete set null (class_session_id);

create index media_items_class_session_idx
  on media_items (class_session_id)
  where class_session_id is not null;
