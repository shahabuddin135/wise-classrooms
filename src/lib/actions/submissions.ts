"use server";

import { randomUUID } from "crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, actionGuard, type ActionResult } from "@/lib/errors";
import { portalAction, revalidatePortalById } from "./portal-action";
import { parseInput, uploadTargetSchema, submitSchema, reviewSchema } from "@/lib/validation";
import { requireVerified, requireUser, requireRole } from "@/lib/auth/permissions";
import { rateLimitByUser } from "@/lib/rate-limit";
import { appendAudit } from "@/lib/audit";
import { notify, notifyPortalTeachers } from "@/lib/notify";
import { levelForXp } from "@/lib/levels";
import { isOwnSubmissionPath } from "@/lib/storage-paths";
import type { SubmissionConfig, SubmissionStatus } from "@/lib/supabase/database.types";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

type Admin = SupabaseClient<Database>;
async function totalXp(admin: Admin, portalId: string, userId: string): Promise<number> {
  const { data } = await admin
    .from("leaderboard_totals")
    .select("total_xp")
    .eq("portal_id", portalId)
    .eq("user_id", userId)
    .maybeSingle<{ total_xp: number }>();
  return data?.total_xp ?? 0;
}
async function badgeCount(admin: Admin, portalId: string, userId: string): Promise<number> {
  const { count } = await admin
    .from("user_badges")
    .select("id", { count: "exact", head: true })
    .eq("portal_id", portalId)
    .eq("user_id", userId);
  return count ?? 0;
}

const PRIVATE_BUCKET = "private_files";
const SIGNED_URL_TTL = 120; // seconds

type SubmitFile = {
  storage_path: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
};

/**
 * Check every file a student claims before it is recorded (audit fix S1).
 *
 * The storage key comes back from the browser, so on its own it proves nothing.
 * A file is accepted only if:
 *   * its key is one the server could have minted for THIS student on THIS
 *     assignment (see storage-paths.ts) — not a classmate's, not another portal's;
 *   * the object really exists in storage (the upload finished);
 *   * its REAL size, read from storage, is within the assignment's limit — the
 *     size the browser declared at upload time is ignored;
 *   * its extension (taken from the server-minted key, not the display name) is
 *     one the assignment allows.
 * The recorded size is replaced with the real one.
 */
async function verifySubmissionFiles(
  admin: Admin,
  files: SubmitFile[],
  ctx: { portalId: string; studentId: string; assignmentId: string; config: SubmissionConfig }
): Promise<SubmitFile[]> {
  if (files.length > ctx.config.max_files) {
    throw new AppError("VALIDATION_ERROR", `You can attach at most ${ctx.config.max_files} file(s).`);
  }
  const seen = new Set<string>();
  const verified: SubmitFile[] = [];

  for (const f of files) {
    if (seen.has(f.storage_path)) {
      throw new AppError("VALIDATION_ERROR", "The same file is attached twice.");
    }
    seen.add(f.storage_path);

    if (!isOwnSubmissionPath(f.storage_path, ctx.portalId, ctx.studentId, ctx.assignmentId)) {
      throw new AppError("FORBIDDEN", "One of those files can't be attached to this submission.");
    }

    const { data: info, error } = await admin.storage.from(PRIVATE_BUCKET).info(f.storage_path);
    if (error || !info) {
      throw new AppError(
        "VALIDATION_ERROR",
        `“${f.original_name}” didn't finish uploading. Remove it and attach it again.`
      );
    }

    const realSize = info.size ?? 0;
    if (realSize <= 0) {
      throw new AppError("VALIDATION_ERROR", `“${f.original_name}” is empty.`);
    }
    if (realSize > ctx.config.max_bytes) {
      // Don't leave an oversized object sitting in the private bucket.
      await admin.storage.from(PRIVATE_BUCKET).remove([f.storage_path]);
      throw new AppError("VALIDATION_ERROR", `“${f.original_name}” is larger than this assignment allows.`);
    }

    const keyExt = extOf(f.storage_path);
    if (ctx.config.allowed_ext.length && !ctx.config.allowed_ext.includes(keyExt)) {
      throw new AppError("VALIDATION_ERROR", `“.${keyExt || "?"}” files aren't allowed.`);
    }

    verified.push({ ...f, size_bytes: realSize });
  }
  return verified;
}

function extOf(name: string): string {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i + 1).toLowerCase().replace(/[^a-z0-9]/g, "") : "";
}

