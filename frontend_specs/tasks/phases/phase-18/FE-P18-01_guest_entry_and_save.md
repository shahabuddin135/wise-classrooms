```slc
@block TASK FE-P18-01
priority: critical
intent: "In without an email, and never surprised by what being a guest means"
scope: phase-18
depends_on: [BE-P18-02]
estimate: 180

content:
  - "/start: 'What should we call you?' plus 'I teach' / 'I'm a student', one button; explains in one line that guest work is kept on this device until saved"
  - "Login and sign-up pages: 'Try it as a guest' under the form, carrying next"
  - "Join page and invite page: a guest path (name only) beside sign in, so a student from a WhatsApp link is in the class in one step"
  - "Top bar: a 'Guest: save account' pill that opens Settings, Account; the account menu shows 'Guest account' instead of an empty email and warns before signing out"
  - "Settings, Account: for a guest, 'Save your account' (email, then the confirmation link, then a password); password and delete rows hidden until saved"
  - "Agent page for a guest: why it is unavailable and a button to save"
  - "Members list: a small 'Guest' tag beside guest names, so a teacher knows whose work could disappear (the register can take it later; it reads the same flag)"

acceptance_criteria:
  - "guest-start.test.tsx: the name is required, the intent picks the destination, a server refusal is shown"
  - "save-account.test.tsx: email step, sent state, conflict message"
  - "Sign-out for a guest asks first"
@end
```
