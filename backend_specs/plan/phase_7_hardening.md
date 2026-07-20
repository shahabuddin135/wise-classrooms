# Backend PLAN — Phase 7: Hardening, Seed, Tests, Docs (WARM)

```slc
@block PLAN phase_7
priority: high
intent: "Rate limiting, security review, seed data, tests, delivery docs"
scope: phase
depends_on: [plan/phase_5_gamification.phase_5, plan/phase_6_admin_audit.phase_6, SECURITY.security]

content:
  goal: "The backend is safe to deploy: rate-limited, tested, seeded, and documented."
  milestones:
    - "M7.1 rate limiting on auth, join, invite-accept, submit, upload, abusive reads — task BE-P7-01"
    - "M7.2 input hardening pass: sanitization, MIME/size/count, open-redirect, mass-assignment guards — task BE-P7-02"
    - "M7.3 RLS + authorization test suite (tenant isolation, visibility, submission/file authz, ownership) — task BE-P7-03"
    - "M7.4 gamification test suite (duplicate XP, duplicate badge, leaderboard calc) — task BE-P7-04"
    - "M7.5 seed script: 'AI Summer Camp — Batch 4' demo portal (3 announcements, 4 assignments, 6 resources, 4 media, 8+ students, XP, badges, leaderboard) — task BE-P7-05"
    - "M7.6 README + Supabase setup + migrations + seed + deploy + roles/RLS + private file docs — task BE-P7-06"
    - "M7.7 E2E backend path: create→publish→join→submit→request changes→resubmit→approve→XP once→badge→leaderboard — task BE-P7-07"
  exit_criteria:
    - "Definition of Done (requirement §24) satisfied for backend."
    - "No core workflow mocked; docs reproduce the environment."
    - "Demo seed contains no insecure credentials in production."
@end
```
