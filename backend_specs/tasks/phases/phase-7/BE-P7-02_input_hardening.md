```slc
@block TASK BE-P7-02
priority: high
intent: "Input hardening pass across all mutations"
scope: phase-7
estimate: 60
depends_on: [SECURITY.security, contract/contract_index.contract_index]

content:
  steps:
    - "Audit every mutation for: shared Zod validation, text sanitization, MIME/size/count checks, open-redirect prevention, mass-assignment whitelists, IDOR/BOLA checks."
    - "Confirm no raw HTML rendering; embeds allowlisted; storage keys generated."
acceptance_criteria:
  - "No endpoint accepts unvalidated input or unlisted fields."
  - "Attempted IDOR on cross-portal/other-user resources is denied."
  - "XSS/redirect probe inputs are neutralized."
@end
```
