```slc
@block TASK BE-P9-05
priority: medium
intent: "Teach the new layout in place, and prove the redesign works for every role before building on it"
scope: phase-9
depends_on: BE-P9-04

content:
  tours:
    - "src/components/portal/onboarding-tour.tsx: separate student and teacher walkthroughs, anchored on data-tour attributes in the shell (sidebar entries, bell, New menu, countdown, due list)"
    - "Steps whose anchor isn't visible are skipped (sidebar is a sheet on phones; teachers have no progress card)"
    - "Auto-starts once per browser (wp-tour-{role}-v3); a Tour button on the overview replays it; popovers use the app tokens in light and dark"
  qa_method:
    fixtures: "Temporary PRIVATE classroom + two @example.com users created with the service key (same pattern as scripts/e2e-smoke.mjs), removed afterwards and verified gone"
    browser: "Playwright against a production build: visitor, teacher and student; desktop, 390px mobile, dark"
    flows: "Approve with feedback (optimistic in ~65ms, persisted), student sees decision + feedback + XP, notification opens the assignment, suspend asks for confirmation, no console errors"
  bugs_found_by_qa:
    - "Function prop into a client component crashed the overview and classes pages in production"
    - "Review note typed while a previous decision was saving was cleared by that save, so the next decision went out with no note"
    - "Settled due label said 'Was due' for deadlines still ahead"
    - "Approved work still showed a Resubmit form the database would refuse; src/lib/submission-rules.ts now mirrors submit_assignment (tested)"
    - "'(no note)' placeholder shown to students"
  latency_note: "From this dev machine a Supabase round trip is ~290ms; a review decision is ~20 round trips including the revalidated page. Deploy the app in the same region as the Supabase project."
@end
```
