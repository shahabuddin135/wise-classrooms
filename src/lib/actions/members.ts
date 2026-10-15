"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, actionGuard, type ActionResult } from "@/lib/errors";
import { portalAction } from "./portal-action";
import {
  parseInput,
  joinPortalSchema,
  roleChangeSchema,
  memberStatusSchema,
  setNicknameSchema,
  uuid as uuidSchema,
} from "@/lib/validation";
import {
  requireParticipant,
  requireUser,
  requireMembership,
  requireRole,
} from "@/lib/auth/permissions";
import { hashJoinCode } from "@/lib/join-code";
import { appendAudit } from "@/lib/audit";
import { notify, notifyPortalTeachers } from "@/lib/notify";
import { rateLimitByUser } from "@/lib/rate-limit";
import type { MemberRole } from "@/lib/supabase/database.types";

/** MEMBER-01 — Join a portal (open or code). */
export async function joinPortalAction(
  input: unknown
): Promise<ActionResult<{ slug: string }>> {
  return actionGuard(async () => {
    const user = await requireParticipant();
    await rateLimitByUser("join", user.id, 12, 3600);
    const data = parseInput(joinPortalSchema, input);
    const codeHash = data.code ? hashJoinCode(data.code) : null;

    const supabase = await createClient();
    const { error } = await supabase.rpc("join_portal", {
      p_slug: data.slug,
      p_code_hash: codeHash,
    });

    if (error) {
      const m = error.message;
      if (/ALREADY_MEMBER/.test(m)) throw new AppError("CONFLICT", "You're already in this class.");
      if (/NOT_FOUND/.test(m)) throw new AppError("NOT_FOUND", "We couldn't find that class.");
      if (/JOIN_DISABLED/.test(m)) throw new AppError("FORBIDDEN", "Joining is closed for this class.");
      if (/INVITE_ONLY/.test(m)) throw new AppError("FORBIDDEN", "This class is invitation only.");
      if (/INVALID_CODE/.test(m)) {
        throw new AppError("VALIDATION_ERROR", "That class code isn't right.", {
          code: ["Check the code and try again."],
        });
      }
      throw new AppError("SERVER_ERROR", "Could not join the class.");
    }

    // Let the teachers know someone arrived — a low-priority nudge that saves
    // them refreshing the roster to find out.
    const { data: portal } = await supabase
      .from("portals")
      .select("id")
      .eq("slug", data.slug)
      .maybeSingle<{ id: string }>();
    if (portal) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", user.id)
        .maybeSingle<{ display_name: string }>();
      await notifyPortalTeachers(portal.id, user.id, "member_joined", {
        title: `${profile?.display_name ?? "A new student"} joined the class`,
      });
    }
    // The visitor view of this class and the classroom list are both stale now.
    revalidatePath(`/p/${data.slug}`, "layout");
    revalidatePath("/me");
    return { slug: data.slug };
  });
}

/** MEMBER-08 — Leave a portal (owner must transfer first). */
export async function leavePortalAction(portalId: string): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const role = await requireMembership(portalId);
    if (role === "owner") {
      throw new AppError("CONFLICT", "Transfer ownership before leaving this classroom.");
    }
    const user = await requireUser();
    const admin = createAdminClient();
    const { error } = await admin
      .from("portal_members")
      .delete()
      .eq("portal_id", portalId)
      .eq("user_id", user.id);
    if (error) throw new AppError("SERVER_ERROR", "Could not leave the classroom.");
  });
}

/** MEMBER-06 — Change a member's role (owner only). Never targets the owner. */
export async function changeRoleAction(
  portalId: string,
  input: unknown
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    await requireRole(portalId, ["owner"]);
    const actor = await requireUser();
    const data = parseInput(roleChangeSchema, input);
    const admin = createAdminClient();

    const target = await getMemberRole(portalId, data.user_id);
    // Not a member: nothing to change, and no notification to a stranger.
    if (!target) throw new AppError("NOT_FOUND", "That person isn't in this class.");
    if (target === "owner") {
      throw new AppError("CONFLICT", "You can't change the owner's role.");
    }
    const { error } = await admin
      .from("portal_members")
      .update({ role: data.role })
      .eq("portal_id", portalId)
      .eq("user_id", data.user_id);
    if (error) {
      // Migration 0030: a co-teacher must be able to sign back in.
      if (/GUEST_ROLE/.test(error.message ?? "")) {
        throw new AppError("CONFLICT", "They're using a guest account. Ask them to save it first, then make them a co-teacher.");
      }
      throw new AppError("SERVER_ERROR", "Could not update the role.");
    }

    await appendAudit({
      portalId,
      actorId: actor.id,
      action: data.role === "admin" ? "admin.added" : "admin.removed",
      entityType: "member",
      entityId: data.user_id,
    });
    await notify(portalId, data.user_id, "role_changed", { role: data.role });
  });
}

