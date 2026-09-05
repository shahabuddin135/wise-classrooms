import { z } from "zod";
import { uuid } from "./common";

/** Shared client+server schemas for the class schedule (CLASS-01..08). */

const title = z.string().trim().min(1, "Give the class a name.").max(140, "That name is too long.");
const topic = z.string().trim().max(600, "Keep the topic under 600 characters.").optional();

/**
 * A meeting link. Any https URL is accepted (schools use Meet, Zoom, Teams,
 * Jitsi, and self-hosted BBB) but it is only ever rendered as a link — never
 * embedded — so there is no allowlist to maintain here.
 */
export const meetUrl = z
  .string()
  .trim()
  .max(600, "That link is too long.")
  .url("Enter a valid meeting link.")
  .refine((u) => /^https:\/\//i.test(u), "Meeting links must start with https://");

const startsAt = z
  .string()
  .trim()
  .min(1, "Pick a date and time.")
  .refine((v) => Number.isFinite(Date.parse(v)), "That date and time isn't valid.");

const durationMinutes = z
  .number()
  .int()
  .min(5, "A class needs at least 5 minutes.")
  .max(600, "Keep a class under 10 hours.");

export const classSessionCreateSchema = z.object({
  title,
  topic,
  starts_at: startsAt,
  duration_minutes: durationMinutes.default(60),
  meet_url: meetUrl.optional(),
  is_published: z.boolean().default(true),
  position: z.number().int().min(0).max(10_000).optional(),
});

export const classSessionUpdateSchema = z.object({
  title: title.optional(),
  topic: topic.or(z.literal("")),
  starts_at: startsAt.optional(),
  duration_minutes: durationMinutes.optional(),
  meet_url: meetUrl.or(z.literal("")).optional(),
  is_published: z.boolean().optional(),
});

/**
 * Marking what actually happened. A cancellation or a move without a reason is
 * exactly the thing students complain about, so the reason is required by the
 * schema, not by a hopeful placeholder.
 */
export const classSessionStatusSchema = z
  .object({
    status: z.enum(["scheduled", "completed", "cancelled", "rescheduled"]),
    reason: z.string().trim().max(400, "Keep the reason under 400 characters.").optional(),
    /** Required when rescheduling: where the class moves to. */
    new_starts_at: startsAt.optional(),
  })
  .superRefine((v, ctx) => {
    if ((v.status === "cancelled" || v.status === "rescheduled") && !v.reason) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          v.status === "cancelled"
            ? "Tell the class why it's cancelled."
            : "Tell the class why it's moving.",
        path: ["reason"],
      });
    }
    if (v.status === "rescheduled" && !v.new_starts_at) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Pick the new date and time.",
        path: ["new_starts_at"],
      });
    }
  });

/**
 * Bulk-create a term's worth of classes. The browser expands the weekly pattern
 * into concrete local datetimes (so daylight-saving shifts land on the right
 * wall-clock time) and sends the finished list; the server only validates and
 * inserts.
 */
export const classSessionBulkSchema = z.object({
  sessions: z
    .array(
      z.object({
        title,
        topic,
        starts_at: startsAt,
        duration_minutes: durationMinutes,
        meet_url: meetUrl.optional(),
      })
    )
    .min(1, "Nothing to add.")
    .max(60, "Add at most 60 classes at a time."),
});

/** Portal-level class defaults, edited from the schedule panel. */
export const classSettingsSchema = z.object({
  default_meet_url: meetUrl.or(z.literal("")).optional(),
  class_join_lead_minutes: z
    .number()
    .int()
    .min(0, "Can't be negative.")
    .max(120, "Two hours early is plenty.")
    .optional(),
  class_timezone: z.string().trim().max(60).or(z.literal("")).optional(),
});

export const classSessionIdSchema = z.object({ id: uuid });

export type ClassSessionCreateInput = z.infer<typeof classSessionCreateSchema>;
export type ClassSessionUpdateInput = z.infer<typeof classSessionUpdateSchema>;
export type ClassSessionStatusInput = z.infer<typeof classSessionStatusSchema>;
export type ClassSessionBulkInput = z.infer<typeof classSessionBulkSchema>;
