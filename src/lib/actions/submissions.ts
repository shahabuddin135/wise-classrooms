"use server";

import { randomUUID } from "crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, actionGuard, type ActionResult } from "@/lib/errors";
import { portalAction, revalidatePortalById } from "./portal-action";
import { parseInput, uploadTargetSchema, submitSchema, reviewSchema, uuid as uuidSchema } from "@/lib/validation";
import { requireParticipant, requireUser, requireRole } from "@/lib/auth/permissions";
import { rateLimitByUser } from "@/lib/rate-limit";
import { appendAudit } from "@/lib/audit";
import { notify, notifyPortalTeachers } from "@/lib/notify";
import { levelForXp } from "@/lib/levels";
import { isOwnSubmissionPath } from "@/lib/storage-paths";
import { effectiveExts, extOf, formatBytes, kindForExt, safeFileName } from "@/lib/files/kinds";
import { inspectFile } from "@/lib/files/inspect";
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
 * Check every file a student claims before it is recorded (audit fixes S1, P10).
 *
 * The storage key comes back from the browser, so on its own it proves nothing.
 * A file is accepted only if:
 *   * its key is one the server could have minted for THIS student on THIS
 *     assignment (see storage-paths.ts) — not a classmate's, not another portal's;
 *   * the object really exists in storage (the upload finished);
 *   * its REAL size, read from storage, is within the assignment's limit and
 *     its kind's limit — the size the browser declared is ignored;
 *   * its extension (from the server-minted key) is a supported kind the
 *     assignment allows;
 *   * its BYTES pass that kind's inspection (lib/files/inspect.ts): a real PDF
 *     with no scripts, a Word document with no macros, embedded objects or zip
 *     bomb, valid UTF-8 text, a real image.
 * Anything refused is deleted from storage. The recorded size, content type and
 * display name are ours, not the browser's.
 */
async function verifySubmissionFiles(
  admin: Admin,
  files: SubmitFile[],
  ctx: { portalId: string; studentId: string; assignmentId: string; config: SubmissionConfig }
): Promise<SubmitFile[]> {
  if (files.length > ctx.config.max_files) {
    throw new AppError("VALIDATION_ERROR", `You can attach at most ${ctx.config.max_files} file(s).`);
  }
  const allowed = effectiveExts(ctx.config.allowed_ext);
  const seen = new Set<string>();
  const verified: SubmitFile[] = [];
  const bucket = admin.storage.from(PRIVATE_BUCKET);

  for (const f of files) {
    if (seen.has(f.storage_path)) {
      throw new AppError("VALIDATION_ERROR", "The same file is attached twice.");
    }
    seen.add(f.storage_path);

    if (!isOwnSubmissionPath(f.storage_path, ctx.portalId, ctx.studentId, ctx.assignmentId)) {
      throw new AppError("FORBIDDEN", "One of those files can't be attached to this submission.");
    }
    const ext = extOf(f.storage_path);
    const label = `“${safeFileName(f.original_name, ext || "file")}”`;
    // From here on the object is the student's own; refusing it also removes it.
    const refuse = async (message: string): Promise<never> => {
      await bucket.remove([f.storage_path]);
      throw new AppError("VALIDATION_ERROR", message);
    };

    const { data: info, error } = await bucket.info(f.storage_path);
    if (error || !info) {
      throw new AppError("VALIDATION_ERROR", `${label} didn't finish uploading. Remove it and attach it again.`);
    }

    const kind = kindForExt(ext);
    if (!kind || !allowed.includes(ext)) {
      return refuse(`“.${ext || "?"}” files aren't accepted for this assignment.`);
    }

    const realSize = info.size ?? 0;
    if (realSize <= 0) await refuse(`${label} is empty.`);
    const limit = Math.min(ctx.config.max_bytes, kind.maxBytes);
    if (realSize > limit) await refuse(`${label} is larger than the ${formatBytes(limit)} allowed.`);

    // Size is known to be within the kind's cap, so reading it is bounded.
    const { data: blob, error: dlError } = await bucket.download(f.storage_path);
    if (dlError || !blob) throw new AppError("SERVER_ERROR", `Couldn't check ${label}. Try again.`);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (bytes.length !== realSize) await refuse(`${label} changed while it was being checked. Upload it again.`);
    const result = inspectFile(ext, bytes);
    if (!result.ok) await refuse(`${label}: ${result.reason}`);

    // Text and code are stored as the type we verified, not the one the browser
    // sent: a student's .html labelled text/html could render as a web page if
    // its link were ever opened without the download flag.
    const verifiedType = kind.mime(ext);
    if (verifiedType.startsWith("text/") && info.contentType !== verifiedType) {
      const { error: restampError } = await bucket.update(f.storage_path, bytes, { contentType: verifiedType, upsert: true });
      if (restampError) throw new AppError("SERVER_ERROR", `Couldn't store ${label}. Try again.`);
    }

    verified.push({
      storage_path: f.storage_path,
      original_name: safeFileName(f.original_name, ext),
      mime_type: kind.mime(ext),
      size_bytes: realSize,
    });
  }
  return verified;
}

