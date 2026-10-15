"use server";

import { randomUUID } from "crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, type ActionResult, type ErrorCode } from "@/lib/errors";
import { portalAction } from "./portal-action";
import {
  parseInput,
  uuid,
  feePlanSchema,
  studentFeeSchema,
  feePeriodSchema,
  recordPaymentSchema,
  claimPaymentSchema,
  decidePaymentSchema,
  dueStatusSchema,
  voidPaymentSchema,
  feeProofTargetSchema,
} from "@/lib/validation";
import { requireParticipant, requireRole, requireSavedAccount, requireUser } from "@/lib/auth/permissions";
import { rateLimitByUser } from "@/lib/rate-limit";
import { appendAudit } from "@/lib/audit";
import { notify, notifyPortalTeachers } from "@/lib/notify";
import { feeProofFolder, isOwnFeeProofPath } from "@/lib/storage-paths";
import { extOf, formatBytes } from "@/lib/files/kinds";
import { inspectFile } from "@/lib/files/inspect";
import { formatMoney } from "@/lib/fees/money";
import { receiptLabel } from "@/lib/fees/periods";

/**
 * Fees (contract FEE-01..08, migration 0031).
 *
 * Nothing here decides who owes what or whether a payment counts: every write
 * calls a database function that owns those rules, so a student calling this
 * API by hand gets the same answer as one tapping the button. What lives here
 * is input checking, the screenshot check, audit, notifications, and turning
 * the database's refusals into sentences.
 */

const PRIVATE_BUCKET = "private_files";
const PROOF_EXTS = ["png", "jpg", "jpeg", "webp", "pdf"];
const PROOF_MAX_BYTES = 5 * 1024 * 1024;
const SIGNED_URL_TTL = 120;
const NEEDS_0031 = "Fees need database migration 0031. Apply it, then try again.";

const missingTable = (e: { code?: string } | null | undefined) =>
  e?.code === "42P01" || e?.code === "PGRST205" || e?.code === "PGRST202" || e?.code === "42703";

/** Each refusal the database raises, as something a teacher or student can act on. */
const REFUSALS: [string, ErrorCode, string][] = [
  ["SAVE_ACCOUNT", "FORBIDDEN", "Save your account to collect fees. Money needs an account you can always sign back into."],
  ["UNAUTHENTICATED", "UNAUTHENTICATED", "Please sign in to continue."],
  ["FORBIDDEN", "FORBIDDEN", "Only a teacher of this classroom can do that."],
  ["INVALID_PLAN", "VALIDATION_ERROR", "Check the amount, the currency and the dates."],
  ["NOT_MEMBER", "VALIDATION_ERROR", "That student isn't in this classroom any more."],
  ["NO_PLAN", "CONFLICT", "Set the fee first."],
  ["PLAN_INACTIVE", "CONFLICT", "Fees are paused for this classroom. Turn them back on in fee settings."],
  ["BAD_PERIOD", "VALIDATION_ERROR", "You can bill from the fee's first month up to next month."],
  ["DUE_CLOSED", "CONFLICT", "That fee was waived or cancelled."],
  ["ALREADY_PAID", "CONFLICT", "That fee is already paid. To correct it, void the wrong payment first."],
  ["BAD_AMOUNT", "VALIDATION_ERROR", "Enter an amount above zero."],
  ["BAD_DATE", "VALIDATION_ERROR", "Check the date it was paid."],
  ["TOO_MANY_CLAIMS", "CONFLICT", "Three payments are already waiting for your teacher to check. Wait for those first."],
  ["INVALID_PROOF", "VALIDATION_ERROR", "That screenshot can't be attached. Upload it again."],
  ["NOT_PENDING", "CONFLICT", "That payment has already been decided."],
  ["HAS_PAYMENTS", "CONFLICT", "This fee has payments on it. Waive it instead of cancelling it."],
  ["BAD_STATUS", "VALIDATION_ERROR", "A fee can be open, waived or cancelled. Paid comes from payments."],
  ["NOT_CONFIRMED", "CONFLICT", "Only a confirmed payment can be voided."],
  ["REASON_REQUIRED", "VALIDATION_ERROR", "Say why it's being voided."],
  ["NOT_FOUND", "NOT_FOUND", "That fee isn't available."],
];

function throwFeeError(error: { code?: string; message?: string } | null | undefined, fallback: string): never {
  if (missingTable(error)) throw new AppError("CONFLICT", NEEDS_0031);
  const message = String(error?.message ?? "");
  for (const [code, kind, sentence] of REFUSALS) {
    if (new RegExp(`\\b${code}\\b`).test(message)) throw new AppError(kind, sentence);
  }
  throw new AppError("SERVER_ERROR", fallback);
}

