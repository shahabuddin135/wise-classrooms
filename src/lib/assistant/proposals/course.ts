import "server-only";
import { z } from "zod";
import { createModuleAction, deleteModuleAction, setModuleClassesAction, updateCourseIntroAction, updateModuleAction } from "@/lib/actions/course";
import { setQuizPublishedAction, updateLessonAction } from "@/lib/actions/lessons";
import { courseIntroSchema, lessonUpdateSchema, moduleCreateSchema, moduleUpdateSchema } from "@/lib/validation";
import { createClient } from "@/lib/supabase/server";
import type { ToolContext } from "../tool-types";
import { dropEmpty, firstIssue, q, realLookups, type Lookups } from "./helpers";
import { refuse, type Outcome, type Prepared, type ProposalDetail, type ProposalTool, type Refusal } from "./types";
import type { ProposalPayload } from "./token";

/**
 * propose_course_module and propose_lesson: the course outline and its lessons.
 *
 * Lessons are edited, never created, and quiz questions are never written from
 * a chat: the curriculum import owns both, so a quiz's answer key only ever
 * comes from the course files. A lesson rewrite can be long, so the card shows
 * its size and first lines, and the text that runs is exactly the proposed text.
 */

export type ModuleRow = { id: string; title: string; summary: string | null; body_md: string; outcomes: string[]; is_published: boolean };
export type LessonRow = { id: string; title: string; summary: string | null; body_md: string; practice_md: string | null; urdu_md: string | null; estimated_minutes: number | null; is_published: boolean };

export type CourseLookups = Lookups & {
  findModule(ctx: ToolContext, id: string): Promise<ModuleRow | null>;
  /** Classes linked to a module now, and, for a set of classes, which module each is in. */
  moduleClasses(ctx: ToolContext, moduleId: string): Promise<{ id: string; title: string }[]>;
  classModules(ctx: ToolContext, classIds: string[]): Promise<{ id: string; title: string; module_id: string | null }[]>;
  findLesson(ctx: ToolContext, id: string): Promise<LessonRow | null>;
  lessonQuiz(ctx: ToolContext, lessonId: string): Promise<{ id: string; is_published: boolean } | null>;
};

const isUuid = (s: string) => z.string().uuid().safeParse(s).success;

export const realCourseLookups: CourseLookups = {
  ...realLookups,
  async findModule(ctx, id) {
    if (!isUuid(id)) return null;
    const supabase = await createClient();
    const { data } = await supabase.from("course_modules").select("id, title, summary, body_md, outcomes, is_published").eq("portal_id", ctx.portalId).eq("id", id).maybeSingle<ModuleRow>();
    return data ?? null;
  },
  async moduleClasses(ctx, moduleId) {
    const supabase = await createClient();
    const { data } = await supabase.from("class_sessions").select("id, title").eq("portal_id", ctx.portalId).eq("module_id", moduleId).limit(200).returns<{ id: string; title: string }[]>();
    return data ?? [];
  },
  async classModules(ctx, classIds) {
    const ids = classIds.filter(isUuid);
    if (!ids.length) return [];
    const supabase = await createClient();
    const { data } = await supabase.from("class_sessions").select("id, title, module_id").eq("portal_id", ctx.portalId).in("id", ids).returns<{ id: string; title: string; module_id: string | null }[]>();
    return data ?? [];
  },
  async findLesson(ctx, id) {
    if (!isUuid(id)) return null;
    const supabase = await createClient();
    const { data } = await supabase
      .from("course_lessons")
      .select("id, title, summary, body_md, practice_md, urdu_md, estimated_minutes, is_published")
      .eq("portal_id", ctx.portalId)
      .eq("id", id)
      .maybeSingle<LessonRow>();
    return data ?? null;
  },
  async lessonQuiz(ctx, lessonId) {
    const supabase = await createClient();
    const { data } = await supabase.from("course_quizzes").select("id, is_published").eq("portal_id", ctx.portalId).eq("lesson_id", lessonId).maybeSingle<{ id: string; is_published: boolean }>();
    return data ?? null;
  },
};

