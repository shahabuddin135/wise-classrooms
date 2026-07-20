# Backend ARCH — Gamification Module (WARM)

```slc
@block ARCH gamification_module
priority: critical
intent: "XP ledger, levels, badges, user badges, leaderboard aggregation"
scope: file
depends_on: [arch/portals.portals_module, arch/assignments.assignments_module, SECURITY.security]

content:
  data_model:
    xp_events:
      - id: "uuid pk"
      - portal_id: "uuid not null FK portals.id"
      - user_id: "uuid not null FK profiles.id"
      - amount: "int not null  # may be negative for reversals/corrections"
      - event_type: "enum(assignment_approved, approved_bonus, badge_reward, owner_correction, xp_reversal) not null"
      - assignment_id: "uuid nullable FK assignments.id"
      - submission_id: "uuid nullable FK submissions.id"
      - badge_id: "uuid nullable FK badges.id"
      - created_by: "uuid not null FK profiles.id"
      - reason: "text nullable  # required for bonus/correction/reversal"
      - idempotency_key: "text not null"
      - created_at: "timestamptz not null default now()"
      - unique: "(portal_id, idempotency_key)"
    badges:
      - id: "uuid pk"
      - portal_id: "uuid nullable  # null = system template; set = portal custom"
      - name: "text not null"
      - description: "text nullable"
      - icon: "text nullable"
      - rule_type: "enum(first_approved, n_approved, resource_assignment, early_bird, perfect_week, xp_milestone, manual)"
      - rule_config: "jsonb  # e.g. {n:3} or {xp:500}"
      - xp_reward: "int not null default 0"
      - is_active: "bool not null default true"
      - created_by: "uuid nullable FK profiles.id"
      - created_at: "timestamptz not null default now()"
      - updated_at: "timestamptz not null default now()"
    user_badges:
      - id: "uuid pk"
      - portal_id: "uuid not null FK portals.id"
      - user_id: "uuid not null FK profiles.id"
      - badge_id: "uuid not null FK badges.id"
      - awarded_by: "uuid nullable FK profiles.id  # null = system"
      - awarded_at: "timestamptz not null default now()"
      - source_reference: "text nullable  # e.g. submission_id"
      - unique: "(portal_id, user_id, badge_id) — prevents duplicate awards"
    leaderboard_totals (server-maintained aggregate, optional):
      - portal_id: "uuid"
      - user_id: "uuid"
      - total_xp: "int"
      - updated_at: "timestamptz"
      - pk: "(portal_id, user_id)"
  logic:
    level_curve: "shared function level_for_xp(xp): default thresholds [0,100,250,450,700,...]; returns {level, xp_into_level, xp_for_next}."
    award_xp: "server fn: insert xp_event with idempotency_key; on conflict do nothing (idempotent); recompute/increment aggregate. Returns applied=true/false."
    evaluate_badges: "server fn run after each approval/xp change: for each active applicable badge, check rule against server data; award via user_badges (unique guard) and, if badge.xp_reward>0, award_xp(event_type=badge_reward, idempotency_key='badge:{badge_id}:{user_id}')."
    default_badges:
      - "First Step — first approved assignment (first_approved)"
      - "On a Roll — three approved assignments (n_approved n=3)"
      - "Resource Explorer — complete a resource-related assignment (resource_assignment)"
      - "Early Bird — approved submission before early_deadline_at (early_bird)"
      - "Perfect Week — all weekly assignments approved (perfect_week)"
      - "Class Champion — reaches portal xp milestone (xp_milestone)"
  leaderboard:
    weekly: "sum xp_events where created_at within current week, grouped by user."
    all_time: "aggregate total_xp per user."
    display: "honor portal leaderboard_visibility + leaderboard_name_mode; never expose email; show top 3 + current user's position + level + badge count."
  boundaries:
    - "All XP/badge writes are server-only; students never insert xp_events or user_badges."
    - "Idempotency keys guarantee no double-award even under retries/races."
  rls:
    - "xp_events: readable aggregate/self per privacy; writes via service/server fn only."
    - "user_badges: readable per leaderboard privacy + self; writes server-only."
    - "badges: templates readable to portal admins; custom badges readable to members; writes admin/owner."
@end
```