/** A teacher of this classroom on a saved account (the database checks both again). */
async function requireFeeTeacher(portalId: string) {
  await requireRole(portalId, ["admin", "owner"]);
  return requireSavedAccount("collect fees");
}

// ---------------------------------------------------------------------------
// Teachers
// ---------------------------------------------------------------------------

/** FEE-01 — set or change the classroom's fee. */
export async function saveFeePlanAction(portalId: string, input: unknown): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await requireFeeTeacher(portalId);
    const data = parseInput(feePlanSchema, input);
    const supabase = await createClient();
    const { error } = await supabase.rpc("fees_save_plan", {
      p_portal: portalId,
      p_amount_minor: data.amount_minor,
      p_currency: data.currency,
      p_cycle: data.cycle,
      p_due_day: data.due_day,
      p_starts_on: data.starts_on,
      p_instructions: data.instructions,
      p_active: data.active,
    });
    if (error) throwFeeError(error, "Could not save the fee.");
    await appendAudit({
      portalId,
      actorId: user.id,
      action: "fees.plan_saved",
      entityType: "portal",
      entityId: portalId,
      metadata: { amount_minor: data.amount_minor, currency: data.currency, cycle: data.cycle, active: data.active },
    });
  });
}

/** FEE-02 — one student's own amount, or a waiver. */
export async function setStudentFeeAction(portalId: string, input: unknown): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await requireFeeTeacher(portalId);
    const data = parseInput(studentFeeSchema, input);
    const supabase = await createClient();
    const { error } = await supabase.rpc("fees_set_student", {
      p_portal: portalId,
      p_user: data.user_id,
      p_amount_minor: data.amount_minor,
      p_waived: data.waived,
      p_note: data.note,
    });
    if (error) throwFeeError(error, "Could not change this student's fee.");
    await appendAudit({
      portalId,
      actorId: user.id,
      action: "fees.student_set",
      entityType: "member",
      entityId: data.user_id,
      metadata: { amount_minor: data.amount_minor, waived: data.waived },
    });
  });
}

/** FEE-03 — bill a period; the same button bills late joiners later. */
export async function billPeriodAction(portalId: string, period: unknown): Promise<ActionResult<{ billed: number }>> {
  return portalAction(portalId, async () => {
    const user = await requireFeeTeacher(portalId);
    const p = parseInput(feePeriodSchema, period);
    const startedAt = new Date(Date.now() - 5_000).toISOString();
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("fees_bill", { p_portal: portalId, p_period: p });
    if (error) throwFeeError(error, "Could not create the fees.");
    const billed = typeof data === "number" ? data : 0;

    if (billed > 0) {
      await appendAudit({ portalId, actorId: user.id, action: "fees.billed", entityType: "portal", entityId: portalId, metadata: { period: p, billed } });
      // Tell the students who now owe something (not the waived ones).
      const { data: fresh } = await supabase
        .from("fee_dues")
        .select("user_id, label, amount_minor, currency, due_on")
        .eq("portal_id", portalId)
        .eq("period", p)
        .eq("status", "open")
        .gte("created_at", startedAt)
        .returns<{ user_id: string; label: string; amount_minor: number; currency: string; due_on: string }[]>();
      for (const d of fresh ?? []) {
        await notify(portalId, d.user_id, "fee_due", {
          title: `${d.label} fee: ${formatMoney(Number(d.amount_minor), d.currency)}, due ${d.due_on}`,
        });
      }
    }
    return { billed };
  });
}

/** FEE-04 — money received by the teacher: confirmed and numbered at once. */
export async function recordPaymentAction(portalId: string, input: unknown): Promise<ActionResult<{ receipt: string }>> {
  return portalAction(portalId, async () => {
    const user = await requireFeeTeacher(portalId);
    const data = parseInput(recordPaymentSchema, input);
    const supabase = await createClient();
    const { data: payment, error } = await supabase.rpc("fees_record_payment", {
      p_due: data.due_id,
      p_amount_minor: data.amount_minor,
      p_method: data.method,
      p_reference: data.reference,
      p_paid_on: data.paid_on,
      p_note: data.note,
    });
    if (error || !payment) throwFeeError(error, "Could not record the payment.");
    await appendAudit({
      portalId,
      actorId: user.id,
      action: "fees.payment_recorded",
      entityType: "fee_payment",
      entityId: payment.id,
      metadata: { amount_minor: data.amount_minor, method: data.method, receipt_no: payment.receipt_no },
    });
    await notify(portalId, payment.user_id, "fee_confirmed", {
      title: `Payment received: ${receiptLabel(payment.receipt_no)}`,
      payment_id: payment.id,
    });
    return { receipt: receiptLabel(payment.receipt_no) };
  });
}

