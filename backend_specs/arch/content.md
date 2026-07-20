# Backend ARCH — Content Module (WARM)

```slc
@block ARCH content_module
priority: high
intent: "Announcements, resources, and media items with publishing + ordering"
scope: file
depends_on: [arch/portals.portals_module, arch/storage.storage_module, SECURITY.security]

content:
  data_model:
    announcements:
      - id: "uuid pk"
      - portal_id: "uuid not null FK portals.id"
      - title: "text not null"
      - body: "text not null  # sanitized restricted markdown"
      - importance: "enum(normal, important, urgent) not null default 'normal'"
      - is_pinned: "bool not null default false"
      - status: "enum(draft, published, archived) not null default 'draft'"
      - publish_at: "timestamptz nullable  # scheduled publish"
      - related_link: "text nullable"
      - attachment_path: "text nullable"
      - created_by: "uuid not null FK profiles.id"
      - updated_by: "uuid nullable FK profiles.id"
      - created_at: "timestamptz not null default now()"
      - updated_at: "timestamptz not null default now()"
      - archived_at: "timestamptz nullable"
    resources:
      - id: "uuid pk"
      - portal_id: "uuid not null FK portals.id"
      - title: "text not null"
      - description: "text nullable"
      - resource_type: "enum(link, document, pdf, presentation, repo, download, tool, website)"
      - url: "text nullable  # for external links"
      - storage_path: "text nullable  # for stored files"
      - thumbnail_path: "text nullable"
      - category: "text nullable"
      - is_featured: "bool not null default false"
      - status: "enum(draft, published, archived) not null default 'draft'"
      - sort_order: "int not null default 0"
      - created_by: "uuid not null FK profiles.id"
      - created_at: "timestamptz not null default now()"
      - updated_at: "timestamptz not null default now()"
    media_items:
      - id: "uuid pk"
      - portal_id: "uuid not null FK portals.id"
      - title: "text not null"
      - caption: "text nullable"
      - media_type: "enum(image, video_file, embed)"
      - source_url: "text nullable  # allowlisted embed url (e.g. youtube)"
      - storage_path: "text nullable  # uploaded image/video"
      - thumbnail_path: "text nullable"
      - category: "text nullable"
      - status: "enum(draft, published, archived) not null default 'draft'"
      - sort_order: "int not null default 0"
      - created_by: "uuid not null FK profiles.id"
      - created_at: "timestamptz not null default now()"
      - updated_at: "timestamptz not null default now()"
  flows:
    publish: "draft → published; published_at effective. Scheduled announcements auto-visible once publish_at passes (query filter, not a cron requirement)."
    pin: "is_pinned true floats an announcement above others (pinned desc, publish_at desc)."
    embed_validation: "media source_url validated against allowlist (e.g. youtube.com/youtu.be) → parse video id; store canonical form only. Reject arbitrary iframe html."
    ordering: "resources/media ordered by sort_order then created_at; admins reorder."
    archive: "archived rows hidden from members/viewers but retained."
  boundaries:
    - "Viewers/students read only status='published' rows (and scheduled visible)."
    - "All text fields sanitized on render; no raw HTML."
  rls:
    - "read: published rows follow portal visibility; drafts/archived readable only by portal admin/owner."
    - "write: insert/update/delete restricted to admin/owner of the portal."
  used_by:
    - "assignments (assignment_attachments reference storage paths + links)."
@end
```