const firstLine = (s: string) => s.split("\n").find((l) => l.trim())?.trim().slice(0, 100) ?? "";
const size = (s: string) => `${s.length.toLocaleString("en-GB")} characters`;

// ---------------------------------------------------------------------------
// propose_course_module
// ---------------------------------------------------------------------------

const MOD_OPS = ["create", "update", "delete", "link_classes", "set_intro"] as const;
const modSchema = z.preprocess(
  dropEmpty,
  z.object({
    op: z.enum(MOD_OPS),
    module_id: z.string().trim().optional(),
    title: z.string().trim().min(1).max(200).optional(),
    summary: z.string().trim().max(600).optional(),
    body: z.string().max(20000).optional(),
    outcomes: z.array(z.string().trim().min(1).max(300)).max(20).optional(),
    class_ids: z.array(z.string().trim()).max(200).optional(),
    mode: z.enum(["add", "replace"]).optional(),
    intro: z.string().max(10000).optional(),
    publish: z.boolean().optional(),
  })
);

/**
 * The new text of each rewritten field, for the card's "read it in full". A
 * summary short enough to fit on its summary line is left out.
 */
function textDetails(patch: Record<string, unknown>, labels: Record<string, string>): ProposalDetail[] {
  return Object.entries(labels).flatMap(([field, label]) => {
    const text = patch[field];
    if (typeof text !== "string" || !text) return [];
    if (field === "summary" && text.length <= 100) return [];
    return [{ label, text }];
  });
}

