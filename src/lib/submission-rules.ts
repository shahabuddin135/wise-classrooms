import type { AssignmentStatus, LatePolicy, ResubmissionPolicy, SubmissionStatus } from "@/lib/supabase/database.types";

/**
 * Whether a student can hand in (or hand in again) right now, and if not, why.
 *
 * Mirrors the checks inside the submit_assignment database function, which
 * remains the authority. This copy exists so the page never offers a form the
 * database will refuse — a student shouldn't write an answer only to be told
 * afterwards that resubmitting was never allowed.
 */
export type SubmitGate = { open: true } | { open: false; reason: string };

export function submitGate(
  assignment: {
    status: AssignmentStatus;
    due_at: string | null;
    late_policy: LatePolicy;
    resubmission_policy: ResubmissionPolicy;
  },
  submission: { status: SubmissionStatus } | null,
  now: number
): SubmitGate {
  if (assignment.status === "draft") return { open: false, reason: "This assignment isn't published yet." };
  if (assignment.status !== "published") return { open: false, reason: "This assignment is closed for submissions." };

  const due = assignment.due_at ? Date.parse(assignment.due_at) : null;
  const pastDue = due !== null && now > due;

  if (assignment.late_policy === "block" && pastDue) {
    return { open: false, reason: "The deadline has passed, and this assignment doesn't accept late work." };
  }

  // Any existing row counts, as it does in the database function.
  if (submission) {
    switch (assignment.resubmission_policy) {
      case "disallow":
        return { open: false, reason: "Your work is in. This assignment takes one submission." };
      case "until_due":
        if (pastDue) return { open: false, reason: "Your work is in. Changes were allowed until the deadline." };
        break;
      case "until_approved":
        if (submission.status === "approved") return { open: false, reason: "Approved. Nothing more to hand in." };
        break;
      case "always":
        break;
    }
  }
  return { open: true };
}
