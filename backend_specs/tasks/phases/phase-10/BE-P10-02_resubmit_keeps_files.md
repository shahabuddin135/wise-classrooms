```slc
@block TASK BE-P10-02
priority: critical
intent: "A new version can keep files from the latest one, checked on the server, so adding a screenshot never drops the others"
scope: phase-10
depends_on: [BE-P10-01, contract/submissions_api.submissions_api]
estimate: 60

content:
  - "submitSchema.keep_file_ids?: uuid[] (max 10); a version of only kept files is a valid response"
  - "keptSubmissionFiles (src/lib/actions/submissions.ts): only files of the caller's own current version of this assignment; each key must be the student's own (isOwnSubmissionPath); its kind must still be allowed; the object must still exist"
  - "kept files were inspected when first submitted and are not downloaded again; a refusal never deletes one, because the earlier version still points at it"
  - "kept + new counted together against max_files before anything is checked; submit_assignment (0022) re-checks the count and every key in the database"
  - "no migration: kept rows reuse the storage path, and nothing deletes submission objects"

acceptance_criteria:
  - "browser run: v2 holds the two kept files and the new one; v1 unchanged; the review page lists all three"
  - "a stale keep list answers 'Your last version changed. Reload the page and try again.'"
@end
```
