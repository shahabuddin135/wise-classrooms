```slc
@block TASK BE-P1-04
priority: high
intent: "Create profile on first login and expose get/update profile"
scope: phase-1
estimate: 30
depends_on: [contract/auth_api.auth_api, arch/auth.auth_module]

content:
  steps:
    - "Create profiles row on first authenticated request (trigger or server action) with default display_name."
    - "Implement AUTH-09 get current profile and AUTH-10 update (display_name, username, avatar upload to public_assets)."
    - "Enforce username uniqueness (409) and validation (422)."
acceptance_criteria:
  - "Exactly one profile row per user; no duplicates on concurrent first requests."
  - "profiles never stores email; only display fields are publicly readable."
  - "Avatar upload uses a generated key, not the raw filename."
@end
```
