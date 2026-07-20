# Frontend CONTRACT — Index (HOT)

> Mirrors backend_specs/contract/ EXACTLY: same domain names, same file names,
> same endpoint IDs. This file defines how the frontend CONSUMES each endpoint.
> The frontend may not invent endpoints. Any divergence from the backend
> contract is a CONTRACT_MISMATCH and must be flagged, not worked around.

```slc
@block INDEX contract_index
priority: critical
intent: "Frontend consumption router mirroring the backend contract"
scope: file
depends_on: none

read_order:
  - contract/auth_api.auth_api
  - contract/portals_api.portals_api
  - contract/members_api.members_api
  - contract/announcements_api.announcements_api
  - contract/assignments_api.assignments_api
  - contract/submissions_api.submissions_api
  - contract/resources_api.resources_api
  - contract/media_api.media_api
  - contract/gamification_api.gamification_api
  - contract/audit_api.audit_api
failure_if_skipped: false

content:
  mirror_of: "backend_specs/contract/contract_index.contract_index"
  domains:
    - { file: "contract/auth_api.md", prefix: "AUTH", summary: "auth screens consuming AUTH-01..11." }
    - { file: "contract/portals_api.md", prefix: "PORTAL", summary: "create/read/settings/lifecycle consuming PORTAL-01..11." }
    - { file: "contract/members_api.md", prefix: "MEMBER", summary: "join/invite/roles consuming MEMBER-01..09." }
    - { file: "contract/announcements_api.md", prefix: "ANN", summary: "announcement views consuming ANN-01..08." }
    - { file: "contract/assignments_api.md", prefix: "ASGN", summary: "assignment views consuming ASGN-01..10." }
    - { file: "contract/submissions_api.md", prefix: "SUB", summary: "submit/review views consuming SUB-01..08." }
    - { file: "contract/resources_api.md", prefix: "RES", summary: "resource views consuming RES-01..07." }
    - { file: "contract/media_api.md", prefix: "MEDIA", summary: "media views consuming MEDIA-01..06." }
    - { file: "contract/gamification_api.md", prefix: "GAME", summary: "progress/badges/leaderboard consuming GAME-01..07." }
    - { file: "contract/audit_api.md", prefix: "AUDIT", summary: "audit/notifications/account consuming AUDIT-01..04." }
  consumption_conventions:
    requests: "Built with shared Zod schemas (client validation) before calling server actions/route handlers."
    errors: "Map 401→redirect to login; 403→friendly 'not allowed'; 404→not-found; 409→conflict message; 422→inline field errors; 429→'slow down' + retry; 500→error state + retry."
    loading: "Skeletons on read; disabled+spinner on mutate; optimistic only where rollback is safe."
    security: "Never trust or send client role/portal/XP; server re-authorizes. No private data fetched before access is verified."
@end
```
