# Security & privacy UX

When an interface touches authentication, sharing, permissions, destructive
actions, or anyone's personal data, the design has security consequences. This is
about the *UX* of getting those right — the visible surface. It rests on OWASP
principles (least privilege, deny by default, validate every request) and NN/g
guidance on consequential actions.

- [The cardinal rule: never trust the UI](#the-cardinal-rule-never-trust-the-ui)
- [Sharing & audience language](#sharing--audience-language)
- [Authentication & password recovery](#authentication--password-recovery)
- [Destructive & owner-only actions](#destructive--owner-only-actions)
- [Designing for minors & sensitive data](#designing-for-minors--sensitive-data)

---

## The cardinal rule: never trust the UI

Hiding or disabling a button is a UX courtesy, **not** a security control. Every
edit, delete, publish, restore, role change, and privileged action must be
re-checked on the server for every request, under least-privilege and deny-by-
default. In the interface, reflect real permissions honestly:

- Show a **role/state chip** so people know what they can do.
- **Absent or clearly disabled** controls in unauthorized states — don't show a
  live-looking button that will fail.
- **Precise permission messages** when access is denied ("Only the owner can change
  billing"), not a generic "Forbidden."
- Keep **admin/owner controls out of the default end-user view** — surfacing them to
  everyone is both a slop signal and a footgun.

---

## Sharing & audience language

If content can be shared, the audience must be unmistakable *before* the link is
copied. Use plain-English options and say the consequence:

- **Public** — anyone can find and view this
- **Unlisted** — anyone with the exact link can view
- **Private** — only invited people can view

Put a persistent **"Who can see this?"** indicator on anything shareable. If a
share would expose sensitive or personal data (someone's progress, identity,
location, ranking), warn at the moment of sharing, and default the riskier
exposure **off**.

---

## Authentication & password recovery

- **Let people see value before a login wall** where privacy allows — a viewer/
  preview state lowers the cost of the wall and the bounce it causes. Require sign-
  in only when crossing into member-only actions.
- **Minimize friction without weakening security.** Consider passwordless / passkey-
  first options. If you use passwords, don't invent hostile complexity rituals —
  overwrought rules increase lockouts without improving security. Encourage length
  over arbitrary character-class gymnastics.
- **Forgot-password must not reveal whether an account exists.** Return the same
  message either way: *"If an account exists for that email, we've sent
  instructions."* Reset tokens should be random, single-use, time-limited (this is
  a backend requirement, but the copy is a UX one).

---

## Destructive & owner-only actions

Match ceremony to consequence:

- **Reversible, routine** (edit, reorder, archive): autosave + a toast + **Undo**.
  No confirmation dialog — constant prompts get reflexively dismissed.
- **Irreversible / high-stakes** (delete project, transfer ownership, purge data):
  a dedicated confirmation that names the specific consequence, often a
  **type-to-confirm** (retype the item's name), and for the most sensitive,
  **re-authentication**.
- **Separate destructive from benign** visually — different placement, color, and
  spacing so no one deletes when they meant to save.

---

## Designing for minors & sensitive data

If the product may involve children or other sensitive data:

- **Collect the minimum** necessary; don't require profile fields you don't need.
- **Plain-language privacy notices** that a student, parent, or non-expert can
  actually understand.
- **Don't expose identity by default** — real names on public leaderboards,
  locations, and photos should be opt-in and privacy-aware.
- Limit use of the data to the stated purpose; make retention/deletion behavior
  visible in the product rather than buried in a policy. (In the US education
  context, FERPA/COPPA-style expectations apply; adapt to the relevant jurisdiction.)