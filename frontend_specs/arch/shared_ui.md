# Frontend ARCH — Shared UI Module (WARM)

```slc
@block ARCH shared_ui_module
priority: high
intent: "Reusable components, states, onboarding, and accessibility baseline"
scope: file
depends_on: [CONSTRAINTS.constraints]

content:
  components:
    - "Buttons, cards, dialogs/sheets, forms (RHF + Zod), badges/chips, tabs, toasts, avatars, empty/skeleton primitives."
    - "StatusPill: color + icon + text together (never color alone)."
    - "SafeExternalLink: warns 'leaves the portal'; rel=noopener; blocks open redirects."
    - "SanitizedMarkdown: renders restricted markdown; no raw HTML."
  palette:
    - "Six roles, no other colours (MEMORY D40): brand (where you are, what you can act on), neutral (everything else), success (done, approved, passed, online), warning (needs attention), danger (wrong, late, urgent, live, destructive), gold (XP, badges, top rank)."
    - "Kinds of things are neutral and told apart by icon and label. Panels are plain cards; the sidebar's icons are grey and only the current item wears the brand."
    - "Defined once: globals.css @utility tone-{role}, TONE in src/lib/ui/tones.ts; tones.test.ts fails on any tone class outside the six."
  states:
    - "Loading skeletons per section; empty-state guidance (portal, announcements, assignments, no leaderboard participants)."
    - "Error, not-found, unauthorized, server-error, offline/failed-request recovery with retry."
  onboarding:
    - "First-time owner setup checklist; first-time student welcome guide."
    - "Contextual tooltips (touch + keyboard accessible); field descriptions; 'What is this?' explainers."
    - "Optional guided tour that can be skipped and reopened."
  accessibility:
    - "WCAG 2.2 AA: semantic HTML, keyboard nav, visible focus, labeled controls, accessible dialogs."
    - "Screen-reader announcements for submission + reward events; text alternatives for images; captions/descriptions for media."
    - "Contrast-compliant text with portal accents; reduced-motion support; no color-only status."
  notifications_ui:
    - "In-app notification center (AUDIT-02/03): new assignment, due soon, approved, changes requested, badge unlocked, level gained, invited, role changed."
  boundaries:
    - "Components are presentation-only; authorization decisions come from the server."
@end
```
