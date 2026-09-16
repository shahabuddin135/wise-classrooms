import { z } from "zod";
import { IMPORT_LIMITS } from "@/lib/course/import-markdown";
import { uuid } from "./common";

const outcomes = z.array(z.string().trim().min(1).max(300)).max(IMPORT_LIMITS.maxOutcomes);

export const moduleCreateSchema = z.object({
  title: z.string().trim().min(1, "Add a title.").max(IMPORT_LIMITS.maxTitle),
  summary: z.string().trim().max(IMPORT_LIMITS.maxSummary).nullable().optional(),
  body_md: z.string().max(IMPORT_LIMITS.maxBody).default(""),
  outcomes: outcomes.default([]),
  is_published: z.boolean().default(true),
});

export const moduleUpdateSchema = moduleCreateSchema.partial();

export const courseImportSchema = z.object({
  markdown: z.string().min(1, "Paste or upload an outline.").max(IMPORT_LIMITS.maxChars),
  mode: z.enum(["append", "replace"]),
  /** Also use the outline's introduction as the course introduction. */
  set_intro: z.boolean().default(true),
});

export const courseIntroSchema = z.object({
  intro_md: z.string().max(IMPORT_LIMITS.maxIntro).nullable(),
});

export const moduleClassesSchema = z.object({
  class_ids: z.array(uuid).max(200),
});

export const moduleOrderSchema = z.object({
  ids: z.array(uuid).min(1).max(IMPORT_LIMITS.maxModules * 2),
});

// ---------------------------------------------------------------------------
// Lessons and quizzes (0026)
// ---------------------------------------------------------------------------

export const LESSON_LIMITS = { title: 200, summary: 600, body: 60_000, practice: 20_000, urdu: 20_000 };

export const lessonUpdateSchema = z.object({
  title: z.string().trim().min(1, "Add a title.").max(LESSON_LIMITS.title).optional(),
  summary: z.string().trim().max(LESSON_LIMITS.summary).nullable().optional(),
  body_md: z.string().max(LESSON_LIMITS.body).optional(),
  practice_md: z.string().max(LESSON_LIMITS.practice).nullable().optional(),
  urdu_md: z.string().max(LESSON_LIMITS.urdu).nullable().optional(),
  estimated_minutes: z.number().int().min(1).max(600).nullable().optional(),
  is_published: z.boolean().optional(),
});

/**
 * A quiz answer sheet: { "<question id>": ["<option id>", ...] }.
 *
 * Only the shape is checked here. Which options exist, and which are right, is
 * the database's business: submit_quiz() ignores anything it doesn't recognise.
 */
export const quizAnswersSchema = z
  .record(uuid, z.array(z.string().trim().min(1).max(40)).max(6))
  .refine((a) => Object.keys(a).length <= 50, "That's too many answers.");
