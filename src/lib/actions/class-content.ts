"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { AppError, actionGuard, type ActionResult } from "@/lib/errors";
import { parseInput, setContentClassSchema, type ClassContentKind } from "@/lib/validation";
import { requireRole, requireUser } from "@/lib/auth/permissions";
import { appendAudit } from "@/lib/audit";

/**
 * Move content into a class, or back to portal-wide (BE-P8-03).
 *
 * Authorization is two independent layers, so neither has to be perfect alone:
 *   1. the caller must be an active admin/owner of `portalId` (checked here);
 *   2. the composite foreign key on (portal_id, class_session_id) means Postgres
 *      rejects any class that isn't in the same portal as the content
 *      (migration 0021) — even if a bug here passed the wrong id through.
 */

const TABLE: Record<ClassContentKind, "assignments" | "resources" | "media_items"> = {
  assignment: "assignments",
  resource: "resources",
  media: "media_items",
};

/** Postgres foreign_key_violation. */
const FK_VIOLATION = "23503";

export async function setContentClassAction(
  portalId: string,
  input: unknown
): Promise<ActionResult<{ class_session_id: string | null }>> {
  return actionGuard(async () => {
    await requireRole(portalId, ["admin", "owner"]);
    const user = await requireUser();
    const data = parseInput(setContentClassSchema, input);
    const supabase = await createClient();

    const { data: rows, error } = await supabase
      .from(TABLE[data.kind])
      .update({ class_session_id: data.class_session_id })
      .eq("id", data.id)
      .eq("portal_id", portalId)
      .select("id");

    if (error) {
      if (error.code === FK_VIOLATION) {
        throw new AppError("VALIDATION_ERROR", "That class isn't part of this classroom.", {
          class_session_id: ["Pick a class from this classroom."],
        });
      }
      throw new AppError("SERVER_ERROR", "Could not move that item.");
    }
    // Zero rows means the id isn't in this portal (or RLS hid it). Say so rather
    // than reporting a success that changed nothing.
    if (!rows || rows.length === 0) {
      throw new AppError("NOT_FOUND", "That item is no longer in this classroom.");
    }

    await appendAudit({
      portalId,
      actorId: user.id,
      action: data.class_session_id ? "content.attach_class" : "content.detach_class",
      entityType: data.kind,
      entityId: data.id,
    });

    // The layout segment revalidates the portal page and every class page under
    // it in one call.
    const { data: portal } = await supabase
      .from("portals")
      .select("slug")
      .eq("id", portalId)
      .maybeSingle<{ slug: string }>();
    if (portal?.slug) revalidatePath(`/p/${portal.slug}`, "layout");

    return { class_session_id: data.class_session_id };
  });
}
