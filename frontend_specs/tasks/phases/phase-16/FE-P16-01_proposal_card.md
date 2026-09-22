```slc
@block TASK FE-P16-01
priority: high
intent: "The approval card: the teacher reads exactly what will change and approves or cancels it in the chat"
scope: phase-16
depends_on: [contract/agent_tools_api.agent_tools_api]
estimate: 120

content:
  - "src/components/assistant/proposal-card.tsx, rendered for data-proposal parts in agent-chat.tsx"
  - "Header: what it is (Create assignment, Move class...) with the thing's icon, in the brand (per-kind colours superseded by MEMORY D40)"
  - "Summary lines, then warnings in their own block ('Students get an email' is never hidden in small print)"
  - "Bulk proposals: one row per item, old -> new"
  - "Approve (primary) and Cancel; both disabled while one is in flight, so a double click is one request"
  - "States: waiting, working, done (message + links to what changed), failed (the server's message), expired (ask again), cancelled"
  - "Tokens are kept only in the rendered part; not stored in sessionStorage, so a restored chat shows old cards as expired rather than approvable"
  - "Phone: full width, buttons stacked at the bottom, 44px targets; no horizontal scroll for bulk rows"
  - "Tool status labels for every new read and propose_* tool"
  - "Student suggestions updated for the study tools (What should I study next? Why did I miss quiz questions?)"

acceptance_criteria:
  - "keyboard: Tab reaches Approve then Cancel; focus moves to the result line after a decision"
  - "screen reader: result announced through aria-live polite"
  - "a failed approval never shows as done; an expired card cannot be approved"
@end
```
