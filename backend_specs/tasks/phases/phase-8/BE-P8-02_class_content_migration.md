```slc
@block TASK BE-P8-02
priority: critical
intent: "Let content belong to a class, with same-portal integrity enforced by Postgres"
scope: phase-8
depends_on: BE-P8-01

content:
  file: "supabase/migrations/0021_class_content.sql"
  changes:
    - "unique (portal_id, id) on class_sessions so it can be a composite foreign-key target"
    - "nullable class_session_id on assignments, resources, media_items"
    - "FK (portal_id, class_session_id) -> class_sessions (portal_id, id) ON DELETE SET NULL (class_session_id)"
    - "partial indexes on class_session_id where not null"
  invariants:
    - "NULL means portal-wide; existing rows are unchanged"
    - "A class from another portal cannot be referenced — enforced by the FK, not app code"
    - "Deleting a class detaches its content and never nulls portal_id; the column list is required (Postgres 15+)"
    - "RLS unchanged; announcements stay portal-wide"
@end
```
