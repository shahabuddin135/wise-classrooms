```slc
@block TASK BE-P7-07
priority: high
intent: "End-to-end backend happy-path test"
scope: phase-7
estimate: 90
depends_on: [contract/contract_index.contract_index, arch/arch_index.arch_index]

content:
  steps:
    - "Automate the full path: owner creates portal → publishes assignment → student joins via class code → submits → admin requests changes → student resubmits → admin approves → XP awarded once → badge unlocks → leaderboard updates → viewer opens public portal but cannot submit."
acceptance_criteria:
  - "The entire sequence passes without manual steps."
  - "XP is awarded exactly once; a badge unlocks; leaderboard reflects the change."
  - "Viewer is blocked from submitting and from private content."
@end
```
