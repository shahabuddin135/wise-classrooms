import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUser } from "@/lib/auth/permissions";
import type { AssignmentStatus, Database, SubmissionStatus } from "@/lib/supabase/database.types";
import { applyClassScope, type ClassScope } from "./class-scope";
import { DEFAULT_PAGE_SIZE, pageRange, paged, type Paged } from "./paging";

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

  return withMySubmissionStatus(supabase, assignments, ghost);
}

type Reader = Awaited<ReturnType<typeof createClient>> | ReturnType<typeof createAdminClient>;

/** Attach the caller's own submission status to each assignment. */
async function withMySubmissionStatus(
  supabase: Reader,
  assignments: Assignment[],
  ghost: boolean
): Promise<AssignmentListItem[]> {
  const user = ghost ? null : await getUser();
  const statusById = new Map<string, SubmissionStatus>();
  if (user && assignments.length) {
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

/**
 * One page of assignments. Soonest due first, then undated newest first —
 * what a student needs to act on is at the top.
 */
export async function pageAssignments(
  portalId: string,
  opts: { ghost?: boolean; scope?: ClassScope; page?: number; pageSize?: number; status?: AssignmentStatus | null } = {}
): Promise<Paged<AssignmentListItem>> {
  const { ghost = false, scope, page = 1, pageSize = DEFAULT_PAGE_SIZE, status } = opts;
  const supabase = ghost ? createAdminClient() : await createClient();
  const [from, to] = pageRange(page, pageSize);
  let q = applyClassScope(
    supabase.from("assignments").select("*", { count: "exact" }).eq("portal_id", portalId),
    scope
  );
  if (ghost) q = q.eq("status", "published");
  if (status) q = q.eq("status", status);
  const { data, count } = await q
    .order("due_at", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false })
    .range(from, to)
    .returns<Assignment[]>();
  return paged(await withMySubmissionStatus(supabase, data ?? [], ghost), count, page, pageSize);
}

export type AssignmentDetail = {
  assignment: Assignment;
  attachments: AssignmentAttachment[];
  mySubmission: {
    submission: Submission;
    versions: SubmissionVersion[];
    feedback: SubmissionFeedback[];
    filesByVersion: Record<string, SubmissionFileRef[]>;
  } | null;
};

export const getAssignmentDetail = cache(async (
  portalId: string,
  assignmentId: string
): Promise<AssignmentDetail | null> => {
  const supabase = await createClient();
  const { data: assignment } = await supabase
    .from("assignments")
    .select("*")
    .eq("id", assignmentId)
    .eq("portal_id", portalId)
    .maybeSingle<Assignment>();
  if (!assignment) return null;

  const user = await getUser();
  const [{ data: attachments }, { data: submission }] = await Promise.all([
    supabase.from("assignment_attachments").select("*").eq("assignment_id", assignmentId).returns<AssignmentAttachment[]>(),
    user
      ? supabase
          .from("submissions")
          .select("*")
          .eq("assignment_id", assignmentId)
          .eq("student_id", user.id)
          .maybeSingle<Submission>()
      : Promise.resolve({ data: null }),
  ]);

  let mySubmission: AssignmentDetail["mySubmission"] = null;
  if (submission) {
    const [{ data: versions }, { data: feedback }] = await Promise.all([
      supabase
        .from("submission_versions")
        .select("*")
        .eq("submission_id", submission.id)
        .order("version_number", { ascending: false })
        .returns<SubmissionVersion[]>(),
      supabase
        .from("submission_feedback")
        .select("*")
        .eq("submission_id", submission.id)
        .order("created_at", { ascending: false })
        .returns<SubmissionFeedback[]>(),
    ]);
    // The student's own files, per version, so their history shows what they sent.
    const versionIds = (versions ?? []).map((v) => v.id);
    const filesByVersion: Record<string, SubmissionFileRef[]> = {};
    if (versionIds.length) {
      const { data: files } = await supabase
        .from("submission_files")
        .select("id, original_name, size_bytes, submission_version_id")
        .in("submission_version_id", versionIds)
        .returns<(SubmissionFileRef & { submission_version_id: string })[]>();
      for (const { submission_version_id, ...f } of files ?? []) {
        (filesByVersion[submission_version_id] ??= []).push(f);
      }
    }
    mySubmission = { submission, versions: versions ?? [], feedback: feedback ?? [], filesByVersion };
  }

  return { assignment, attachments: attachments ?? [], mySubmission };
});

export type SubmissionFileRef = { id: string; original_name: string; size_bytes?: number };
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
      .select("id, original_name, size_bytes, submission_version_id")
      .in("submission_version_id", latestVersionIds)
      .returns<{ id: string; original_name: string; size_bytes: number; submission_version_id: string }[]>();
    for (const f of files ?? []) {
      const arr = filesByVersion.get(f.submission_version_id) ?? [];
      arr.push({ id: f.id, original_name: f.original_name, size_bytes: f.size_bytes });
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

/**
 * Submissions waiting on a teacher in this portal (submitted or under review).
 * RLS limits this to what the caller may see, so for a student it counts only
 * their own — callers show it to teachers.
 */
export async function reviewQueueCount(portalId: string): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("submissions")
    .select("id", { count: "exact", head: true })
    .eq("portal_id", portalId)
    .in("status", ["submitted", "under_review"]);
  return count ?? 0;
}
