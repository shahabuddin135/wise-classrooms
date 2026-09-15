import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUser } from "@/lib/auth/permissions";
import type { Database, SubmissionStatus } from "@/lib/supabase/database.types";
import { applyClassScope, type ClassScope } from "./class-scope";

export type Assignment = Database["public"]["Tables"]["assignments"]["Row"];
export type AssignmentAttachment =
  Database["public"]["Tables"]["assignment_attachments"]["Row"];
export type Submission = Database["public"]["Tables"]["submissions"]["Row"];
export type SubmissionVersion =
  Database["public"]["Tables"]["submission_versions"]["Row"];
export type SubmissionFeedback =
  Database["public"]["Tables"]["submission_feedback"]["Row"];

export type AssignmentListItem = {
  assignment: Assignment;
  mySubmissionStatus: SubmissionStatus | null;
};

/** List assignments (RLS-gated) with the caller's submission status per item.
 *  `ghost` = a developer viewing a class they're not in: read via the admin
 *  client, published only, and skip the (nonexistent) submission lookup.
 *  `scope` narrows to one class or to portal-wide items (see class-scope.ts);
 *  omitted, it returns everything, as it always has. */
export async function listAssignments(
  portalId: string,
  ghost = false,
  scope?: ClassScope
): Promise<AssignmentListItem[]> {
  const supabase = ghost ? createAdminClient() : await createClient();
  let q = applyClassScope(supabase.from("assignments").select("*").eq("portal_id", portalId), scope);
  if (ghost) q = q.eq("status", "published");
  const { data: assignments } = await q
    .order("created_at", { ascending: false })
    .returns<Assignment[]>();
  if (!assignments?.length) return [];

  const user = ghost ? null : await getUser();
  const statusById = new Map<string, SubmissionStatus>();
  if (user) {
    const { data: subs } = await supabase
      .from("submissions")
      .select("assignment_id, status")
      .eq("student_id", user.id)
      .in("assignment_id", assignments.map((a) => a.id))
      .returns<{ assignment_id: string; status: SubmissionStatus }[]>();
    for (const s of subs ?? []) statusById.set(s.assignment_id, s.status);
  }

  return assignments.map((assignment) => ({
    assignment,
    mySubmissionStatus: statusById.get(assignment.id) ?? null,
  }));
}

export type AssignmentDetail = {
  assignment: Assignment;
  attachments: AssignmentAttachment[];
  mySubmission: {
    submission: Submission;
    versions: SubmissionVersion[];
    feedback: SubmissionFeedback[];
  } | null;
};

export async function getAssignmentDetail(
  portalId: string,
  assignmentId: string
): Promise<AssignmentDetail | null> {
  const supabase = await createClient();
  const { data: assignment } = await supabase
    .from("assignments")
    .select("*")
    .eq("id", assignmentId)
    .eq("portal_id", portalId)
    .maybeSingle<Assignment>();
  if (!assignment) return null;

  const { data: attachments } = await supabase
    .from("assignment_attachments")
    .select("*")
    .eq("assignment_id", assignmentId)
    .returns<AssignmentAttachment[]>();

  let mySubmission: AssignmentDetail["mySubmission"] = null;
  const user = await getUser();
  if (user) {
    const { data: submission } = await supabase
      .from("submissions")
      .select("*")
      .eq("assignment_id", assignmentId)
      .eq("student_id", user.id)
      .maybeSingle<Submission>();
    if (submission) {
      const { data: versions } = await supabase
        .from("submission_versions")
        .select("*")
        .eq("submission_id", submission.id)
        .order("version_number", { ascending: false })
        .returns<SubmissionVersion[]>();
      const { data: feedback } = await supabase
        .from("submission_feedback")
        .select("*")
        .eq("submission_id", submission.id)
        .order("created_at", { ascending: false })
        .returns<SubmissionFeedback[]>();
      mySubmission = {
        submission,
        versions: versions ?? [],
        feedback: feedback ?? [],
      };
    }
  }

  return { assignment, attachments: attachments ?? [], mySubmission };
}

export type SubmissionFileRef = { id: string; original_name: string };
export type ReviewItem = {
  submission: Submission;
  studentName: string;
  latestVersion: SubmissionVersion | null;
  files: SubmissionFileRef[];
  feedback: SubmissionFeedback[];
};

/** SUB-04 — submissions for an assignment, for admin review. RLS admits admins. */
export async function getSubmissionsForReview(
  portalId: string,
  assignmentId: string
): Promise<ReviewItem[]> {
  const supabase = await createClient();
  const { data: subs } = await supabase
    .from("submissions")
    .select("*")
    .eq("portal_id", portalId)
    .eq("assignment_id", assignmentId)
    .order("submitted_at", { ascending: true })
    .returns<Submission[]>();
  if (!subs?.length) return [];

  const subIds = subs.map((s) => s.id);
  const [{ data: profiles }, { data: versions }, { data: feedback }] = await Promise.all([
    supabase.from("profiles").select("id, display_name").in("id", subs.map((s) => s.student_id))
      .returns<{ id: string; display_name: string }[]>(),
    supabase.from("submission_versions").select("*").in("submission_id", subIds)
      .order("version_number", { ascending: false }).returns<SubmissionVersion[]>(),
    supabase.from("submission_feedback").select("*").in("submission_id", subIds)
      .order("created_at", { ascending: false }).returns<SubmissionFeedback[]>(),
  ]);

  const nameById = new Map((profiles ?? []).map((p) => [p.id, p.display_name]));
  const latestBySub = new Map<string, SubmissionVersion>();
  for (const v of versions ?? []) if (!latestBySub.has(v.submission_id)) latestBySub.set(v.submission_id, v);
  const fbBySub = new Map<string, SubmissionFeedback[]>();
  for (const f of feedback ?? []) {
    const arr = fbBySub.get(f.submission_id) ?? [];
    arr.push(f);
    fbBySub.set(f.submission_id, arr);
  }

  // Files for the latest version of each submission.
  const latestVersionIds = [...latestBySub.values()].map((v) => v.id);
  const filesByVersion = new Map<string, SubmissionFileRef[]>();
  if (latestVersionIds.length) {
    const { data: files } = await supabase
      .from("submission_files")
      .select("id, original_name, submission_version_id")
      .in("submission_version_id", latestVersionIds)
      .returns<{ id: string; original_name: string; submission_version_id: string }[]>();
    for (const f of files ?? []) {
      const arr = filesByVersion.get(f.submission_version_id) ?? [];
      arr.push({ id: f.id, original_name: f.original_name });
      filesByVersion.set(f.submission_version_id, arr);
    }
  }

  return subs.map((submission) => {
    const latest = latestBySub.get(submission.id) ?? null;
    return {
      submission,
      studentName: nameById.get(submission.student_id) ?? "Student",
      latestVersion: latest,
      files: latest ? (filesByVersion.get(latest.id) ?? []) : [],
      feedback: fbBySub.get(submission.id) ?? [],
    };
  });
}