/** FEE-06 — confirm a student's claim (numbered receipt) or reject it with a reason. */
export async function decidePaymentAction(portalId: string, input: unknown): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await requireFeeTeacher(portalId);
    const data = parseInput(decidePaymentSchema, input);
    if (!data.confirm && !data.reason) {
      throw new AppError("VALIDATION_ERROR", "Say why, so the student knows what to fix.", { reason: ["Say why."] });
    }
    const supabase = await createClient();
    const { data: payment, error } = await supabase.rpc("fees_decide_payment", {
      p_payment: data.payment_id,
      p_confirm: data.confirm,
      p_reason: data.reason,
    });
    if (error || !payment) throwFeeError(error, "Could not save the decision.");
    await appendAudit({
      portalId,
      actorId: user.id,
      action: data.confirm ? "fees.payment_confirmed" : "fees.payment_rejected",
      entityType: "fee_payment",
      entityId: payment.id,
      metadata: { receipt_no: payment.receipt_no },
    });
    await notify(
      portalId,
      payment.user_id,
      data.confirm ? "fee_confirmed" : "fee_rejected",
      data.confirm
        ? { title: `Payment confirmed: ${receiptLabel(payment.receipt_no)}`, payment_id: payment.id }
        : { title: `Your teacher couldn't confirm a payment: ${data.reason}` }
    );
  });
}

/** FEE-07 — waive, cancel or reopen a due. */
export async function setDueStatusAction(portalId: string, input: unknown): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await requireFeeTeacher(portalId);
    const data = parseInput(dueStatusSchema, input);
    const supabase = await createClient();
    const { error } = await supabase.rpc("fees_set_due", { p_due: data.due_id, p_status: data.status, p_note: data.note });
    if (error) throwFeeError(error, "Could not change the fee.");
    await appendAudit({ portalId, actorId: user.id, action: `fees.due_${data.status}`, entityType: "fee_due", entityId: data.due_id });
  });
}

/** FEE-08 — void a payment recorded by mistake; its receipt number stays, marked void. */
export async function voidPaymentAction(portalId: string, input: unknown): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await requireFeeTeacher(portalId);
    const data = parseInput(voidPaymentSchema, input);
    const supabase = await createClient();
    const { data: payment, error } = await supabase.rpc("fees_void_payment", { p_payment: data.payment_id, p_reason: data.reason });
    if (error || !payment) throwFeeError(error, "Could not void the payment.");
    await appendAudit({
      portalId,
      actorId: user.id,
      action: "fees.payment_voided",
      entityType: "fee_payment",
      entityId: payment.id,
      metadata: { receipt_no: payment.receipt_no },
    });
  });
}

// ---------------------------------------------------------------------------
// Students
// ---------------------------------------------------------------------------

/** Where to upload a payment screenshot: a key minted here, in the student's own folder. */
export async function requestFeeProofUploadAction(
  portalId: string,
  input: unknown
): Promise<ActionResult<{ storage_path: string; token: string }>> {
  return portalAction(portalId, async () => {
    const user = await requireParticipant();
    await requireRole(portalId, ["student", "admin", "owner"]);
    await rateLimitByUser("fee_proof", user.id, 20, 3600);
    const data = parseInput(feeProofTargetSchema, input);
    const ext = extOf(data.name);
    if (!PROOF_EXTS.includes(ext)) {
      throw new AppError("VALIDATION_ERROR", "Attach a screenshot (PNG, JPG or WebP) or a PDF.");
    }

    // Only for your own due in this classroom (RLS returns nothing otherwise).
    const supabase = await createClient();
    const { data: due, error } = await supabase
      .from("fee_dues")
      .select("id, status")
      .eq("id", data.due_id)
      .eq("portal_id", portalId)
      .eq("user_id", user.id)
      .maybeSingle<{ id: string; status: string }>();
    if (missingTable(error)) throw new AppError("CONFLICT", NEEDS_0031);
    if (!due) throw new AppError("NOT_FOUND", "That fee isn't available.");
    if (due.status !== "open") throw new AppError("CONFLICT", "That fee is already settled.");

    const path = `${feeProofFolder(portalId, user.id, due.id)}${randomUUID()}.${ext}`;
    const { data: signed, error: signError } = await createAdminClient().storage.from(PRIVATE_BUCKET).createSignedUploadUrl(path);
    if (signError || !signed) throw new AppError("SERVER_ERROR", "Could not prepare the upload.");
    return { storage_path: path, token: signed.token };
  });
}

