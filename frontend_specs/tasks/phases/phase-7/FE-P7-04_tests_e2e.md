```slc
@block TASK FE-P7-04
priority: high
intent: "Component + accessibility tests and E2E viewer/student flow"
scope: phase-7
estimate: 90
depends_on: [contract/contract_index.contract_index, arch/arch_index.arch_index]

content:
  steps:
    - "Add component tests for StatusPill, SafeExternalLink, SanitizedMarkdown, submission form, and state components."
    - "Add a11y tests for core flows (keyboard, focus, live regions)."
    - "Add E2E: viewer opens shared public portal but cannot submit; student signs up, joins, submits, sees status + XP after approval."
acceptance_criteria:
  - "SanitizedMarkdown test proves raw HTML is neutralized."
  - "E2E confirms viewer cannot submit and student can."
  - "Reward/level events are announced to assistive tech in tests."
@end
```