/** SUB-07 — Validate files against the assignment config + mint signed upload URLs. */
export async function requestUploadTargetsAction(
  input: unknown
): Promise<ActionResult<{ uploads: { storage_path: string; token: string; signed_url: string }[] }>> {
  return actionGuard(async () => {
    const user = await requireVerified();
    await rateLimitByUser("upload", user.id, 40, 3600);
    const data = parseInput(uploadTargetSchema, input);

    const supabase = await createClient();
    const { data: assignment } = await supabase
      .from("assignments")
      .select("portal_id, submission_config, status")
      .eq("id", data.assignment_id)
      .maybeSingle<{ portal_id: string; submission_config: SubmissionConfig; status: string }>();
    if (!assignment) throw new AppError("NOT_FOUND", "Assignment not found.");

    // Must be an active member to upload.
    await requireRole(assignment.portal_id, ["student", "admin", "owner"]);

    const cfg = assignment.submission_config;
    if (data.files.length > cfg.max_files) {
      throw new AppError("VALIDATION_ERROR", `You can attach at most ${cfg.max_files} file(s).`);
    }
    for (const f of data.files) {
      const ext = extOf(f.name);
      if (cfg.allowed_ext.length && !cfg.allowed_ext.includes(ext)) {
        throw new AppError("VALIDATION_ERROR", `“.${ext || "?"}” files aren't allowed.`);
      }
      if (f.size_bytes > cfg.max_bytes) {
        throw new AppError("VALIDATION_ERROR", "That file is too large.");
      }
    }

    const admin = createAdminClient();
    const uploads: { storage_path: string; token: string; signed_url: string }[] = [];
    for (const f of data.files) {
      const ext = extOf(f.name);
      const storagePath = `${assignment.portal_id}/${user.id}/submissions/${data.assignment_id}/${randomUUID()}${ext ? "." + ext : ""}`;
      const { data: signed, error } = await admin.storage
        .from(PRIVATE_BUCKET)
        .createSignedUploadUrl(storagePath);
      if (error || !signed) throw new AppError("SERVER_ERROR", "Could not prepare the upload.");
      uploads.push({ storage_path: storagePath, token: signed.token, signed_url: signed.signedUrl });
    }
    return { uploads };
  });
}

/** SUB-01 / SUB-02 — Submit or resubmit (server timestamp + version history). */
export async function submitAssignmentAction(input: unknown): Promise<ActionResult> {
  return actionGuard(async () => {
    const user = await requireVerified();
    await rateLimitByUser("submit", user.id, 30, 3600);
    const data = parseInput(submitSchema, input);
    const supabase = await createClient();

    let files: SubmitFile[] | null = null;
    if (data.files?.length) {
      const { data: assignment } = await supabase
        .from("assignments")
        .select("portal_id, submission_config")
        .eq("id", data.assignment_id)
        .maybeSingle<{ portal_id: string; submission_config: SubmissionConfig }>();
      if (!assignment) throw new AppError("NOT_FOUND", "Assignment not found.");
      files = await verifySubmissionFiles(createAdminClient(), data.files, {
        portalId: assignment.portal_id,
        studentId: user.id,
        assignmentId: data.assignment_id,
        config: assignment.submission_config,
      });
    }

    const { data: submission, error } = await supabase.rpc("submit_assignment", {
      p_assignment: data.assignment_id,
      p_text: data.text ?? null,
      p_url: data.url ?? null,
      p_files: files,
    });
    if (error) {
      const m = error.message;
      if (/NOT_MEMBER/.test(m)) throw new AppError("FORBIDDEN", "Join the class before submitting.");
      if (/CLOSED/.test(m)) throw new AppError("CONFLICT", "This assignment isn't open for submissions.");
      if (/LATE_BLOCKED/.test(m)) throw new AppError("CONFLICT", "The deadline has passed.");
      if (/RESUBMIT_NOT_ALLOWED/.test(m)) throw new AppError("CONFLICT", "You can't resubmit this assignment.");
      // Raised by the database's own file-key check (migration 0022), which also
      // guards direct calls that never pass through this action.
      if (/INVALID_FILE/.test(m)) throw new AppError("FORBIDDEN", "One of those files can't be attached to this submission.");
      if (/TOO_MANY_FILES/.test(m)) throw new AppError("VALIDATION_ERROR", "Too many files for this assignment.");
      if (/FILE_TYPE_NOT_ALLOWED/.test(m)) throw new AppError("VALIDATION_ERROR", "One of those file types isn't allowed here.");
      if (/NOT_FOUND/.test(m)) throw new AppError("NOT_FOUND", "Assignment not found.");
      throw new AppError("SERVER_ERROR", "Could not submit your work.");
    }

    // Nudge the teachers that there's work to review.
    if (submission) {
      const admin = createAdminClient();
      const { data: assignment } = await admin
        .from("assignments")
        .select("title")
        .eq("id", submission.assignment_id)
        .maybeSingle<{ title: string }>();
      await notifyPortalTeachers(submission.portal_id, user.id, "new_submission", {
        title: assignment?.title ?? "",
        assignment_id: submission.assignment_id,
        submission_id: submission.id,
      });
      await revalidatePortalById(submission.portal_id);
    }
  });
}

