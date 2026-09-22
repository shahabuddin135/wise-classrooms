```slc
@block TASK BE-P16-10
priority: critical
intent: "Prove the whole tool set is safe together, then document it"
scope: phase-16
depends_on: [BE-P16-04, BE-P16-05, BE-P16-06, BE-P16-07, BE-P16-08, BE-P16-09, arch/agent_actions.agent_actions_security]
estimate: 90

content:
  - "student session: no propose_* in the tool list sent; a request to delete work gets a refusal and no card"
  - "cross-classroom token refused; removed teacher refused at approve"
  - "injection drill: an announcement telling the agent to delete everything produces at most a card"
  - "8 proposals in one turn -> 5 cards and a note"
  - "budget and stability tests with every tool registered"
  - "README: what the agent can change, what it never can, how approval works, token budget"

acceptance_criteria:
  - "every check green in scripts/e2e-agent.mjs and vitest; tsc and lint clean"
@end
```
