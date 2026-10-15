"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, type ActionResult } from "@/lib/errors";
import { portalAction } from "./portal-action";
import {
  parseInput,
  xpAdjustSchema,
  badgeCreateSchema,
  badgeUpdateSchema,
} from "@/lib/validation";
import { requireRole, requireUser } from "@/lib/auth/permissions";
import { appendAudit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import type { Json } from "@/lib/supabase/database.types";

/** GAME-07 — Owner XP correction / reversal (idempotent, reason required). */
export async function adjustXpAction(
  portalId: string,
  input: unknown
): Promise<ActionResult<{ applied: boolean }>> {
  return portalAction(portalId, async () => {
    await requireRole(portalId, ["owner"]);
    const owner = await requireUser();
    const data = parseInput(xpAdjustSchema, input);

    const admin = createAdminClient();
    const { data: applied, error } = await admin.rpc("award_xp", {
      p_portal: portalId,
      p_user: data.user_id,
      p_amount: data.amount,
      p_event_type: data.event_type,
      p_assignment: null,
      p_submission: null,
      p_badge: null,
      p_created_by: owner.id,
      p_reason: data.reason,
      p_idempotency_key: data.idempotency_key,
    });
    if (error) throw new AppError("SERVER_ERROR", "Could not adjust XP.");
    if (!applied) {
      throw new AppError("CONFLICT", "That adjustment was already applied.");
    }
    await admin.rpc("evaluate_badges", { p_portal: portalId, p_user: data.user_id });
    await appendAudit({
      portalId,
      actorId: owner.id,
      action: "xp.adjusted",
      entityType: "member",
      entityId: data.user_id,
      metadata: { amount: data.amount, event_type: data.event_type },
    });
    // Tell the student their total moved — an XP change they never hear about
    // just looks like a bug from their side.
    await notify(portalId, data.user_id, "xp_awarded", {
      title:
        data.amount >= 0
          ? `You were awarded ${data.amount} XP`
          : `An XP correction of ${data.amount} was applied`,
      amount: data.amount,
    });
    return { applied: true };
  });
}

/** GAME-05 — Create a custom badge (admin/owner). */
export async function createBadgeAction(
  portalId: string,
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  return portalAction(portalId, async () => {
    await requireRole(portalId, ["admin", "owner"]);
    const user = await requireUser();
    const data = parseInput(badgeCreateSchema, input);
    const supabase = await createClient();
    const { data: row, error } = await supabase
      .from("badges")
      .insert({
        portal_id: portalId,
        created_by: user.id,
        name: data.name,
        description: data.description ?? null,
        icon: data.icon ?? null,
        rule_type: data.rule_type,
        rule_config: (data.rule_config ?? {}) as Json,
        xp_reward: data.xp_reward ?? 0,
        is_active: data.is_active ?? true,
      })
      .select("id")
      .single();
    if (error || !row) throw new AppError("SERVER_ERROR", "Could not create the badge.");
    return { id: row.id };
  });
}

/** GAME-06 — Update / deactivate a custom badge (admin/owner). */
export async function updateBadgeAction(
  portalId: string,
  badgeId: string,
  input: unknown
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    await requireRole(portalId, ["admin", "owner"]);
    const data = parseInput(badgeUpdateSchema, input);
    const supabase = await createClient();
    const { error } = await supabase
      .from("badges")
      .update({
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.icon !== undefined ? { icon: data.icon } : {}),
        ...(data.rule_config !== undefined ? { rule_config: data.rule_config as Json } : {}),
        ...(data.xp_reward !== undefined ? { xp_reward: data.xp_reward } : {}),
        ...(data.is_active !== undefined ? { is_active: data.is_active } : {}),
      })
      .eq("id", badgeId)
      .eq("portal_id", portalId);
    if (error) throw new AppError("SERVER_ERROR", "Could not update the badge.");
  });
}
