"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, actionGuard, type ActionResult } from "@/lib/errors";
import { portalAction } from "./portal-action";
import {
  parseInput,
  createPortalSchema,
  updatePortalPresentationSchema,
  updatePortalSettingsSchema,
  transferOwnershipSchema,
  purgePortalSchema,
} from "@/lib/validation";
import {
  requireParticipant,
  requireRole,
  requireRecentReauth,
  requireUser,
} from "@/lib/auth/permissions";
import { generateClassCode, hashJoinCode } from "@/lib/join-code";
import { appendAudit } from "@/lib/audit";

/** PORTAL-01 — Create a portal (+ owner membership) atomically. */
export async function createPortalAction(
  input: unknown
): Promise<ActionResult<{ slug: string; classCode: string | null }>> {
  return actionGuard(async () => {
    const user = await requireParticipant();
    const data = parseInput(createPortalSchema, input);

    let classCode: string | null = null;
    let codeHash: string | null = null;
    if (data.generate_code) {
      classCode = generateClassCode();
      codeHash = hashJoinCode(classCode);
    }

    const supabase = await createClient();
    const { data: portal, error } = await supabase.rpc("create_portal", {
      p_name: data.name,
      p_slug: data.slug,
      p_description: data.description ?? null,
      p_icon: data.icon ?? null,
      p_accent: data.accent ?? null,
      p_visibility: data.visibility,
      p_join_mode: data.join_mode,
      p_join_code_hash: codeHash,
    });

    if (error) {
      if (error.code === "23505") {
        throw new AppError("CONFLICT", "That URL is already taken. Try another.", {
          slug: ["That URL is already taken."],
        });
      }
      // Migration 0030: a guest owns one live classroom (MEMORY D46).
      if (/GUEST_LIMIT/.test(error.message ?? "")) {
        throw new AppError("FORBIDDEN", "Guests can run one classroom. Save your account to create another.");
      }
      throw new AppError("SERVER_ERROR", "Could not create the classroom.");
    }
    await appendAudit({
      portalId: portal.id,
      actorId: user.id,
      action: "portal.created",
      entityType: "portal",
      entityId: portal.id,
      metadata: { visibility: data.visibility, join_mode: data.join_mode },
    });
    revalidatePath("/me");
    return { slug: portal.slug, classCode };
  });
}

/** PORTAL-05 — Update presentation (admin/owner). Whitelisted fields only. */
export async function updatePresentationAction(
  portalId: string,
  input: unknown
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    await requireRole(portalId, ["admin", "owner"]);
    const data = parseInput(updatePortalPresentationSchema, input);
    const admin = createAdminClient();
    const { error } = await admin.from("portals").update(data).eq("id", portalId);
    if (error) throw new AppError("SERVER_ERROR", "Could not update the classroom.");
  });
}

/** PORTAL-06 — Owner-only visibility / join / leaderboard settings. */
export async function updateSettingsAction(
  portalId: string,
  input: unknown
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    await requireRole(portalId, ["owner"]);
    const user = await requireUser();
    const data = parseInput(updatePortalSettingsSchema, input);
    const admin = createAdminClient();
    const { error } = await admin.from("portals").update(data).eq("id", portalId);
    if (error) throw new AppError("SERVER_ERROR", "Could not update settings.");
    await appendAudit({
      portalId,
      actorId: user.id,
      action: "portal.settings_changed",
      entityType: "portal",
      entityId: portalId,
      metadata: { fields: Object.keys(data).join(",") },
    });
  });
}

/** MEMBER-02 — Regenerate the class code (admin/owner). Returns plaintext once. */
export async function regenerateCodeAction(
  portalId: string
): Promise<ActionResult<{ classCode: string }>> {
  return portalAction(portalId, async () => {
    await requireRole(portalId, ["admin", "owner"]);
    const classCode = generateClassCode();
    const admin = createAdminClient();
    const { error } = await admin
      .from("portals")
      .update({ join_code_hash: hashJoinCode(classCode) })
      .eq("id", portalId);
    if (error) throw new AppError("SERVER_ERROR", "Could not regenerate the code.");
    return { classCode };
  });
}

