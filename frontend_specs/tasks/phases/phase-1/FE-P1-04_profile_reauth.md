```slc
@block TASK FE-P1-04
priority: medium
intent: "Profile screen and reauthentication dialog"
scope: phase-1
estimate: 30
depends_on: [contract/auth_api.auth_api, arch/auth_ui.auth_ui_module]

content:
  steps:
    - "Build profile view/edit (AUTH-09/10): display_name, username (uniqueness feedback), avatar upload."
    - "Build reusable reauth dialog (AUTH-08) invoked before high-risk owner actions."
acceptance_criteria:
  - "409 username_taken shows inline; avatar uses a generated key."
  - "Reauth dialog gates transfer/purge/account-deletion; on cancel the action aborts."
  - "No password/token persists in client state beyond the dialog."
@end
```
