# Backend ARCH — Storage Module (WARM)

```slc
@block ARCH storage_module
priority: critical
intent: "Storage buckets, path scheme, signed URLs, and file validation"
scope: file
depends_on: [arch/portals.portals_module, SECURITY.security]

content:
  buckets:
    public_assets: "PUBLIC bucket — portal cover images, resource thumbnails, avatars, published resource downloads that are intentionally public."
    private_files: "PRIVATE bucket — assignment submission files and any private document; no public read."
  path_scheme:
    submissions: "private_files/{portal_id}/{user_id}/submissions/{submission_id}/{generated_key}.{ext}"
    portal_media: "public_assets/{portal_id}/media/{generated_key}.{ext}"
    avatars: "public_assets/avatars/{user_id}/{generated_key}.{ext}"
    rule: "storage keys are server-generated (uuid/random) — never raw client filenames; original_name kept only as a display column."
  signed_urls:
    - "Private files served via short-lived signed URLs minted only after server authorization confirms the caller may access that submission."
    - "Signed URL TTL kept short (minutes); never expose the raw storage path to viewers."
  validation:
    - "Enforce size limits (profile 2MB, resource image 5MB, document 15MB, submission total 25MB)."
    - "Validate extension against portal-allowed list + detected MIME type where possible."
    - "Enforce allowed file count per submission_config."
    - "Reject path traversal + oversized + unsupported MIME."
  storage_policies:
    - "private_files: no anonymous access; RLS/storage policies allow a user to write under their own {portal_id}/{user_id} prefix for portals they belong to; reads brokered by server-signed URLs."
    - "public_assets: public read; writes restricted to portal admin/owner (or self for avatars)."
  boundaries:
    - "The browser never receives the service-role key; signed URLs are minted server-side."
@end
```
