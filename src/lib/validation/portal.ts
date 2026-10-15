import { z } from "zod";
import { slug, uuid, nickname, classCode } from "./common";

export const visibilityEnum = z.enum(["public", "unlisted", "private"]);
export const joinModeEnum = z.enum(["open", "code", "invite", "disabled"]);
export const leaderboardVisibilityEnum = z.enum(["everyone", "members", "hidden"]);
export const leaderboardNameModeEnum = z.enum(["full", "first_initial", "nickname"]);

export const createPortalSchema = z.object({
  name: z.string().trim().min(1, "Give your classroom a name.").max(80),
  slug,
  description: z.string().trim().max(500).optional(),
  icon: z.string().trim().max(16).optional(), // emoji or icon key
  accent: z.string().trim().max(32).optional(),
  visibility: visibilityEnum.default("private"),
  join_mode: joinModeEnum.default("code"),
  generate_code: z.boolean().default(true),
});
export type CreatePortalInput = z.infer<typeof createPortalSchema>;

export const updatePortalPresentationSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    icon: z.string().trim().max(16).nullable().optional(),
    accent: z.string().trim().max(32).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update." });
export type UpdatePortalPresentationInput = z.infer<
  typeof updatePortalPresentationSchema
>;

// Owner-only settings (BE-P2-03 / PORTAL-06).
export const updatePortalSettingsSchema = z
  .object({
    visibility: visibilityEnum.optional(),
    join_mode: joinModeEnum.optional(),
    leaderboard_visibility: leaderboardVisibilityEnum.optional(),
    leaderboard_name_mode: leaderboardNameModeEnum.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update." });
export type UpdatePortalSettingsInput = z.infer<
  typeof updatePortalSettingsSchema
>;

export const transferOwnershipSchema = z.object({
  new_owner_user_id: uuid,
});

export const purgePortalSchema = z.object({
  confirm_slug: z.string().trim(),
});

export const setNicknameSchema = z.object({ nickname });

export const joinPortalSchema = z.object({
  slug,
  code: classCode.optional(),
});
export type JoinPortalInput = z.infer<typeof joinPortalSchema>;

export const roleChangeSchema = z.object({
  user_id: uuid,
  role: z.enum(["admin", "student"]),
});

export const memberStatusSchema = z.object({
  user_id: uuid,
  status: z.enum(["active", "suspended"]),
});