async function prepareModule(ctx: ToolContext, raw: unknown, lookups: CourseLookups): Promise<Prepared | Refusal> {
  const parsed = modSchema.safeParse(raw);
  if (!parsed.success) return refuse(firstIssue(parsed.error));
  const i = parsed.data;

  if (i.op === "set_intro") {
    if (i.intro === undefined) return refuse("intro is required: the course introduction text.");
    const v = courseIntroSchema.safeParse({ intro_md: i.intro });
    if (!v.success) return refuse(firstIssue(v.error));
    return { op: "set_intro", input: v.data, title: "Rewrite the course introduction", summary: [`Introduction: ${size(i.intro)}, starting ${q(firstLine(i.intro))}`], warnings: [], notifies: "none", targets: [{ kind: "module", id: null, title: "Course introduction" }], ...(v.data.intro_md ? { details: [{ label: "Introduction", text: v.data.intro_md }] } : {}) };
  }
  if (i.op === "create") {
    if (!i.title) return refuse("A module needs a title.");
    const v = moduleCreateSchema.safeParse({ title: i.title, summary: i.summary, body_md: i.body, outcomes: i.outcomes, is_published: i.publish ?? true });
    if (!v.success) return refuse(firstIssue(v.error));
    const m = v.data;
    return {
      op: "create",
      input: m as unknown as Record<string, unknown>,
      title: `Add module ${q(m.title)}`,
      summary: [`Module: ${q(m.title)}`, ...(m.summary ? [`Summary: ${m.summary}`] : []), `Outcomes: ${m.outcomes.length}`, m.is_published ? "Students can see it" : "Hidden from students"],
      warnings: [],
      notifies: "none",
      targets: [{ kind: "module", id: null, title: m.title }],
    };
  }

  if (!i.module_id) return refuse("module_id is required.", "Use get_course_outline to find it.");
  const mod = await lookups.findModule(ctx, i.module_id);
  if (!mod) return refuse("That module isn't in this classroom.", "Use get_course_outline to find it.");
  const target = [{ kind: "module", id: mod.id, title: mod.title }];

  if (i.op === "update") {
    const patch: Record<string, unknown> = {};
    const lines: string[] = [];
    if (i.title && i.title !== mod.title) (patch.title = i.title), lines.push(`Title: ${q(mod.title)} → ${q(i.title)}`);
    if (i.summary !== undefined && i.summary !== (mod.summary ?? "")) (patch.summary = i.summary), lines.push(`Summary: ${q(i.summary.slice(0, 100))}`);
    if (i.body !== undefined && i.body !== mod.body_md) (patch.body_md = i.body), lines.push(`Description: rewritten (${size(i.body)})`);
    if (i.outcomes && JSON.stringify(i.outcomes) !== JSON.stringify(mod.outcomes)) (patch.outcomes = i.outcomes), lines.push(`Outcomes: ${mod.outcomes.length} → ${i.outcomes.length}`);
    if (i.publish !== undefined && i.publish !== mod.is_published) (patch.is_published = i.publish), lines.push(i.publish ? "Students can now see it" : "Hidden from students");
    if (lines.length === 0) return refuse(`Nothing to change: ${q(mod.title)} already looks like that.`);
    const v = moduleUpdateSchema.safeParse(patch);
    if (!v.success) return refuse(firstIssue(v.error));
    return { op: "update", input: { module_id: mod.id, patch: v.data }, title: `Change module ${q(mod.title)}`, summary: lines, warnings: [], notifies: "none", targets: target, details: textDetails(v.data, { summary: "Summary", body_md: "Description" }) };
  }

  if (i.op === "delete") {
    const linked = await lookups.moduleClasses(ctx, mod.id);
    return {
      op: "delete",
      input: { module_id: mod.id },
      title: `Delete module ${q(mod.title)}`,
      summary: [`Deletes the module ${q(mod.title)}.`, linked.length ? `Its ${linked.length} class${linked.length === 1 ? "" : "es"} stay on the schedule, just no longer in a module.` : "No classes are linked to it."],
      warnings: [],
      notifies: "none",
      targets: target,
    };
  }

  // link_classes
  if (!i.class_ids?.length && i.mode !== "replace") return refuse("class_ids is required: the classes to put in this module.", "Use list_classes for their ids.");
  const wanted = i.class_ids ?? [];
  const found = await lookups.classModules(ctx, wanted);
  const missing = wanted.filter((id) => !found.some((f) => f.id === id));
  if (missing.length) return refuse(`Not classes in this classroom: ${missing.join(", ")}.`, "Use list_classes for the ids.");
  const current = await lookups.moduleClasses(ctx, mod.id);
  const mode = i.mode ?? "add";
  const finalIds = mode === "replace" ? wanted : [...new Set([...current.map((c) => c.id), ...wanted])];
  const added = found.filter((f) => !current.some((c) => c.id === f.id));
  const removed = current.filter((c) => !finalIds.includes(c.id));
  if (!added.length && !removed.length) return refuse(`Those classes are already exactly the ones in ${q(mod.title)}.`);
  const fromOther = added.filter((f) => f.module_id && f.module_id !== mod.id);
  const summary = [
    ...(added.length ? [`Joining ${q(mod.title)}: ${added.map((a) => a.title).join(", ")}`] : []),
    ...(removed.length ? [`Leaving it: ${removed.map((r) => r.title).join(", ")}`] : []),
    `Classes in the module afterwards: ${finalIds.length}`,
  ];
  return {
    op: "link_classes",
    input: { module_id: mod.id, class_ids: finalIds },
    title: `Set the classes of ${q(mod.title)}`,
    summary,
    warnings: fromOther.length ? [`Taken from another module: ${fromOther.map((f) => f.title).join(", ")}.`] : [],
    notifies: "none",
    targets: target,
  };
}

async function executeModule(payload: ProposalPayload): Promise<Outcome> {
  const portal = payload.portal_id;
  const course = [{ label: "Course", href: `/p/${payload.slug}/course` }];
  const title = payload.targets[0]?.title ?? "the module";
  const input = payload.input as { module_id?: string; patch?: unknown; class_ids?: string[] };
  const done = (r: { ok: boolean; message?: string; fieldErrors?: Record<string, string[]> }, message: string): Outcome =>
    r.ok ? { ok: true, message, links: course } : { ok: false, message: r.message ?? "That didn't work.", fieldErrors: r.fieldErrors };
  switch (payload.op) {
    case "create":
      return done(await createModuleAction(portal, payload.input), `Added module ${q(title)}.`);
    case "update":
      return done(await updateModuleAction(portal, input.module_id!, input.patch), `Updated ${q(title)}.`);
    case "delete":
      return done(await deleteModuleAction(portal, input.module_id!), `Deleted module ${q(title)}.`);
    case "link_classes":
      return done(await setModuleClassesAction(portal, input.module_id!, { class_ids: input.class_ids }), `Updated the classes of ${q(title)}.`);
    case "set_intro":
      return done(await updateCourseIntroAction(portal, payload.input), "Updated the course introduction.");
    default:
      return { ok: false, message: "That change isn't available." };
  }
}

