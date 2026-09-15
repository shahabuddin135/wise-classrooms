"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, actionGuard, type ActionResult } from "@/lib/errors";
import { portalAction } from "./portal-action";
import { requireUser, requireRole } from "@/lib/auth/permissions";

/**
 * Persist an uploaded image path to the DB. The file itself is uploaded directly
 * to the public_assets bucket by the browser (storage RLS enforces the prefix:
 * avatars/{uid}/… for self, {portalId}/… for admins). These actions re-verify
 * authorization and that the path matches the expected prefix before saving.
 */

export async function setAvatarAction(path: unknown): Promise<ActionResult> {
  return actionGuard(async () => {
    const user = await requireUser();
    if (typeof path !== "string" || !path.startsWith(`avatars/${user.id}/`)) {
      throw new AppError("FORBIDDEN", "Invalid image path.");
    }
    const supabase = await createClient();
    const { error } = await supabase.from("profiles").update({ avatar_url: path }).eq("id", user.id);
    if (error) throw new AppError("SERVER_ERROR", "Could not save your photo.");
    // The avatar is in the top bar of every signed-in page.
    revalidatePath("/", "layout");
  });
}

export async function setPortalImageAction(
  portalId: string,
  kind: "cover" | "icon",
  path: unknown
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    await requireRole(portalId, ["admin", "owner"]);
    if (typeof path !== "string" || !path.startsWith(`${portalId}/${kind}/`)) {
      throw new AppError("FORBIDDEN", "Invalid image path.");
    }
    const admin = createAdminClient();
    const update = kind === "cover" ? { cover_path: path } : { icon_path: path };
    const { error } = await admin.from("portals").update(update).eq("id", portalId);
    if (error) throw new AppError("SERVER_ERROR", "Could not save the image.");
  });
}

/** Remove a portal image (admin). */
export async function clearPortalImageAction(
  portalId: string,
  kind: "cover" | "icon"
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    await requireRole(portalId, ["admin", "owner"]);
    const admin = createAdminClient();
    const update = kind === "cover" ? { cover_path: null } : { icon_path: null };
    const { error } = await admin.from("portals").update(update).eq("id", portalId);
    if (error) throw new AppError("SERVER_ERROR", "Could not remove the image.");
  });
}
