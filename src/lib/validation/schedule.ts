import { z } from "zod";
import { isValidTimeZone } from "@/lib/datetime";
import { MAX_OCCURRENCES, WEEKDAYS } from "@/lib/schedule/recurrence";

/** Meeting links are opened by every student, so only https is accepted. */
const meetUrl = z
  .string()
  .trim()
  .max(500)
  .url("Enter a valid meeting link.")
  .refine((u) => /^https:\/\//i.test(u), "Meeting links must start with https://");

const timeZone = z.string().trim().refine(isValidTimeZone, "Pick a time zone.");
const title = z.string().trim().min(1, "Add a title.").max(140);
const reason = z.string().trim().min(1, "Say why, so students know.").max(300);

export const classCreateSchema = z.object({
  title,
  topic: z.string().trim().max(300).optional(),
  starts_at: z.string().datetime({ offset: true, message: "Pick a date and time." }),
  duration_minutes: z.number().int().min(5).max(600),
  meet_url: meetUrl.nullable().optional(),
  is_published: z.boolean().default(true),
});

export const classUpdateSchema = classCreateSchema.partial().extend({
  /** Required by the action when the start time changes. */
  reason: reason.optional(),
});

export const classCancelSchema = z.object({ reason });

export const seriesCreateSchema = z
  .object({
    title_prefix: z.string().trim().min(1, "Add a name, like “Class”.").max(80),
    freq: z.enum(["WEEKLY", "DAILY"]).default("WEEKLY"),
    days: z.array(z.enum(WEEKDAYS)).max(7).default([]),
    interval: z.number().int().min(1).max(8).default(1),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a start date."),
    start_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Pick a start time."),
    until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    count: z.number().int().min(1).max(MAX_OCCURRENCES).nullable().optional(),
    duration_minutes: z.number().int().min(5).max(600),
    timezone: timeZone,
    meet_url: meetUrl.nullable().optional(),
    is_published: z.boolean().default(true),
  })
  .refine((v) => v.freq !== "WEEKLY" || v.days.length > 0, { message: "Pick at least one day.", path: ["days"] })
  .refine((v) => !!v.until !== !!v.count, { message: "Choose an end date or a number of classes.", path: ["until"] });

export const scheduleSettingsSchema = z.object({
  timezone: timeZone.nullable(),
  join_lead_minutes: z.number().int().min(0).max(120),
  default_meet_url: meetUrl.nullable(),
  /**
   * Changing the zone: move the classes already scheduled so each keeps its
   * clock time (8:00 pm stays 8:00 pm). Off by default — the safe reading of a
   * zone change is that the instants were always right.
   */
  retime_existing: z.boolean().default(false),
  /** The zone those times were entered in, i.e. the form's zone before the change. */
  retime_from: timeZone.nullable().optional(),
});

export type SeriesInput = z.infer<typeof seriesCreateSchema>;
