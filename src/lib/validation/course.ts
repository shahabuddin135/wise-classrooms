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
