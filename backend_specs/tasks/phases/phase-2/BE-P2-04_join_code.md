```slc
@block TASK BE-P2-04
priority: critical
intent: "Join portal (open/code) and regenerate class code"
scope: phase-2
estimate: 45
depends_on: [contract/members_api.members_api, arch/portals.portals_module, SECURITY.security]

content:
  steps:
    - "Implement MEMBER-01 join: open → active immediately; code → compare against join_code_hash."
    - "Require verified email; reject when join_mode='disabled'."
    - "Rate-limit join attempts to prevent code brute force."
    - "Implement MEMBER-02 regenerate code (admin/owner), replacing the hash."
acceptance_criteria:
  - "Wrong code returns 422 and counts toward rate limit."
  - "Already-member returns 409; join disabled returns 403."
  - "Regeneration invalidates the previous code."
@end
```
