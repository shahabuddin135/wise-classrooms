```slc
@block TASK FE-P4-05
priority: critical
intent: "A student can hand in several screenshots, and add one more later without losing the others"
scope: phase-4
depends_on: [FE-P4-02, FE-P4-03, contract/submissions_api.submissions_api]
estimate: 90

content:
  - "Reported: students couldn't submit multiple screenshots. Picking several at once worked; the gaps were around resubmitting"
  - "Cause 1: a resubmission started empty and replaced every file, and the teacher's review shows only the latest version, so a student adding one screenshot hid the earlier ones"
  - "Cause 2: after Submit the form stayed on 'Submitted' until a reload, so there was no way to send another screenshot"
  - "Cause 3: picking more files than the limit was refused as a whole at Submit"
  - "A new version starts from the latest one: its files listed as 'From your last version', each removable; its text and link prefilled"
  - "Counter reads 'N of M files'; the button says 'Attach more files' once something is attached; picking past the limit keeps what fits and names what was left out"
  - "After submitting: 'Change or add files' reopens the form; the button reads 'Submit new version'"
  - "Image kinds are offered by MIME type as well as extension, so a phone opens its photo gallery"
  - "src/app/p/[slug]/a/[assignmentId]/submit-form.tsx; page passes the latest version's files, text and link"

acceptance_criteria:
  - "submit-form.test.tsx: three screenshots in one version; a new version keeps the last one's files and adds to them; a removed kept file is left out; overflow keeps what fits; accept lists image MIME types; submitting again right after works"
  - "browser run against the dev server: v1 two screenshots, v2 all three, v1 still two, the teacher's review lists all three"
@end
```