export function courseModuleTool(lookups: CourseLookups = realCourseLookups): ProposalTool {
  return {
    kind: "module",
    definition: {
      name: "propose_course_module",
      description: "Propose a course outline change: create, update or delete a module, link_classes (add or replace its classes), or set_intro.",
      input_schema: {
        type: "object",
        properties: {
          op: { type: "string", enum: [...MOD_OPS] },
          module_id: { type: "string" },
          title: { type: "string" },
          summary: { type: "string" },
          body: { type: "string", description: "Markdown" },
          outcomes: { type: "array", items: { type: "string" } },
          class_ids: { type: "array", items: { type: "string" } },
          mode: { type: "string", enum: ["add", "replace"], description: "link_classes; default add" },
          intro: { type: "string", description: "Markdown" },
          publish: { type: "boolean" },
        },
        required: ["op"],
        additionalProperties: false,
      },
    },
    label: () => "Drafted a course outline change",
    prepare: (ctx, raw) => prepareModule(ctx, raw, lookups),
    execute: executeModule,
  };
}

// ---------------------------------------------------------------------------
// propose_lesson
// ---------------------------------------------------------------------------

const LESSON_OPS = ["update", "publish", "unpublish", "show_quiz", "hide_quiz"] as const;
const lessonSchema = z.preprocess(
  dropEmpty,
  z.object({
    op: z.enum(LESSON_OPS),
    lesson_id: z.string().trim().optional(),
    title: z.string().trim().min(1).max(200).optional(),
    summary: z.string().trim().max(600).optional(),
    body: z.string().max(60000).optional(),
    practice: z.string().max(20000).optional(),
    urdu: z.string().max(20000).optional(),
    minutes: z.coerce.number().int().min(1).max(600).optional(),
  })
);

async function prepareLesson(ctx: ToolContext, raw: unknown, lookups: CourseLookups): Promise<Prepared | Refusal> {
  const parsed = lessonSchema.safeParse(raw);
  if (!parsed.success) return refuse(firstIssue(parsed.error));
  const i = parsed.data;
  if (!i.lesson_id) return refuse("lesson_id is required.", "Use list_lessons to find it.");
  const l = await lookups.findLesson(ctx, i.lesson_id);
  if (!l) return refuse("That lesson isn't in this classroom.", "Use list_lessons to find it.");
  const target = [{ kind: "lesson", id: l.id, title: l.title }];

  if (i.op === "show_quiz" || i.op === "hide_quiz") {
    const quiz = await lookups.lessonQuiz(ctx, l.id);
    if (!quiz) return refuse(`${q(l.title)} has no quiz.`);
    const show = i.op === "show_quiz";
    if (quiz.is_published === show) return refuse(`Its quiz is already ${show ? "shown" : "hidden"}.`);
    return { op: i.op, input: { lesson_id: l.id, quiz_id: quiz.id, published: show }, title: `${show ? "Show" : "Hide"} the quiz on ${q(l.title)}`, summary: [show ? "Students can take it and earn its XP." : "Students can't take it until you show it again. Past attempts are kept."], warnings: [], notifies: "none", targets: target };
  }
  if (i.op === "publish" || i.op === "unpublish") {
    const on = i.op === "publish";
    if (l.is_published === on) return refuse(`${q(l.title)} is already ${on ? "visible to students" : "hidden"}.`);
    return { op: i.op, input: { lesson_id: l.id, patch: { is_published: on } }, title: `${on ? "Publish" : "Hide"} ${q(l.title)}`, summary: [on ? "Students can read it." : "Only teachers can see it."], warnings: [], notifies: "none", targets: target };
  }

  // update
  const patch: Record<string, unknown> = {};
  const lines: string[] = [];
  const texts: string[] = [];
  if (i.title && i.title !== l.title) (patch.title = i.title), lines.push(`Title: ${q(l.title)} → ${q(i.title)}`);
  if (i.summary !== undefined && i.summary !== (l.summary ?? "")) (patch.summary = i.summary), lines.push(`Summary: ${q(i.summary.slice(0, 100))}`);
  if (i.body !== undefined && i.body !== l.body_md) (patch.body_md = i.body), texts.push(i.body), lines.push(`Lesson text: ${size(l.body_md)} → ${size(i.body)}, starting ${q(firstLine(i.body))}`);
  if (i.practice !== undefined && i.practice !== (l.practice_md ?? "")) (patch.practice_md = i.practice), texts.push(i.practice), lines.push(`Practice task: rewritten (${size(i.practice)})`);
  if (i.urdu !== undefined && i.urdu !== (l.urdu_md ?? "")) (patch.urdu_md = i.urdu), lines.push(`Urdu recap: rewritten (${size(i.urdu)})`);
  if (i.minutes !== undefined && i.minutes !== l.estimated_minutes) (patch.estimated_minutes = i.minutes), lines.push(`Minutes: ${l.estimated_minutes ?? "none"} → ${i.minutes}`);
  if (lines.length === 0) return refuse(`Nothing to change: ${q(l.title)} already says that.`);
  const v = lessonUpdateSchema.safeParse(patch);
  if (!v.success) return refuse(firstIssue(v.error));

  // The course's own writing rules, checked on the proposed text.
  const warnings: string[] = [];
  if (texts.some((t) => t.includes("—")) || String(patch.summary ?? "").includes("—")) warnings.push("The new text uses em dashes, which the course writing style avoids.");
  if (typeof patch.urdu_md === "string" && patch.urdu_md && !/[؀-ۿ]/.test(patch.urdu_md)) warnings.push("The Urdu recap isn't in Urdu script.");
  if (l.is_published && patch.body_md !== undefined) warnings.push("Students reading this lesson see the new text straight away.");
  return { op: "update", input: { lesson_id: l.id, patch: v.data }, title: `Edit lesson ${q(l.title)}`, summary: lines, warnings, notifies: "none", targets: target, details: textDetails(v.data, { summary: "Summary", body_md: "Lesson text", practice_md: "Practice task", urdu_md: "Urdu recap" }) };
}

