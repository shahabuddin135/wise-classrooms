```slc
@block TASK BE-P8-03
priority: high
intent: "Read and assign content by class through the existing query paths"
scope: phase-8
depends_on: BE-P8-02

content:
  files:
    - "src/lib/data/class-scope.ts — ClassScope: undefined = everything (default, back-compatible), null = portal-wide only, id = one class"
    - "listAssignments / listResources / listMedia take an optional scope; no existing caller changes"
    - "src/lib/data/schedule.ts getClassWithContent — returns null if the class is not in this portal"
    - "src/lib/actions/class-content.ts setContentClassAction — admin/owner only; FK 23503 -> VALIDATION_ERROR; zero rows updated -> NOT_FOUND; audited"
    - "src/lib/validation/class-content.ts — class_session_id is nullable, never optional, because null means detach"
  contract_note: "P9 class pages must use these reads and this action rather than adding new endpoints"
@end
```
