import { z } from "zod";
import { httpUrl, uuid } from "./common";

export const xpAdjustSchema = z.object({
  user_id: uuid,
  amount: z.number().int().refine((n) => n !== 0, "Amount can't be zero."),
  event_type: z.enum(["owner_correction", "xp_reversal"]),
  reason: z.string().trim().min(1, "A reason is required.").max(500),
  idempotency_key: z.string().trim().min(1).max(200),
});

export const badgeCreateSchema = z.object({
  name: z.string().trim().min(1, "Name the badge.").max(80),
  description: z.string().trim().max(500).optional(),
  icon: z.string().max(300).pipe(httpUrl).optional(),
  rule_type: z.enum([
    "first_approved",
    "n_approved",
    "resource_assignment",
    "early_bird",
    "perfect_week",
    "xp_milestone",
    "manual",
  ]),
  rule_config: z.record(z.union([z.string(), z.number()])).optional(),
  xp_reward: z.number().int().min(0).max(10000).optional(),
  is_active: z.boolean().optional(),
});
export const badgeUpdateSchema = badgeCreateSchema.partial();