/** MEMBER-07 — Suspend / reactivate (admins manage students; only owner touches admins). */
export async function setMemberStatusAction(
  portalId: string,
  input: unknown
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const callerRole = await requireRole(portalId, ["admin", "owner"]);
    const data = parseInput(memberStatusSchema, input);

    const target = await getMemberRole(portalId, data.user_id);
    if (!target) throw new AppError("NOT_FOUND", "That person isn't in this class.");
    if (target === "owner") throw new AppError("CONFLICT", "You can't suspend the owner.");
    if (target === "admin" && callerRole !== "owner") {
      throw new AppError("FORBIDDEN", "Only the owner can manage admins.");
    }
    const admin = createAdminClient();
    const { error } = await admin
      .from("portal_members")
      .update({ status: data.status })
      .eq("portal_id", portalId)
      .eq("user_id", data.user_id);
    if (error) throw new AppError("SERVER_ERROR", "Could not update the member.");
  });
}

/** MEMBER-09 — Set the caller's leaderboard nickname. */
export async function setNicknameAction(
  portalId: string,
  input: unknown
): Promise<ActionResult> {
  return actionGuard(async () => {
    await requireMembership(portalId);
    const user = await requireUser();
    const data = parseInput(setNicknameSchema, input);
    const admin = createAdminClient();
    const { error } = await admin
      .from("portal_members")
      .update({ nickname: data.nickname })
      .eq("portal_id", portalId)
      .eq("user_id", user.id);
    if (error) throw new AppError("SERVER_ERROR", "Could not save your nickname.");
  });
}

/** MEMBER-03 (minimal) — Invite an existing user by id. Admin-role invites need owner. */
export async function inviteMemberAction(
  portalId: string,
  input: unknown
): Promise<ActionResult> {
  return actionGuard(async () => {
    const callerRole = await requireRole(portalId, ["admin", "owner"]);
    const data = parseInput(roleChangeSchema, input);
    if (data.role === "admin" && callerRole !== "owner") {
      throw new AppError("FORBIDDEN", "Only the owner can invite admins.");
    }
    const admin = createAdminClient();
    const { error } = await admin.from("portal_members").insert({
      portal_id: portalId,
      user_id: data.user_id,
      role: data.role,
      status: "invited",
    });
    if (error) {
      if (error.code === "23505") throw new AppError("CONFLICT", "That person is already a member.");
      throw new AppError("SERVER_ERROR", "Could not send the invitation.");
    }
    await notify(portalId, data.user_id, "invited", { role: data.role });
  });
}

/** MEMBER-04 (minimal) — Accept an invitation to a portal (invited → active). */
export async function acceptInvitationAction(
  portalIdInput: unknown
): Promise<ActionResult> {
  return actionGuard(async () => {
    const user = await requireParticipant();
    await rateLimitByUser("accept_invite", user.id, 20, 3600);
    const portalId = parseInput(uuidSchema, portalIdInput);
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("portal_members")
      .update({ status: "active", joined_at: new Date().toISOString() })
      .eq("portal_id", portalId)
      .eq("user_id", user.id)
      .eq("status", "invited")
      .select("portal_id")
      .maybeSingle();
    if (error) throw new AppError("SERVER_ERROR", "Could not accept the invitation.");
    if (!data) throw new AppError("NOT_FOUND", "No pending invitation found.");
  });
}

/** Helper: look up a member's role via the admin client (server-trusted). */
async function getMemberRole(
  portalId: string,
  userId: string
): Promise<MemberRole | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("portal_members")
    .select("role")
    .eq("portal_id", portalId)
    .eq("user_id", userId)
    .maybeSingle<{ role: MemberRole }>();
  return data?.role ?? null;
}
