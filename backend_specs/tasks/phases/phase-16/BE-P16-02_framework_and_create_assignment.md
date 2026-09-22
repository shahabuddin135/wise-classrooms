```slc
@block TASK BE-P16-02
priority: critical
intent: "Signed single-use proposals, the approval route and card, the live harness, and propose_assignment op create working end to end"
scope: phase-16
depends_on: [BE-P16-01, arch/agent_actions.agent_actions_module, contract/agent_tools_api.agent_tools_api, contract/agent_tools_work.agent_tools_work]
estimate: 300

content:
  - "proposals.ts: payload, sign/verify (HMAC-SHA256; AGENT_ACTIONS_SECRET or HKDF of the Supabase secret), expiry, consume (check_rate_limit, fail closed)"
  - "agent-actions/registry.ts: tool -> { schema, prepare, execute }; execute calls src/lib/actions/* only"
  - "agent-actions/assignments.ts: op create (zone dates, class check, student count, email flag, past warning)"
  - "tools.ts: teacher-only propose_* registration; 5 proposals per turn"
  - "route.ts: data-proposal part to the browser; model gets { proposed, proposal_id, summary }"
  - "app/api/assistant/actions/route.ts: approve/cancel (AGT-00); audit agent.<tool>; approvals feed the next context block"
  - "prompt: teacher part says nothing has happened until approval"
  - "FE-P16-01 card"
  - "scripts/e2e-agent.mjs: throwaway teacher + classroom, sign in, drive both routes on the dev server, verify with the admin client, clean up"

acceptance_criteria:
  unit:
    - "sign/verify round trip; any changed byte fails; expired, wrong user, wrong portal fail"
    - "consume twice fails; limiter error fails (closed)"
    - "student tool set has no propose_*; teacher set has propose_assignment"
    - "op create: zone date -> exact UTC; past warns; publish -> notifies; foreign class refused"
  live:
    - "teacher asks for a draft -> one card with the right title and due time"
    - "approve -> draft row, created_by = teacher, audit row"
    - "approve again 409; edited token 400; cancel then approve 409"
    - "throwaway users and classroom removed"
@end
```
