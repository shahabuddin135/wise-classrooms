```slc
@block TASK BE-P4-03
priority: critical
intent: "Private upload target with server-side validation"
scope: phase-4
estimate: 45
depends_on: [contract/submissions_api.submissions_api, arch/storage.storage_module, SECURITY.security]

content:
  steps:
    - "Implement SUB-07: validate file size, extension, detected MIME, and count against submission_config."
    - "Generate safe storage keys under private_files/{portal_id}/{user_id}/submissions/{submission_id}/."
    - "Return short-lived signed upload targets + file_refs; never accept client-chosen paths."
acceptance_criteria:
  - "Oversized/disallowed-ext/bad-MIME/too-many files return 422 file_rejected."
  - "Non-members cannot request upload targets (403)."
  - "Storage keys are server-generated, not raw filenames."
@end
```