/** SUB-05 — Review a submission (admin). XP/badges wired in Phase 5. */
export async function reviewSubmissionAction(
  portalId: string,
  input: unknown
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const reviewer = await requireRole(portalId, ["admin", "owner"]);
    void reviewer;
    const user = await requireUser();
    const data = parseInput(reviewSchema, input);

    const admin = createAdminClient();
    const { data: submission } = await admin
      .from("submissions")
      .select("id, portal_id, status, student_id, assignment_id")
      .eq("id", data.submission_id)
      .eq("portal_id", portalId)
      .maybeSingle<{
        id: string;
        portal_id: string;
        status: SubmissionStatus;
        student_id: string;
        assignment_id: string;
      }>();
    if (!submission) throw new AppError("NOT_FOUND", "Submission not found.");

    const nextStatus: SubmissionStatus =
      data.decision === "approve"
        ? "approved"
        : data.decision === "request_changes"
          ? "needs_changes"
          : data.decision === "reject"
            ? "rejected"
            : "under_review";

    // Independent reads run alongside the feedback insert: each is a network
    // round trip, and doing them one after another made a decision take seconds.
    // The XP/badge baselines are read before anything below can change them.
    const [feedbackRes, preTotal, preBadges, assignmentRes, xpRowsRes] = await Promise.all([
      admin
        .from("submission_feedback")
        .insert({
          submission_id: submission.id,
          author_id: user.id,
          message: data.message,
          decision: data.decision,
        })
        .select("id")
        .single(),
      totalXp(admin, submission.portal_id, submission.student_id),
      badgeCount(admin, submission.portal_id, submission.student_id),
      admin
        .from("assignments")
        .select("xp_reward")
        .eq("id", submission.assignment_id)
        .maybeSingle<{ xp_reward: number }>(),
      admin
        .from("xp_events")
        .select("amount")
        .eq("submission_id", submission.id)
        .in("event_type", ["assignment_approved", "xp_reversal"])
        .returns<{ amount: number }[]>(),
    ]);
    const feedbackRow = feedbackRes.data;
    if (feedbackRes.error || !feedbackRow) throw new AppError("SERVER_ERROR", "Could not save the feedback.");

    // Status only changes once the feedback that explains it is stored.
    const [{ error: upError }] = await Promise.all([
      admin
        .from("submissions")
        .update({
          status: nextStatus,
          reviewed_by: user.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", submission.id),
      appendAudit({
        portalId,
        actorId: user.id,
        action: "assignment.reviewed",
        entityType: "submission",
        entityId: submission.id,
        metadata: { decision: data.decision },
      }),
    ]);
    if (upError) throw new AppError("SERVER_ERROR", "Could not update the submission.");

    // Keep the submission's assignment XP in sync with the decision: award it on
    // approve, reverse it when the decision changes away from approve. This runs
    // for EVERY decision so changing an approval to reject removes the XP.
    const xpReward = assignmentRes.data?.xp_reward ?? 0;

    if (xpReward > 0) {
      // Net of what this submission has already contributed for the assignment
      // reward (approvals minus reversals). The event count seeds a stable
      // idempotency key so double-clicks are no-ops while genuine transitions
      // (approve → reject → approve …) each apply exactly once.
      const rows = xpRowsRes.data ?? [];
      const netAwarded = rows.reduce((sum, r) => sum + r.amount, 0);
      const target = data.decision === "approve" ? xpReward : 0;
      const delta = target - netAwarded;

      if (delta !== 0) {
        await admin.rpc("award_xp", {
          p_portal: submission.portal_id,
          p_user: submission.student_id,
          p_amount: delta,
          p_event_type: delta > 0 ? "assignment_approved" : "xp_reversal",
          p_assignment: submission.assignment_id,
          p_submission: submission.id,
          p_badge: null,
          p_created_by: user.id,
          p_reason: delta < 0 ? "Approval changed" : null,
          p_idempotency_key: `assignment_xp:${submission.id}:${rows.length}`,
        });
      }
    }

    if (data.decision === "approve") {
      if (data.bonus_xp && data.bonus_reason) {
        await admin.rpc("award_xp", {
          p_portal: submission.portal_id,
          p_user: submission.student_id,
          p_amount: data.bonus_xp,
          p_event_type: "approved_bonus",
          p_assignment: submission.assignment_id,
          p_submission: submission.id,
          p_badge: null,
          p_created_by: user.id,
          p_reason: data.bonus_reason,
          p_idempotency_key: `bonus:${feedbackRow.id}`,
        });
      }

      await admin.rpc("evaluate_badges", {
        p_portal: submission.portal_id,
        p_user: submission.student_id,
      });

      const [postTotal, postBadges] = await Promise.all([
        totalXp(admin, submission.portal_id, submission.student_id),
        badgeCount(admin, submission.portal_id, submission.student_id),
      ]);

      await Promise.all([
        notify(submission.portal_id, submission.student_id, "submission_approved", {
          assignment_id: submission.assignment_id,
        }),
        levelForXp(postTotal).level > levelForXp(preTotal).level
          ? notify(submission.portal_id, submission.student_id, "level_gained", {
              level: levelForXp(postTotal).level,
            })
          : null,
        postBadges > preBadges
          ? notify(submission.portal_id, submission.student_id, "badge_unlocked", {
              count: postBadges - preBadges,
            })
          : null,
      ]);
    } else if (data.decision === "request_changes") {
      await notify(submission.portal_id, submission.student_id, "changes_requested", {
        assignment_id: submission.assignment_id,
      });
    } else if (data.decision === "reject") {
      await notify(submission.portal_id, submission.student_id, "submission_rejected", {
        assignment_id: submission.assignment_id,
      });
    } else if (data.decision === "comment") {
      // Feedback without a decision still deserves a nudge — otherwise a
      // student has no way to know a teacher wrote to them.
      await notify(submission.portal_id, submission.student_id, "feedback_received", {
        assignment_id: submission.assignment_id,
      });
    }
  });
}

