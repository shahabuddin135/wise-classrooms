```slc
@block TASK BE-P4-06
priority: critical
intent: "Signed submission file access with authorization"
scope: phase-4
estimate: 30
depends_on: [contract/submissions_api.submissions_api, arch/storage.storage_module, SECURITY.security]

content:
  steps:
    - "Implement SUB-08: verify caller is the owning student or an admin/owner of the portal before minting a signed URL."
    - "Mint short-TTL signed URLs; never return raw storage paths."
acceptance_criteria:
  - "A student cannot fetch another student's submission file (403)."
  - "Viewers cannot access any private submission file."
  - "Signed URL expires within its short TTL."
@end
```
