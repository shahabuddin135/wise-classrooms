```slc
@block TASK BE-P9-03
priority: high
intent: "Make clicks feel instant and stop every mutation paying for a second full-page round trip"
scope: phase-9
depends_on: BE-P9-02

content:
  implemented:
    - "Request-level dedupe: getUser, getPortalBySlug, listMyPortals, getMyProfile, getProgress, class and assignment detail reads are React cache() — one query per request however many components ask"
    - "Mutations revalidate inside the action (src/lib/actions/portal-action.ts portalAction → revalidatePath('/p/{slug}', 'layout')), so the updated page comes back in the SAME response as the action result. Blanket client router.refresh() calls removed from the redesigned screens"
    - "Covered: content, assignments, class content, members, invites, portal settings/presentation/images, badges, XP adjust, review, submit, soft delete/restore; join/redeem/create/purge also revalidate /me; avatar revalidates the root layout"
    - "Client router cache: experimental.staleTimes { dynamic: 30, static: 180 } — moving between sections reuses a page for 30s; a mutation's revalidatePath clears it"
    - "src/hooks/use-optimistic-items.ts: optimistic create/update/delete with per-row pending and rollback; review decisions show immediately and roll back with the note intact"
    - "Presence heartbeat is a route handler, not a server action, so it never queues ahead of a user's click (BE-P8-06)"
  deviation_from_roadmap:
    planned: "Tagged server data cache (portal:{id}, class:{id})"
    chosen: "Path revalidation + client router cache"
    why: >
      Every read runs as the signed-in user through RLS (cookies → Supabase).
      A shared server data cache would either be keyed per user (little gain)
      or serve one user's RLS-filtered rows to another. Next.js also forbids
      cookies() inside unstable_cache. Path revalidation is exact per portal and
      needs no per-user cache keys.
  not_revalidated_on_purpose:
    - "pokeTeacherAction — the board updates its own count; re-rendering the class on every poke is wasted work"
    - "markNotificationsReadAction — the bell clears its badge locally"
@end
```
