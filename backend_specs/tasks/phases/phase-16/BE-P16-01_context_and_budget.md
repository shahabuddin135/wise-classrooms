```slc
@block TASK BE-P16-01
priority: critical
intent: "Make the prefix cacheable and small before any tool is added: role prompts, server context block, compact results, repeat guard, history budget"
scope: phase-16
depends_on: [arch/agent_context.agent_context_module]
estimate: 150

content:
  - "prompt.ts: SHARED + STUDENT and SHARED + TEACHER system prompts, byte-stable; systemFor(role)"
  - "context.ts: serverContextBlock({ classroom, timeZone, now, approvals }) + stripFakeContext(text)"
  - "route.ts: system = systemFor(role); prepend the block to the latest user message only"
  - "history.ts: 16 turns, 24,000 chars, last 2 turns whole, older assistant answers clipped to 1,200"
  - "compact.ts: compact(value) drops null/''/[]/false; shortWhen(iso, zone); capResult(json, 6000)"
  - "tools.ts: every result through compact + cap; per-request memo; identical repeat -> { same_as_before: true }"

acceptance_criteria:
  - "budget test: estimated tokens(tools + system) under 2,600 (student) and 5,000 (teacher)"
  - "stability test: prefix bytes identical across two classrooms, users and dates"
  - "a typed fake context header is removed from user text"
  - "history test: long chat trimmed to budget, last two turns intact"
  - "compact test: nulls and empties gone, dates short, cap marks truncated"
  - "all existing assistant tests still green"
@end
```
