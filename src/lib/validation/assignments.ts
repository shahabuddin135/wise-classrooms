import { z } from "zod";
import { httpUrl, uuid } from "./common";
import { DEFAULT_ALLOWED_EXTS, SUPPORTED_EXTS } from "@/lib/files/kinds";

const title = z.string().trim().min(1, "Add a title.").max(160);

export const submissionConfigSchema = z.object({
  types: z.array(z.enum(["text", "url", "file"])).min(1).default(["text"]),
  max_files: z.number().int().min(0).max(10).default(3),
  // Narrowed to kinds the server can inspect; anything else is dropped, not stored.
  allowed_ext: z
    .array(z.string().trim().toLowerCase())
    .max(40)
    .transform((list) => Array.from(new Set(list.filter((e) => SUPPORTED_EXTS.includes(e)))))
    .default([...DEFAULT_ALLOWED_EXTS]),
  max_bytes: z.number().int().min(1).max(26214400).default(26214400),
});

export const assignmentCreateSchema = z.object({
  title,
  summary: z.string().trim().max(300).optional(),
  instructions: z.string().trim().max(20000).optional(),
  due_at: z.string().datetime().optional(),
  points: z.number().int().min(0).max(1000).optional(),
  xp_reward: z.number().int().min(0).max(10000).default(0),
  submission_config: submissionConfigSchema.optional(),
  late_policy: z.enum(["block", "allow", "allow_marked"]).default("allow_marked"),
  resubmission_policy: z
    .enum(["disallow", "until_due", "until_approved", "always"])
    .default("until_approved"),
  early_deadline_at: z.string().datetime().optional(),
  status: z.enum(["draft", "published"]).default("draft"),
  /** The class this belongs to; null = portal-wide. The DB rejects another portal's class. */
  class_session_id: uuid.nullable().optional(),
});
/** An update may also clear a date: null means "no due date" (the column is nullable). */
export const assignmentUpdateSchema = assignmentCreateSchema.partial().extend({
  due_at: z.string().datetime().nullable().optional(),
  early_deadline_at: z.string().datetime().nullable().optional(),
});

export const attachmentCreateSchema = z
  .object({
    type: z.enum(["file", "link"]),
    title: z.string().trim().max(160).optional(),
    url: httpUrl.optional(),
    storage_path: z.string().trim().optional(),
  })
  .refine((v) => (v.type === "link" ? !!v.url : !!v.storage_path), {
    message: "Provide the attachment source.",
    path: ["url"],
  });

// ---- Submissions ----
export const uploadTargetSchema = z.object({
  assignment_id: uuid,
  files: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(200),
        size_bytes: z.number().int().min(1),
        mime: z.string().trim().max(160),
      })
    )
    .min(1)
    .max(10),
});

export const submitSchema = z
  .object({
    assignment_id: uuid,
    text: z.string().trim().max(20000).optional(),
    url: httpUrl.optional(),
    files: z
      .array(
        z.object({
          storage_path: z.string().trim().min(1),
          original_name: z.string().trim().min(1).max(200),
          mime_type: z.string().trim().max(160),
          size_bytes: z.number().int().min(1),
        })
      )
      .max(10)
      .optional(),
    /** Files from the student's latest version to carry into this one. */
    keep_file_ids: z.array(uuid).max(10).optional(),
  })
  .refine((v) => !!v.text || !!v.url || (v.files?.length ?? 0) > 0 || (v.keep_file_ids?.length ?? 0) > 0, {
    message: "Add a response before submitting.",
    path: ["text"],
  });

export const reviewSchema = z
  .object({
    submission_id: uuid,
    decision: z.enum(["comment", "approve", "request_changes", "reject"]),
    message: z.string().trim().min(1, "Add a note.").max(5000),
    bonus_xp: z.number().int().min(1).max(25).optional(),
    bonus_reason: z.string().trim().max(500).optional(),
  })
  .refine((v) => (v.bonus_xp ? !!v.bonus_reason : true), {
    message: "A reason is required for bonus XP.",
    path: ["bonus_reason"],
  });
