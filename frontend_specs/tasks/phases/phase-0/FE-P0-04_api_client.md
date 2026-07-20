```slc
@block TASK FE-P0-04
priority: critical
intent: "Typed API/server-action client with Zod and contract error mapping"
scope: phase-0
estimate: 45
depends_on: [contract/contract_index.contract_index, arch/shared_ui.shared_ui_module]

content:
  steps:
    - "Create a typed client wrapper for server actions/route handlers using shared Zod schemas."
    - "Map contract error codes to UI: 401→login redirect, 403→not-allowed, 404→not-found, 409→conflict, 422→inline fields, 429→cooldown, 500→error+retry."
    - "Standardize loading (skeleton/disabled+spinner) and safe optimistic-update helper."
acceptance_criteria:
  - "Every contract error code has a defined, tested UI treatment."
  - "Requests validate against the same Zod schema the server uses."
  - "Optimistic updates roll back cleanly on failure."
@end
```
