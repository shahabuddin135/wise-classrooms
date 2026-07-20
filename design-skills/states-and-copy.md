# States & copy

Real usage is mostly *not* the full, happy screen. A design that only handles the
populated success case will feel broken the first time a list is empty, a network
drops, or an upload fails. Designing states is where good UX is won or lost.

- [Design every state](#design-every-state)
- [Empty states](#empty-states)
- [Error states](#error-states)
- [Success & status feedback](#success--status-feedback)
- [Inline validation](#inline-validation)
- [Microcopy do / don't](#microcopy-do--dont)

---

## Design every state

For any surface that loads or accepts input, decide what each of these looks like
*before* you consider it done:

| State     | When it shows                        | What it needs                          |
|-----------|--------------------------------------|----------------------------------------|
| Loading   | Data in flight                       | Skeleton or spinner + what's loading   |
| Empty      | No data yet                          | What this is, why it's empty, next step|
| Partial    | Some data, some missing/failed       | Show what you have; flag what failed   |
| Populated  | The happy path                       | The real design                        |
| Success    | An action completed                  | Confirmation + next expected state     |
| Warning    | Risky but allowed                    | What's risky, how to proceed safely    |
| Error      | An action failed                     | What failed, why, how to fix           |
| Offline    | No connection                        | Status + what still works / retry      |
| Locked     | No permission / gated                | Why it's locked, how to get access     |
| Expired    | Session/link/deadline passed         | What expired, what to do now           |

A blank panel is not neutral — it's confusing. Every state is an opportunity to
tell people where they are.

---

## Empty states

An empty state is a teaching moment, not dead space. Use this formula:

```
[what this section is]
[why it's empty right now]
[the next action, if there is one]
```

Good:
- "No orders yet. When customers check out, their orders appear here."
- "No assignments are due right now. Check back later or open Resources."
- "You haven't connected a data source. Connect one to see your dashboard."

Give the empty state a real next action (a button/link) when one exists — it
doubles as onboarding.

---

## Error states

Errors must be **specific, in text, inline, and recoverable.** WCAG requires the
error be conveyed in text (not color/icon alone). Baymard's form research is clear
that vague errors strand people while specific, adaptive ones speed recovery.

Formula:

```
[what failed]
[why, if known]
[how to fix it]
```

Good:
- "Your file is too large. The maximum size is 20 MB."
- "That doesn't look like a full link. Paste one that starts with http:// or https://."
- "Payment didn't go through — your card was declined. Try another card."
- "Upload failed because the connection dropped. Try again."

Bad (diagnose nothing, offer nothing):
- "Something went wrong."
- "Invalid input."
- "Error 400."

Name the problem, avoid blame, give a path forward. Put the message *at* the field
or action that failed, not only in a banner at the top.

---

## Success & status feedback

Keep people informed of system status — it's the most-cited usability heuristic
for a reason. Prefer lightweight, non-blocking confirmation:

```
[what completed]
[the next expected state]
```

- "Saved" / "Published" / "Link copied" / "Upload complete" / "2 reviews pending."
- Use toasts + optimistic UI + **Undo** for routine, reversible actions instead of
  a confirmation dialog on every save. Confirmations you trigger constantly get
  ignored — reserve them for consequential, irreversible actions.

---

## Inline validation

- **Validate at the right moment.** Don't fire an error while someone is still
  typing a field for the first time; validate on blur or submit, then switch to
  live feedback once they're correcting. Premature red is irritating and erodes
  trust.
- **Confirm success too** where it reassures (e.g. a green check on a valid,
  available username).
- **Never rely on placeholder text as the label** — it vanishes on focus, fails
  accessibility, and leaves people guessing what a half-filled field was for. Use a
  persistent visible label; placeholders are for examples only.
- Keep required-field marking and formatting hints visible up front, not revealed
  only after a failed submit.

---

## Microcopy do / don't

Write the words people actually use. NN/g's "match between the system and the real
world" heuristic: speak the user's language, not internal jargon.

**Do** — plain, human, verb-led:
- Submit assignment · Open resource · Needs changes · You earned 40 XP ·
  Waiting for review · Link copied · Upload complete

**Don't** — jargon, brand-flavored, or blaming:
- Initiate deliverable · Access artifact · Pending moderation · Achievement
  unlocked due to productivity · Portal interaction failed

Buttons say what they do ("Delete project," not "OK"). Confirmation dialogs name
the specific consequence ("Delete 3 files? This can't be undone."), never a bare
"Are you sure?".