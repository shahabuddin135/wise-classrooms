# Backend ARCH — Agent actions (WARM)

> How the course agent proposes classroom changes and how an approved proposal
> becomes a real one. Read with `contract/agent_tools_api.md` and
> `arch/agent_context.md` (what the model is sent, and the token budget).

```
 browser (agent page)             POST /api/assistant                     model
 ─────────────────────            ────────────────────────                ─────
 question ──────────────────────► history -> text only
                                  role -> tool set + system prompt ─────► step 1..5 (tools)
                                  server context block (last message)       │
                                        ◄──────────── read_* / list_* ─────┤  RLS, as the asker
                                        ◄──────────── propose_* ───────────┘  teachers only
                                  prepare(): parse, load, guard, preview
                                  sign(payload) ─► data-proposal part
 card: summary + warnings ◄───────┘               { proposal_id, summary } ─► step 6 (no tools): answer
   │ Approve
   ▼
 POST /api/assistant/actions ──► verify HMAC, expiry, user, portal
                                 consume id (single use, fail closed)
                                 requireRole admin/owner
                                 execute() -> existing server action ─► RLS, audit, notify, revalidate
                                 audit agent.<tool>
 card: done + link ◄─────────────┘
```

```slc
@block ARCH agent_actions_module
priority: critical
intent: "Propose -> sign -> approve -> execute through the existing actions; the model never holds write access"
scope: phase-16
depends_on: [SECURITY.security, MEMORY.memory, arch/assignments.assignments_module, arch/content.content_module, arch/audit.audit_module]

content:
  principle: "The model describes a change. The server validates, previews and signs it. Only the teacher's click executes it, as the teacher, through the same server action the UI uses."

  flow:
    - step: 1
      who: "model"
      does: "calls a propose_* tool with plain inputs (ids from earlier reads, dates as date + time in the classroom's zone)"
    - step: 2
      who: "server, inside the tool"
      does: "parse with the tool schema -> resolve and load the target rows through RLS -> apply the action's own guards early (reason present, not submitted-to, same classroom) -> build the preview -> sign"
      on_refusal: "return { refused: true, why, suggestion } to the model; no card"
    - step: 3
      who: "route"
      does: "stream a data-proposal part to the browser (summary, warnings, token); return { proposal_id, summary } to the model, never the token"
    - step: 4
      who: "teacher"
      does: "Approve or Cancel on the card"
    - step: 5
      who: "POST /api/assistant/actions"
      does: "verify signature + expiry + same user + same portal -> consume the id (single use) -> requireRole admin/owner -> dispatch to the executor -> the executor calls the existing server action -> audit agent.<tool> -> return the outcome"
    - step: 6
      who: "next assistant turn"
      does: "the route reads this user's recent agent.* audit rows and tells the model what was approved and what happened; the browser's say-so is never used"

  data_model:
    proposal_payload:
      v: "int, format version (1)"
      id: "string, uuid v4, the single-use id"
      portal_id: "uuid"
      user_id: "uuid, the teacher who asked"
      tool: "string, one of the registry keys"
      input: "json, already parsed and normalised; dates are UTC ISO computed server-side"
      summary: "string[], the lines the teacher reads; generated server-side"
      warnings: "string[], e.g. 'Students get an email', 'Leaves its weekly series'"
      notifies: "none | in_app | in_app_and_email"
      targets: "{ kind, id, title }[], what will change, for the card and the audit row"
      issued_at: "timestamp"
      expires_at: "timestamp, issued_at + 15 min"
    token: "base64url(json(payload)) + '.' + base64url(HMAC-SHA256(key, first part))"
    key: "AGENT_ACTIONS_SECRET, or HKDF-SHA256(Supabase secret key, info 'wise-portals/agent-actions/v1'). Server-only; never sent anywhere."
    single_use: "check_rate_limit('agent-action:' || id, 1, 86400) through the admin client. Atomic upsert, so two concurrent clicks cannot both pass. FAIL CLOSED: any error refuses, unlike the general limiter which fails open."
    trail: "audit_logs action 'agent.<tool>' with { proposal_id, outcome, targets } after every approve, cancel or failure"

  executor_registry:
    shape: "tool -> { schema, prepare(ctx, input) -> Preview | Refusal, execute(portalId, input) -> ActionResult }"
    rule: "execute() only calls exported server actions from src/lib/actions. It never writes to a table itself."
    revalidation: "inherited: every action already revalidates the classroom's pages"

  exposure:
    students: "No propose_* tool exists in a student's tool set. The definitions are never sent to the model for them."
    teachers: "owner and admin get the read tools plus every propose_* tool"
    re_check: "the role is checked again at approval (the teacher may have been removed since), and again inside the action"

  limits:
    proposals_per_turn: 5
    items_per_bulk_proposal: 20
    proposal_lifetime_minutes: 15
    approvals: "30 per 10 minutes per user"
    steps: "MAX_STEPS 6, last step tool-free (existing)"

  dates:
    input: "{ date: 'YYYY-MM-DD', time: 'HH:MM' } in the classroom's zone; converted with zonedTimeToUtc"
    why: "the model never writes a UTC timestamp or an offset, which is where date hallucinations live"
    preview: "formatInZone + zone label, so the teacher reads the time the students will see"
    past: "a date in the past is a warning on the card, not a silent write"

  defaults:
    assignments_announcements_resources: "draft unless the teacher asks to publish"
    classes: "publish is required input; the card says whether students are told"

  history: "unchanged: the browser's history reaches the model as text only. Proposals, tokens and outcomes are never read back from it."
@end
```

```slc
@block LINK agent_actions_security
priority: critical
intent: "Why the approval path is safe"
scope: phase-16
depends_on: none

from: arch/agent_actions.agent_actions_module
to: SECURITY.security
relation: implements

content:
  - "Forgery: the payload is HMAC-signed with a server-only key; an edited field breaks the signature"
  - "Replay: single-use id consumed atomically, fail closed; the window outlives the 15-minute expiry"
  - "Confused deputy: user_id and portal_id in the payload must equal the session user and the request's portal"
  - "Privilege: role re-checked at approval and inside every action; students have no write tools to call"
  - "Prompt injection: text in course content can at worst produce a card; nothing runs without the teacher"
  - "Destruction: an assignment with submissions cannot be deleted from the agent (the FK cascades would remove student work); it offers archive"
@end
```