async function executeLesson(payload: ProposalPayload): Promise<Outcome> {
  const input = payload.input as { lesson_id: string; quiz_id?: string; published?: boolean; patch?: unknown };
  const page = [{ label: "Open the lesson", href: `/p/${payload.slug}/course/${input.lesson_id}` }];
  const title = payload.targets[0]?.title ?? "the lesson";
  if (payload.op === "show_quiz" || payload.op === "hide_quiz") {
    const r = await setQuizPublishedAction(payload.portal_id, input.quiz_id!, !!input.published);
    return r.ok ? { ok: true, message: input.published ? `The quiz on ${q(title)} is showing.` : `The quiz on ${q(title)} is hidden.`, links: page } : { ok: false, message: r.message };
  }
  const r = await updateLessonAction(payload.portal_id, input.lesson_id, input.patch);
  return r.ok ? { ok: true, message: `Updated ${q(title)}.`, links: page } : { ok: false, message: r.message, fieldErrors: r.fieldErrors };
}

export function lessonTool(lookups: CourseLookups = realCourseLookups): ProposalTool {
  return {
    kind: "lesson",
    definition: {
      name: "propose_lesson",
      description:
        "Propose a lesson change: update its text, practice, Urdu recap or minutes; publish/unpublish; show_quiz/hide_quiz. Write plain English, short sentences, no em dashes; Urdu in Urdu script.",
      input_schema: {
        type: "object",
        properties: {
          op: { type: "string", enum: [...LESSON_OPS] },
          lesson_id: { type: "string" },
          title: { type: "string" },
          summary: { type: "string" },
          body: { type: "string", description: "The whole lesson, Markdown" },
          practice: { type: "string" },
          urdu: { type: "string" },
          minutes: { type: "integer" },
        },
        required: ["op", "lesson_id"],
        additionalProperties: false,
      },
    },
    label: () => "Drafted a lesson change",
    prepare: (ctx, raw) => prepareLesson(ctx, raw, lookups),
    execute: executeLesson,
  };
}
