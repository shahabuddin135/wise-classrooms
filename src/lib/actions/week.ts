"use server";

import { randomUUID } from "crypto";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { AppError, type ActionResult, type ErrorCode } from "@/lib/errors";
import { portalAction } from "./portal-action";
import { parseInput, uuid } from "@/lib/validation";
import { requireRole, requireSavedAccount } from "@/lib/auth/permissions";
import { rateLimitByUser } from "@/lib/rate-limit";
import { appendAudit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { familyToken, familyUrl, hashToken } from "@/lib/week/family-link";
import type { Json } from "@/lib/supabase/database.types";

/**
 * The weekly round (contract WEEK-01..03, migration 0032).
 *
 * The app never sends a note itself. The teacher's own WhatsApp does, and
 * these actions record that it went (or was skipped), so the round can show
 * who has heard from the teacher. Family links are made here: the token is an
 * HMAC of the link id, and only its hash goes to the database.
 */

const NEEDS_0032 = "The weekly round needs database migration 0032. Apply it, then try again.";
const missingTable = (e: { code?: string } | null | undefined) =>
  e?.code === "42P01" || e?.code === "PGRST205" || e?.code === "PGRST202" || e?.code === "42703";

const REFUSALS: [string, ErrorCode, string][] = [
  ["SAVE_ACCOUNT", "FORBIDDEN", "Save your account to send notes to families. Notes go to parents, so they need an account you can always sign back into."],
  ["UNAUTHENTICATED", "UNAUTHENTICATED", "Please sign in to continue."],
  ["FORBIDDEN", "FORBIDDEN", "Only a teacher of this classroom can do that."],
  ["NOT_MEMBER", "VALIDATION_ERROR", "That student isn't in this classroom any more."],
  ["BAD_WEEK", "VALIDATION_ERROR", "That week has passed. Reload the page for this week's round."],
  ["INVALID_NOTE", "VALIDATION_ERROR", "Write a note first (up to 2000 characters)."],
  ["BAD_TOKEN", "SERVER_ERROR", "Couldn't make the link. Try again."],
];

function throwWeekError(error: { code?: string; message?: string } | null | undefined, fallback: string): never {
  if (missingTable(error)) throw new AppError("CONFLICT", NEEDS_0032);
  const message = String(error?.message ?? "");
  for (const [code, kind, sentence] of REFUSALS) {
    if (new RegExp(`\\b${code}\\b`).test(message)) throw new AppError(kind, sentence);
  }
  throw new AppError("SERVER_ERROR", fallback);
}

async function requireRoundTeacher(portalId: string) {
  await requireRole(portalId, ["admin", "owner"]);
  return requireSavedAccount("send notes to families");
}

const noteSchema = z.object({
  user_id: uuid,
  week_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  body: z.string().trim().min(1, "Write a note first.").max(2000, "Keep it under 2000 characters."),
  status: z.enum(["sent", "skipped"]),
  channel: z.enum(["whatsapp", "copied"]).nullable(),
  signals: z.record(z.unknown()).nullable().optional(),
});

/** WEEK-01 — record that a note went home (or was skipped this week). */
export async function saveWeeklyNoteAction(portalId: string, input: unknown): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await requireRoundTeacher(portalId);
    await rateLimitByUser("weekly_note", user.id, 300, 3600);
    const data = parseInput(noteSchema, input);
    const supabase = await createClient();
    const { error } = await supabase.rpc("weekly_note_save", {
      p_portal: portalId,
      p_user: data.user_id,
      p_week_start: data.week_start,
      p_body: data.body,
      p_status: data.status,
      p_channel: data.channel,
      p_signals: (data.signals ?? null) as Json | null,
    });
    if (error) throwWeekError(error, "Couldn't save the note.");
    await appendAudit({
      portalId,
      actorId: user.id,
      action: data.status === "sent" ? "week.note_sent" : "week.note_skipped",
      entityType: "member",
      entityId: data.user_id,
      metadata: { week_start: data.week_start, channel: data.channel },
    });
    if (data.status === "sent") {
      // The student hears that a note went home, and can read it on their overview.
      await notify(portalId, data.user_id, "weekly_note", { title: "Your teacher sent a note home this week" });
    }
  });
}

/** WEEK-02 — a family link for one student. Shown to the teacher as a URL; stored as a hash. */
export async function createFamilyLinkAction(portalId: string, userId: unknown): Promise<ActionResult<{ url: string }>> {
  return portalAction(portalId, async () => {
    const user = await requireRoundTeacher(portalId);
    await rateLimitByUser("family_link", user.id, 60, 3600);
    const studentId = parseInput(uuid, userId);
    const id = randomUUID();
    let token: string;
    try {
      token = familyToken(id);
    } catch {
      throw new AppError("SERVER_ERROR", "Family links aren't available on this server yet.");
    }
    const supabase = await createClient();
    const { error } = await supabase.rpc("family_link_create", {
      p_portal: portalId,
      p_user: studentId,
      p_id: id,
      p_token_hash: hashToken(token),
    });
    if (error) throwWeekError(error, "Couldn't make the link.");
    await appendAudit({ portalId, actorId: user.id, action: "week.family_link_created", entityType: "member", entityId: studentId });
    return { url: familyUrl(token) };
  });
}

/** WEEK-03 — stop a student's family link working. */
export async function revokeFamilyLinkAction(portalId: string, userId: unknown): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    await requireRole(portalId, ["admin", "owner"]);
    const studentId = parseInput(uuid, userId);
    const supabase = await createClient();
    const { error } = await supabase.rpc("family_link_revoke", { p_portal: portalId, p_user: studentId });
    if (error) throwWeekError(error, "Couldn't turn the link off.");
  });
}
