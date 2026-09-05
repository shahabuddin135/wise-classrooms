import { z } from "zod";
import type { NotificationType } from "@/lib/supabase/database.types";

/** Every notification kind, as a zod enum for preference editing. */
export const notificationTypeEnum = z.enum([
  "new_assignment",
  "assignment_updated",
  "new_announcement",
  "announcement_updated",
  "new_submission",
  "due_soon",
  "submission_approved",
  "submission_rejected",
  "changes_requested",
  "badge_unlocked",
  "level_gained",
  "invited",
  "role_changed",
  "class_scheduled",
  "class_reminder",
  "class_started",
  "class_cancelled",
  "class_rescheduled",
  "new_resource",
  "new_media",
  "feedback_received",
  "xp_awarded",
  "member_joined",
  "poked",
] as const satisfies readonly NotificationType[]);

/**
 * Push preferences. The topic itself is never accepted from the client — it is
 * generated server-side so nobody can claim someone else's channel (see
 * 0019_push_channels.sql).
 */
export const pushPrefsSchema = z.object({
  enabled: z.boolean().optional(),
  muted_types: z.array(notificationTypeEnum).max(40).optional(),
});

export type PushPrefsInput = z.infer<typeof pushPrefsSchema>;