/** PORTAL-07 — Transfer ownership (owner + recent reauth). */
export async function transferOwnershipAction(
  portalId: string,
  input: unknown
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    await requireRole(portalId, ["owner"]);
    const user = await requireUser();
    await requireRecentReauth();
    const data = parseInput(transferOwnershipSchema, input);
    const supabase = await createClient();
    const { error } = await supabase.rpc("transfer_ownership", {
      p_portal: portalId,
      p_new_owner: data.new_owner_user_id,
    });
    if (error) {
      if (/TARGET_NOT_MEMBER/.test(error.message)) {
        throw new AppError("CONFLICT", "That person must be an active member first.");
      }
      if (/GUEST_ROLE/.test(error.message)) {
        throw new AppError("CONFLICT", "That person is using a guest account. A classroom can only go to a saved account.");
      }
      throw new AppError("FORBIDDEN", "You cannot transfer this classroom.");
    }
    await appendAudit({
      portalId,
      actorId: user.id,
      action: "ownership.transferred",
      entityType: "portal",
      entityId: portalId,
      metadata: { new_owner: data.new_owner_user_id },
    });
  });
}

/** PORTAL-08 — Soft-delete (owner). */
export async function softDeletePortalAction(portalId: string): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    await requireRole(portalId, ["owner"]);
    const user = await requireUser();
    const admin = createAdminClient();
    const { error } = await admin
      .from("portals")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", portalId);
    if (error) throw new AppError("SERVER_ERROR", "Could not delete the classroom.");
    await appendAudit({ portalId, actorId: user.id, action: "portal.deleted", entityType: "portal", entityId: portalId });
  });
}

/** PORTAL-09 — Restore a soft-deleted portal (owner). */
export async function restorePortalAction(portalId: string): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    await requireRole(portalId, ["owner"]);
    const user = await requireUser();
    const admin = createAdminClient();
    const { error } = await admin
      .from("portals")
      .update({ deleted_at: null })
      .eq("id", portalId);
    if (error) throw new AppError("SERVER_ERROR", "Could not restore the classroom.");
    await appendAudit({ portalId, actorId: user.id, action: "portal.restored", entityType: "portal", entityId: portalId });
  });
}

/** PORTAL-10 — Permanent purge (owner + recent reauth + type-to-confirm slug). */
export async function purgePortalAction(
  portalId: string,
  input: unknown
): Promise<ActionResult> {
  return actionGuard(async () => {
    await requireRole(portalId, ["owner"]);
    await requireRecentReauth();
    const { confirm_slug } = parseInput(purgePortalSchema, input);

    const admin = createAdminClient();
    const { data: portal } = await admin
      .from("portals")
      .select("slug, deleted_at")
      .eq("id", portalId)
      .maybeSingle<{ slug: string; deleted_at: string | null }>();

    if (!portal) throw new AppError("NOT_FOUND", "Classroom not found.");
    if (!portal.deleted_at) {
      throw new AppError("CONFLICT", "Delete the classroom before purging it permanently.");
    }
    if (confirm_slug !== portal.slug) {
      throw new AppError("VALIDATION_ERROR", "That didn't match.", {
        confirm_slug: ["Type the exact classroom URL to confirm."],
      });
    }

    const { error } = await admin.from("portals").delete().eq("id", portalId);
    if (error) throw new AppError("SERVER_ERROR", "Could not purge the classroom.");
    revalidatePath(`/p/${portal.slug}`, "layout");
    revalidatePath("/me");
  });
}

/** PORTAL-11 — Export portal data (owner). No secrets/hashes/internal paths. */
export async function exportPortalAction(
  portalId: string
): Promise<ActionResult<{ portal: unknown; members: unknown[] }>> {
  return actionGuard(async () => {
    await requireRole(portalId, ["owner"]);
    const admin = createAdminClient();
    const { data: portal } = await admin
      .from("portals")
      .select(
        "id, name, slug, description, icon, accent, visibility, join_mode, leaderboard_visibility, leaderboard_name_mode, created_at"
      )
      .eq("id", portalId)
      .maybeSingle();
    const { data: members } = await admin
      .from("portal_members")
      .select("user_id, role, status, nickname, joined_at")
      .eq("portal_id", portalId);
    if (!portal) throw new AppError("NOT_FOUND", "Classroom not found.");
    return { portal, members: members ?? [] };
  });
}
