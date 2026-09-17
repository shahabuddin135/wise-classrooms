"use server";

import { z } from "zod";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, actionGuard, type ActionResult } from "@/lib/errors";
import { parseInput } from "@/lib/validation";
import { requireUser } from "@/lib/auth/permissions";
import { NOTIFICATION_CATALOG } from "@/lib/notifications/catalog";
import { EMAILABLE } from "@/lib/email/template";
import type { NotificationType } from "@/lib/supabase/database.types";

/**
 * Which emails a person gets.
 *
 * Read and written with the admin client rather than through RLS, because the
 * preferences row holds the unsubscribe token, which is a credential: the table
 * is not readable by any client role at all, so the token can never arrive in a
 * browser response by accident, however the query is shaped. What the page
 * receives is the two things it actually needs — the master switch and the list
 * of muted types.
 *
 * Every write re-reads the caller from the session. The user id is never taken
 * from the form.
 */

export type EmailPrefs = { enabled: boolean; mutedTypes: NotificationType[] };

const EMAILABLE_SET = new Set<string>(EMAILABLE);

const schema = z.object({
  enabled: z.boolean().optional(),
  type: z
    .string()
    .refine((t) => t in NOTIFICATION_CATALOG && EMAILABLE_SET.has(t), "Unknown notification type")
    .optional(),
  /** true = send me this type, false = mute it. */
  on: z.boolean().optional(),
});

/** This person's preferences, creating the row (and their token) on first read. */
export async function getMyEmailPrefs(): Promise<EmailPrefs> {
  const user = await requireUser();
  const admin = createAdminClient();

  const { data } = await admin
    .from("email_prefs")
    .select("enabled, muted_types")
    .eq("user_id", user.id)
    .maybeSingle<{ enabled: boolean; muted_types: NotificationType[] }>();

  // No row means the defaults: everything on. Don't create one just to look.
  if (!data) return { enabled: true, mutedTypes: [] };
  return { enabled: data.enabled, mutedTypes: data.muted_types ?? [] };
}

async function ensureRow(userId: string) {
  const admin = createAdminClient();
  await admin
    .from("email_prefs")
    .upsert({ user_id: userId, unsub_token: randomBytes(16).toString("hex") }, {
      onConflict: "user_id",
      ignoreDuplicates: true,
    });
  return admin;
}

/** Turn all email on or off, or switch one type on or off. */
export async function updateEmailPrefsAction(input: unknown): Promise<ActionResult> {
  return actionGuard(async () => {
    const user = await requireUser();
    const data = parseInput(schema, input);
    const admin = await ensureRow(user.id);

    if (typeof data.enabled === "boolean") {
      const { error } = await admin.from("email_prefs").update({ enabled: data.enabled }).eq("user_id", user.id);
      if (error) throw new AppError("SERVER_ERROR", "Could not save that. Try again.");
    }

    if (data.type && typeof data.on === "boolean") {
      const { data: row } = await admin
        .from("email_prefs")
        .select("muted_types")
        .eq("user_id", user.id)
        .maybeSingle<{ muted_types: NotificationType[] }>();
      const muted = new Set(row?.muted_types ?? []);
      if (data.on) muted.delete(data.type as NotificationType);
      else muted.add(data.type as NotificationType);

      const { error } = await admin
        .from("email_prefs")
        .update({ muted_types: Array.from(muted) })
        .eq("user_id", user.id);
      if (error) throw new AppError("SERVER_ERROR", "Could not save that. Try again.");
    }

    revalidatePath("/settings/notifications");
  });
}
