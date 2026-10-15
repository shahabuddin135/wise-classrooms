"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, actionGuard, type ActionResult } from "@/lib/errors";
import { parseInput, uuid } from "@/lib/validation";
import { requireUser, requireRecentReauth } from "@/lib/auth/permissions";

/** AUDIT-04 — Delete my account (recent reauth + owned-portal guard). */
export async function deleteAccountAction(): Promise<ActionResult> {
  return actionGuard(async () => {
    const user = await requireUser();
    await requireRecentReauth();

    const admin = createAdminClient();
    const { count } = await admin
      .from("portals")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", user.id);
    if ((count ?? 0) > 0) {
      throw new AppError(
        "CONFLICT",
        "Transfer or permanently delete the classrooms you own before deleting your account."
      );
    }

    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw new AppError("SERVER_ERROR", "Could not delete your account.");
  });
}

const markReadSchema = z.object({
  ids: z.array(uuid).max(200).optional(),
  all: z.boolean().optional(),
});

/** AUDIT-03 — Mark notification(s) read. */
export async function markNotificationsReadAction(input: unknown): Promise<ActionResult> {
  return actionGuard(async () => {
    const user = await requireUser();
    const data = parseInput(markReadSchema, input);
    const supabase = await createClient();
    const now = new Date().toISOString();

    let q = supabase
      .from("notifications")
      .update({ read_at: now })
      .eq("user_id", user.id)
      .is("read_at", null);
    if (data.ids?.length) q = q.in("id", data.ids);
    const { error } = await q;
    if (error) throw new AppError("SERVER_ERROR", "Could not update notifications.");
  });
}
