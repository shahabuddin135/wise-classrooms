"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { publicEnv } from "@/lib/env";
import { AppError, actionGuard, type ActionResult } from "@/lib/errors";
import { parseInput, uuid } from "@/lib/validation";
import { isGuest, requireRole, requireParticipant } from "@/lib/auth/permissions";
import { rateLimitByUser } from "@/lib/rate-limit";
import { getInviteInfo } from "@/lib/data/invites";
import { portalAction } from "./portal-action";

const createInviteSchema = z.object({
  role: z.enum(["student", "admin"]),
  expires_in_days: z.number().int().min(1).max(365).optional(),
  max_uses: z.number().int().min(1).max(1000).optional(),
});

/** MEMBER-03 — Create an invite link. Admin invites are owner-only. */
export async function createInviteAction(
  portalId: string,
  input: unknown
): Promise<ActionResult<{ token: string; url: string }>> {
  return portalAction(portalId, async () => {
    const data = parseInput(createInviteSchema, input);
    const callerRole = await requireRole(portalId, ["admin", "owner"]);
    if (data.role === "admin" && callerRole !== "owner") {
      throw new AppError("FORBIDDEN", "Only the owner can invite co-teachers.");
    }
    const user = await requireParticipant();
    const token = randomBytes(18).toString("base64url");

    // Co-teacher (admin) links are sensitive: default them to single-use and a
    // 7-day expiry so they self-invalidate once the co-teacher joins. Student
    // links stay shareable (unlimited, non-expiring) so one link fits a class.
    const isAdminInvite = data.role === "admin";
    const expiresInDays = data.expires_in_days ?? (isAdminInvite ? 7 : undefined);
    const maxUses = data.max_uses ?? (isAdminInvite ? 1 : null);
    const expiresAt = expiresInDays
      ? new Date(Date.now() + expiresInDays * 86400000).toISOString()
      : null;

    const admin = createAdminClient();
    const { error } = await admin.from("portal_invites").insert({
      portal_id: portalId,
      token,
      role: data.role,
      created_by: user.id,
      expires_at: expiresAt,
      max_uses: maxUses,
    });
    if (error) throw new AppError("SERVER_ERROR", "Could not create the invite.");
    return { token, url: `${publicEnv.siteUrl}/invite/${token}` };
  });
}

/** MEMBER-04 — Redeem an invite link → join with its role. Returns the slug. */
export async function redeemInviteAction(
  token: unknown
): Promise<ActionResult<{ slug: string }>> {
  return actionGuard(async () => {
    const user = await requireParticipant();
    await rateLimitByUser("redeem_invite", user.id, 20, 3600);
    const value = parseInput(z.string().min(1), token);

    // A co-teacher link makes someone a teacher of the class. That needs an
    // account they can always sign back into, not a guest (MEMORY D46).
    if (isGuest(user)) {
      const info = await getInviteInfo(value);
      if (info?.role === "admin") {
        throw new AppError("FORBIDDEN", "Co-teacher links need a saved account. Save yours, then open the link again.");
      }
    }

    const supabase = await createClient();
    const { data: slug, error } = await supabase.rpc("redeem_invite", { p_token: value });
    if (error) {
      const m = error.message;
      if (/EXPIRED/.test(m)) throw new AppError("CONFLICT", "This invite link has expired.");
      if (/USED_UP/.test(m)) throw new AppError("CONFLICT", "This invite link has been used up.");
      if (/INVALID/.test(m)) throw new AppError("NOT_FOUND", "This invite link is not valid.");
      if (/GUEST_ROLE/.test(m)) {
        throw new AppError("FORBIDDEN", "Co-teacher links need a saved account. Save yours, then open the link again.");
      }
      throw new AppError("SERVER_ERROR", "Could not join with this link.");
    }
    revalidatePath(`/p/${slug as string}`, "layout");
    revalidatePath("/me");
    return { slug: slug as string };
  });
}

/** Revoke an invite link (admin/owner). */
export async function revokeInviteAction(
  portalId: string,
  inviteId: unknown
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const callerRole = await requireRole(portalId, ["admin", "owner"]);
    const id = parseInput(uuid, inviteId);
    const admin = createAdminClient();
    let del = admin.from("portal_invites").delete().eq("id", id).eq("portal_id", portalId);
    // Co-teacher links belong to the owner, like creating them does.
    if (callerRole !== "owner") del = del.eq("role", "student");
    const { error } = await del;
    if (error) throw new AppError("SERVER_ERROR", "Could not revoke the invite.");
  });
}
