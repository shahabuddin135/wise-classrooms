```slc
@block TASK BE-P8-06
priority: high
intent: "Remove the request-level causes of slow pages and delayed clicks found in the audit"
scope: phase-8
depends_on: BE-P8-04

content:
  findings_fixed:
    - id: P1
      issue: "getUser() — a network round-trip to Supabase Auth — was not deduplicated; one portal page called it ~8 times. getPortalBySlug ran twice per portal page and the profile row was queried separately by the header, portal page, /me and settings."
      fix:
        - "getUser and getPortalBySlug wrapped in React cache(): one result per request, fresh per request"
        - "src/lib/data/profile.ts getMyProfile shared by the header and portal page"
      safety: "No auth action reads the user after sign-in/out in the same request, so a cached identity can't go stale mid-request"
    - id: P2
      issue: "The 60s presence heartbeat was a server action; Next.js runs a client's server actions serially, so an in-flight heartbeat delayed the user's next save or submit."
      fix: "POST /api/presence route handler + fetch keepalive; the server action is removed"
  deferred_to_P9: "Per-row pending, optimistic updates and removing blanket router.refresh() — they belong with the redesigned, class-aware UI"
@end
```
