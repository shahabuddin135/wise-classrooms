"use server";

import { randomBytes } from "crypto";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { publicEnv } from "@/lib/env";
import { AppError, actionGuard, type ActionResult } from "@/lib/errors";
import { parseInput, uuid } from "@/lib/validation";
import { requireRole, requireVerified } from "@/lib/auth/permissions";
import { rateLimitByUser } from "@/lib/rate-limit";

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
  return actionGuard(async () => {
    const data = parseInput(createInviteSchema, input);
    const callerRole = await requireRole(portalId, ["admin", "owner"]);
    if (data.role === "admin" && callerRole !== "owner") {
      throw new AppError("FORBIDDEN", "Only the owner can invite co-teachers.");
    }
    const user = await requireVerified();
    const token = randomBytes(18).toString("base64url");
    const expiresAt = data.expires_in_days
      ? new Date(Date.now() + data.expires_in_days * 86400000).toISOString()
      : null;

    const admin = createAdminClient();
    const { error } = await admin.from("portal_invites").insert({
      portal_id: portalId,
      token,
      role: data.role,
      created_by: user.id,
      expires_at: expiresAt,
      max_uses: data.max_uses ?? null,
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
    const user = await requireVerified();
    await rateLimitByUser("redeem_invite", user.id, 20, 3600);
    const value = parseInput(z.string().min(1), token);

    const supabase = await createClient();
    const { data: slug, error } = await supabase.rpc("redeem_invite", { p_token: value });
    if (error) {
      const m = error.message;
      if (/EXPIRED/.test(m)) throw new AppError("CONFLICT", "This invite link has expired.");
      if (/USED_UP/.test(m)) throw new AppError("CONFLICT", "This invite link has been used up.");
      if (/INVALID/.test(m)) throw new AppError("NOT_FOUND", "This invite link is not valid.");
      throw new AppError("SERVER_ERROR", "Could not join with this link.");
    }
    return { slug: slug as string };
  });
}

/** Revoke an invite link (admin/owner). */
export async function revokeInviteAction(
  portalId: string,
  inviteId: unknown
): Promise<ActionResult> {
  return actionGuard(async () => {
    await requireRole(portalId, ["admin", "owner"]);
    const id = parseInput(uuid, inviteId);
    const admin = createAdminClient();
    const { error } = await admin
      .from("portal_invites")
      .delete()
      .eq("id", id)
      .eq("portal_id", portalId);
    if (error) throw new AppError("SERVER_ERROR", "Could not revoke the invite.");
  });
}
