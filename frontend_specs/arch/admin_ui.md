# Frontend ARCH — Admin UI Module (WARM)

```slc
@block ARCH admin_ui_module
priority: high
intent: "Edit Mode, owner settings, member management, audit view, previews"
scope: file
depends_on: [contract/portals_api.portals_api, contract/members_api.members_api, contract/announcements_api.announcements_api, contract/assignments_api.assignments_api, contract/resources_api.resources_api, contract/media_api.media_api, contract/gamification_api.gamification_api, contract/audit_api.audit_api]

content:
  edit_mode:
    - "Toggle from portal header (admin/owner)."
    - "Slide-over panels + modal forms + inline editing; drag-and-drop ordering with keyboard alternatives (RES-05/MEDIA-05)."
    - "Add/edit/duplicate/publish/unpublish/archive/delete content; every destructive action confirmed with clear consequences."
    - "Autosave drafts where practical; publishing stays intentional."
    - "Show who last edited important content and when."
  owner_settings:
    - "Presentation (PORTAL-05) + owner-only visibility/join/leaderboard (PORTAL-06)."
    - "Class code display/regenerate (MEMBER-02); invitations (MEMBER-03)."
    - "Member management: list/roles/suspend (MEMBER-05/06/07); no emails shown."
    - "Ownership transfer (PORTAL-07) + delete/restore/purge (PORTAL-08/09/10) behind reauth dialog; export (PORTAL-11)."
    - "Custom badges (GAME-05/06); XP adjust/reversal (GAME-07) with required reason."
    - "Audit log viewer (AUDIT-01)."
  previews:
    - "Preview as viewer and preview as student without leaving edit context."
  ux:
    - "Admin panels wider on desktop; full-screen sheets on mobile."
    - "Owner-only controls visibly gated; server still enforces."
  boundaries:
    - "UI gating is cosmetic; all admin/owner actions re-authorized server-side."
@end
```