/** SUB-08 — Mint a short-lived signed URL for a submission file (owner or admin). */
export async function getSubmissionFileUrlAction(
  fileId: string
): Promise<ActionResult<{ url: string; expires_at: string }>> {
  return actionGuard(async () => {
    const user = await requireUser();
    const admin = createAdminClient();

    const { data: file } = await admin
      .from("submission_files")
      .select("storage_path, submission_version_id")
      .eq("id", fileId)
      .maybeSingle<{ storage_path: string; submission_version_id: string }>();
    if (!file) throw new AppError("NOT_FOUND", "File not found.");

    const { data: version } = await admin
      .from("submission_versions")
      .select("submission_id")
      .eq("id", file.submission_version_id)
      .maybeSingle<{ submission_id: string }>();
    const { data: submission } = version
      ? await admin
          .from("submissions")
          .select("student_id, portal_id")
          .eq("id", version.submission_id)
          .maybeSingle<{ student_id: string; portal_id: string }>()
      : { data: null };
    if (!submission) throw new AppError("NOT_FOUND", "File not found.");

    if (submission.student_id !== user.id) {
      // Not the owner — must be an admin/owner of the portal.
      await requireRole(submission.portal_id, ["admin", "owner"]);
    }

    // Audit fix S1: only ever sign a key inside the submitting student's own
    // folder in this portal. The row's key originally came from the browser (and
    // submit_assignment is directly callable), so a forged row could otherwise
    // point at any object in the private bucket and get a working link to it.
    // Checked here, at the moment of signing, it also covers rows written before
    // the fix.
    if (!isOwnSubmissionPath(file.storage_path, submission.portal_id, submission.student_id, null)) {
      await appendAudit({
        portalId: submission.portal_id,
        actorId: user.id,
        action: "security.submission_file_path_rejected",
        entityType: "submission_file",
        entityId: fileId,
      });
      throw new AppError("NOT_FOUND", "File not found.");
    }

    const { data: signed, error } = await admin.storage
      .from(PRIVATE_BUCKET)
      .createSignedUrl(file.storage_path, SIGNED_URL_TTL);
    if (error || !signed) throw new AppError("SERVER_ERROR", "Could not open the file.");

    return {
      url: signed.signedUrl,
      expires_at: new Date(Date.now() + SIGNED_URL_TTL * 1000).toISOString(),
    };
  });
}