/**
 * The stored screenshot, checked the way submissions are: the key must be one
 * minted for this student and due, the object must exist, and its real bytes
 * must be a real image or PDF within the limit. Anything refused is deleted.
 */
async function verifyProof(path: string, portalId: string, userId: string, dueId: string): Promise<void> {
  if (!isOwnFeeProofPath(path, portalId, userId, dueId)) {
    throw new AppError("FORBIDDEN", "That screenshot can't be attached to this fee.");
  }
  const bucket = createAdminClient().storage.from(PRIVATE_BUCKET);
  const refuse = async (message: string): Promise<never> => {
    await bucket.remove([path]);
    throw new AppError("VALIDATION_ERROR", message);
  };
  const { data: info, error } = await bucket.info(path);
  if (error || !info) throw new AppError("VALIDATION_ERROR", "The screenshot didn't finish uploading. Attach it again.");
  const size = info.size ?? 0;
  if (size <= 0) await refuse("The screenshot is empty.");
  if (size > PROOF_MAX_BYTES) await refuse(`The screenshot is larger than ${formatBytes(PROOF_MAX_BYTES)}.`);
  const { data: blob, error: dlError } = await bucket.download(path);
  if (dlError || !blob) throw new AppError("SERVER_ERROR", "Couldn't check the screenshot. Try again.");
  const result = inspectFile(extOf(path), new Uint8Array(await blob.arrayBuffer()));
  if (!result.ok) await refuse(`The screenshot couldn't be used: ${result.reason}`);
}

/** FEE-05 — "I've paid", optionally with a screenshot. Waits for a teacher. */
export async function claimPaymentAction(portalId: string, input: unknown): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await requireParticipant();
    await requireRole(portalId, ["student", "admin", "owner"]);
    await rateLimitByUser("fee_claim", user.id, 10, 3600);
    const data = parseInput(claimPaymentSchema, input);
    if (data.proof_path) await verifyProof(data.proof_path, portalId, user.id, data.due_id);

    const supabase = await createClient();
    const { data: payment, error } = await supabase.rpc("fees_claim_payment", {
      p_due: data.due_id,
      p_amount_minor: data.amount_minor,
      p_method: data.method,
      p_reference: data.reference,
      p_paid_on: data.paid_on,
      p_proof_path: data.proof_path ?? null,
    });
    if (error || !payment) throwFeeError(error, "Could not send that to your teacher.");

    const [{ data: due }, { data: me }] = await Promise.all([
      supabase.from("fee_dues").select("label, currency").eq("id", data.due_id).maybeSingle<{ label: string; currency: string }>(),
      supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle<{ display_name: string }>(),
    ]);
    await notifyPortalTeachers(portalId, user.id, "fee_claimed", {
      title: `${me?.display_name ?? "A student"} says they paid ${formatMoney(data.amount_minor, due?.currency ?? "PKR")}${due ? ` for ${due.label}` : ""}`,
    });
  });
}

/** A short-lived link to a payment's screenshot: the classroom's teachers, or the student who sent it. */
export async function feeProofUrlAction(portalId: string, paymentId: unknown): Promise<ActionResult<{ url: string }>> {
  return portalAction(portalId, async () => {
    const user = await requireUser();
    const id = parseInput(uuid, paymentId);
    // RLS: the student's own payment, or any payment of a classroom they teach.
    const supabase = await createClient();
    const { data: payment } = await supabase
      .from("fee_payments")
      .select("id, user_id, due_id, proof_path")
      .eq("id", id)
      .eq("portal_id", portalId)
      .maybeSingle<{ id: string; user_id: string; due_id: string; proof_path: string | null }>();
    if (!payment?.proof_path) throw new AppError("NOT_FOUND", "There's no screenshot for that payment.");
    if (payment.user_id !== user.id) await requireRole(portalId, ["admin", "owner"]);
    // The row ties the key to its student and due; check it again before signing.
    if (!isOwnFeeProofPath(payment.proof_path, portalId, payment.user_id, payment.due_id)) {
      throw new AppError("NOT_FOUND", "There's no screenshot for that payment.");
    }
    const { data: signed, error } = await createAdminClient().storage.from(PRIVATE_BUCKET).createSignedUrl(payment.proof_path, SIGNED_URL_TTL);
    if (error || !signed) throw new AppError("SERVER_ERROR", "Couldn't open the screenshot.");
    return { url: signed.signedUrl };
  });
}
