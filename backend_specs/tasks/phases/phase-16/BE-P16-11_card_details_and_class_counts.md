```slc
@block TASK BE-P16-11
priority: high
intent: "The server side of the card gaps, and the attached-work count a teacher's list_classes lacked"
scope: phase-16
depends_on: [BE-P16-05, BE-P16-09]
estimate: 60

content:
  - "Prepared.details?: { label, text }[]: the full new text of each rewritten field (lesson text, practice task, Urdu recap, a summary over 100 characters, a module description, the course introduction)"
  - "details goes on the card only: tools.ts takes it out before newProposal, so the signed token and the model's reply stay the same size; what runs is the signed input the text was copied from"
  - "Outcome failure may carry results: a bulk change where every item failed keeps its rows; /api/assistant/actions returns them with the 422"
  - "list_classes for a teacher: attached = assignments + resources + recordings on each class, from one query per table over the listed ids"

acceptance_criteria:
  - "card-details.test.ts: details reach the card, not the token or the reply"
  - "course.test.ts: lesson, module and introduction rewrites carry their full text; a title-only edit carries none"
  - "tsc, lint and the budget test green"
@end
```
