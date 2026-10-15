```slc
@block TASK BE-P8-04
priority: high
intent: "Prove the migration chain and integrity rules against a real Postgres"
scope: phase-8
depends_on: BE-P8-02, BE-P8-03

content:
  method: "Migrations 0001-0021 applied in order to an in-process Postgres (PGlite) with auth, storage and roles stubbed. No production database was touched."
  verified:
    - "All 21 migrations apply cleanly, in order — also the first real-database check of 0017-0020"
    - "Existing content remains portal-wide"
    - "Same-portal attach succeeds for all three content kinds"
    - "Cross-portal and nonexistent class ids are rejected with 23503"
    - "Deleting a class keeps each row, detaches it, and keeps portal_id"
  unit_tests:
    - "src/lib/data/class-scope.test.ts — the three scope states are never conflated"
    - "src/lib/validation/class-content.test.ts — detach vs omitted, allowed kinds, malformed ids"
@end
```
