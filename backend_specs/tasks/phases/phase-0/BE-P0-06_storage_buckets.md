```slc
@block TASK BE-P0-06
priority: critical
intent: "Create storage buckets and storage access policies"
scope: phase-0
estimate: 45
depends_on: [arch/storage.storage_module, SECURITY.security]

content:
  steps:
    - "Create public_assets (public read) and private_files (no anonymous access) buckets."
    - "Define storage policies: users write under their own {portal_id}/{user_id} prefix for portals they belong to; public_assets writes restricted to admin/owner (avatars to self)."
    - "Implement server helper to generate safe storage keys and mint short-lived signed URLs."
acceptance_criteria:
  - "Anonymous read of a private_files object is denied."
  - "Signed URL grants time-limited access and expires."
  - "Storage key generator never uses raw client filenames."
@end
```