/**
 * Files a student keeps from their latest version when they resubmit, so adding
 * one screenshot doesn't drop the others. Only files of the caller's own current
 * version qualify; each was inspected when it was first submitted, so here we
 * check its key, that the assignment still takes its kind and that it still
 * exists. A refusal never deletes it: the earlier version still points at it.
 */
async function keptSubmissionFiles(
  admin: Admin,
  ids: string[],
  ctx: { portalId: string; studentId: string; assignmentId: string; config: SubmissionConfig }
): Promise<SubmitFile[]> {
  const wanted = Array.from(new Set(ids));
  if (wanted.length === 0) return [];
  if (!ctx.config.types.includes("file")) throw new AppError("VALIDATION_ERROR", "This assignment doesn't take files any more. Remove them and submit again.");
  const gone =() => new AppError("CONFLICT", "Your last version changed. Reload the page and try again.");

  const { data: submission } = await admin
    .from("submissions")
    .select("id, current_version")
    .eq("assignment_id", ctx.assignmentId)
    .eq("student_id", ctx.studentId)
    .maybeSingle<{ id: string; current_version: number }>();
  if (!submission) throw gone();
  const { data: version } = await admin
    .from("submission_versions")
    .select("id")
    .eq("submission_id", submission.id)
    .eq("version_number", submission.current_version)
    .maybeSingle<{ id: string }>();
  if (!version) throw gone();
  const { data: rows } = await admin
    .from("submission_files")
    .select("id, storage_path, original_name, size_bytes")
    .eq("submission_version_id", version.id)
    .in("id", wanted)
    .returns<{ id: string; storage_path: string; original_name: string; size_bytes: number }[]>();
  if ((rows ?? []).length !== wanted.length) throw gone();

  const allowed = effectiveExts(ctx.config.allowed_ext);
  const bucket = admin.storage.from(PRIVATE_BUCKET);
  const kept: SubmitFile[] = [];
  for (const id of wanted) {
    const row = rows!.find((r) => r.id === id)!;
    if (!isOwnSubmissionPath(row.storage_path, ctx.portalId, ctx.studentId, ctx.assignmentId)) {
      throw new AppError("FORBIDDEN", "One of those files can't be attached to this submission.");
    }
    const ext = extOf(row.storage_path);
    const kind = kindForExt(ext);
    if (!kind || !allowed.includes(ext)) {
      throw new AppError("VALIDATION_ERROR", `“${row.original_name}” is a .${ext} file, which this assignment no longer takes. Remove it and submit again.`);
    }
    const { data: info, error } = await bucket.info(row.storage_path);
    if (error || !info) throw new AppError("VALIDATION_ERROR", `“${row.original_name}” is no longer stored. Remove it and attach it again.`);
    kept.push({ storage_path: row.storage_path, original_name: row.original_name, mime_type: kind.mime(ext), size_bytes: row.size_bytes });
  }
  return kept;
}

/** SUB-07 — Validate files against the assignment config + mint signed upload URLs. */
export async function requestUploadTargetsAction(
  input: unknown
): Promise<ActionResult<{ uploads: { storage_path: string; token: string; signed_url: string }[] }>> {
  return actionGuard(async () => {
    const user = await requireParticipant();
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
    if (assignment.status !== "published") throw new AppError("CONFLICT", "This assignment isn't open for submissions.");
    if (!cfg.types.includes("file")) throw new AppError("VALIDATION_ERROR", "This assignment doesn't take files.");
    if (data.files.length > cfg.max_files) {
      throw new AppError("VALIDATION_ERROR", `You can attach at most ${cfg.max_files} file(s).`);
    }
    // Early, friendly refusals. The real checks run on the stored bytes at submit.
    const allowed = effectiveExts(cfg.allowed_ext);
    for (const f of data.files) {
      const ext = extOf(f.name);
      const kind = kindForExt(ext);
      if (!kind || !allowed.includes(ext)) {
        throw new AppError("VALIDATION_ERROR", `“.${ext || "?"}” files aren't accepted for this assignment.`);
      }
      const limit = Math.min(cfg.max_bytes, kind.maxBytes);
      if (f.size_bytes > limit) {
        throw new AppError("VALIDATION_ERROR", `“${safeFileName(f.name, ext)}” is larger than the ${formatBytes(limit)} allowed.`);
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
    const user = await requireParticipant();
    await rateLimitByUser("submit", user.id, 30, 3600);
    const data = parseInput(submitSchema, input);
    const supabase = await createClient();

    let files: SubmitFile[] | null = null;
    if (data.files?.length || data.keep_file_ids?.length) {
      const { data: assignment } = await supabase
        .from("assignments")
        .select("portal_id, submission_config")
        .eq("id", data.assignment_id)
        .maybeSingle<{ portal_id: string; submission_config: SubmissionConfig }>();
      if (!assignment) throw new AppError("NOT_FOUND", "Assignment not found.");
      const fileCtx = {
        portalId: assignment.portal_id,
        studentId: user.id,
        assignmentId: data.assignment_id,
        config: assignment.submission_config,
      };
      const keepCount = new Set(data.keep_file_ids ?? []).size;
      const max = assignment.submission_config.max_files;
      if (keepCount + (data.files?.length ?? 0) > max) {
        throw new AppError("VALIDATION_ERROR", `You can attach at most ${max} file(s).`);
      }
      const admin = createAdminClient();
      const kept = await keptSubmissionFiles(admin, data.keep_file_ids ?? [], fileCtx);
      const fresh = data.files?.length ? await verifySubmissionFiles(admin, data.files, fileCtx) : [];
      files = [...kept, ...fresh];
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

type AuthorizedFile = { storage_path: string; original_name: string; mime_type: string; size_bytes: number };

/**
 * Load a submission file the caller may open: its submitter, or a teacher of its
 * portal. Refuses rows whose key points outside the submitter's own folder.
 */
async function authorizeSubmissionFile(admin: Admin, userId: string, fileId: unknown): Promise<AuthorizedFile> {
  const id = parseInput(uuidSchema, fileId);
  const { data: file } = await admin
    .from("submission_files")
    .select("storage_path, original_name, mime_type, size_bytes, submission_version_id")
    .eq("id", id)
    .maybeSingle<AuthorizedFile & { submission_version_id: string }>();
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

  if (submission.student_id !== userId) {
    // Not the owner — must be an admin/owner of the portal.
    await requireRole(submission.portal_id, ["admin", "owner"]);
  }

  // Audit fix S1: only ever serve a key inside the submitting student's own
  // folder in this portal. The row's key originally came from the browser (and
  // submit_assignment is directly callable), so a forged row could otherwise
  // point at any object in the private bucket. Checked here, at the moment of
  // access, it also covers rows written before the fix.
  if (!isOwnSubmissionPath(file.storage_path, submission.portal_id, submission.student_id, null)) {
    await appendAudit({
      portalId: submission.portal_id,
      actorId: userId,
      action: "security.submission_file_path_rejected",
      entityType: "submission_file",
      entityId: id,
    });
    throw new AppError("NOT_FOUND", "File not found.");
  }
  return file;
}

/**
 * SUB-08 — Mint a short-lived signed URL for a submission file (owner or admin).
 *
 * Only images open in the browser. Everything else is signed as a download
 * (Content-Disposition: attachment), so a PDF or document is never rendered by
 * a browser tab pointed at storage — whatever a byte scan might have missed.
 */
export async function getSubmissionFileUrlAction(
  fileId: string
): Promise<ActionResult<{ url: string; expires_at: string; inline: boolean }>> {
  return actionGuard(async () => {
    const user = await requireUser();
    const admin = createAdminClient();
    const file = await authorizeSubmissionFile(admin, user.id, fileId);

    const ext = extOf(file.storage_path);
    const inline = kindForExt(ext)?.inline ?? false;
    const { data: signed, error } = await admin.storage
      .from(PRIVATE_BUCKET)
      .createSignedUrl(
        file.storage_path,
        SIGNED_URL_TTL,
        inline ? undefined : { download: safeFileName(file.original_name, ext || "bin") }
      );
    if (error || !signed) throw new AppError("SERVER_ERROR", "Could not open the file.");

    return {
      url: signed.signedUrl,
      expires_at: new Date(Date.now() + SIGNED_URL_TTL * 1000).toISOString(),
      inline,
    };
  });
}

/**
 * The text of a Markdown or plain-text submission, for an in-app preview.
 * Re-checked as UTF-8 on every read; the page renders it through a Markdown
 * renderer with raw HTML disabled, never as HTML.
 */
export async function getSubmissionFileTextAction(
  fileId: string
): Promise<ActionResult<{ text: string; format: "markdown" | "text" | "code"; language: string; name: string }>> {
  return actionGuard(async () => {
    const user = await requireUser();
    await rateLimitByUser("file_preview", user.id, 120, 3600);
    const admin = createAdminClient();
    const file = await authorizeSubmissionFile(admin, user.id, fileId);

    const ext = extOf(file.storage_path);
    const kind = kindForExt(ext);
    if (!kind || (kind.id !== "markdown" && kind.id !== "text" && kind.id !== "code")) {
      throw new AppError("VALIDATION_ERROR", "Only text, Markdown and code files can be previewed.");
    }
    const { data: blob, error } = await admin.storage.from(PRIVATE_BUCKET).download(file.storage_path);
    if (error || !blob) throw new AppError("SERVER_ERROR", "Could not open the file.");
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const check = inspectFile(ext, bytes);
    if (!check.ok) throw new AppError("VALIDATION_ERROR", check.reason);

    return {
      text: new TextDecoder("utf-8").decode(bytes).replace(/^\uFEFF/, ""),
      format: kind.id,
      // Code is shown highlighted in the language its extension names; it is
      // only ever displayed, never run.
      language: ext,
      name: safeFileName(file.original_name, ext),
    };
  });
}
