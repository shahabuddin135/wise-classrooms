import "server-only";
import { jsonSchema, tool, type JSONSchema7, type ToolSet } from "ai";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { searchPortal } from "@/lib/data/search";
import { getCourse } from "@/lib/data/course";
import { getSchedule, toSessionViews } from "@/lib/data/schedule";
import { getAssignmentDetail, listAssignments } from "@/lib/data/assignments";
import { pageAnnouncements } from "@/lib/data/content";
import { getProgress, getUserBadges } from "@/lib/data/gamification";
import { annotateSchedule, wasMoved } from "@/lib/class-schedule";
import { formatInZone } from "@/lib/datetime";
import { effectiveExts } from "@/lib/files/kinds";

/**
 * What the course assistant can look up.
 *
 * Every tool is READ-ONLY and runs as the person asking, through the same RLS
 * as the pages: a student's assistant can't see a draft, another classroom, or
 * anyone else's submissions, because the student couldn't. Tools also pin every
 * query to this classroom, and validate ids before using them.
 *
 * This is also the knowledge pipeline: there is no separate copy of the course
 * to go stale. Search reads the trigger-maintained index (0024), everything else
 * reads the live tables, so a class or assignment added a minute ago is already
 * something the assistant can find.
 */

export type ToolContext = {
  portalId: string;
  slug: string;
  role: "owner" | "admin" | "student";
  timeZone: string;
};

const MAX_TEXT = 4000;
const clip = (s: string | null | undefined, n = MAX_TEXT) => {
  const t = (s ?? "").trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
};
const uuid = z.string().uuid();

/**
 * A tool as every provider understands it: a name, a description and a JSON
 * Schema for its input. Gemini, Groq and Claude each take this shape through
 * the AI SDK, so the classroom's tools are written once.
 */
type ToolSpec = {
  name: string;
  description: string;
  input_schema: JSONSchema7 & { type: "object"; additionalProperties: false };
};

type ToolDef = {
  definition: ToolSpec;
  run: (input: unknown, ctx: ToolContext) => Promise<unknown>;
  /** A short, human label for the UI while it runs. */
  label: (input: Record<string, unknown>) => string;
  /**
   * Opens one item rather than listing many. These are the ones a model will
   * happily call on every row of a list it just read, so they share a budget.
   */
  detail?: true;
};

const when = (iso: string | null | undefined, ctx: ToolContext) => (iso ? formatInZone(iso, ctx.timeZone, "full") : null);
const link = (ctx: ToolContext, path: string) => `/p/${ctx.slug}/${path}`;

const TOOLS: ToolDef[] = [
  {
    definition: {
      name: "search_course",
      description:
        "Full-text search across this classroom's classes, assignments, announcements, resources, media and course outline modules. Use it to find material by topic or keyword before answering questions about course content. Returns titles, snippets and links.",
      input_schema: {
        type: "object",
        properties: { query: { type: "string", description: "Words to search for, e.g. 'python dictionaries'." } },
        required: ["query"],
        additionalProperties: false,
      },
    },
    label: (i) => `Searched the course for “${String(i.query ?? "").slice(0, 60)}”`,
    run: async (input, ctx) => {
      const { query } = z.object({ query: z.string().min(1).max(100) }).parse(input);
      const results = await searchPortal(ctx.portalId, ctx.slug, query, 12);
      return results.map((r) => ({
        kind: r.kind,
        title: r.title,
        class: r.classTitle,
        when: when(r.startsAt, ctx),
        snippet: r.snippet.replace(/[⟦⟧]/g, "").replace(/\s+/g, " ").slice(0, 300),
        link: r.href,
      }));
    },
  },
  {
    definition: {
      name: "get_course_outline",
      description: "The course outline: introduction, and each module with its summary, learning outcomes and the classes that teach it.",
      input_schema: { type: "object", properties: {}, additionalProperties: false },
    },
    label: () => "Read the course outline",
    run: async (_input, ctx) => {
      const course = await getCourse(ctx.portalId);
      if (!course.available || course.modules.length === 0) return { available: false, note: "No course outline has been published yet." };
      return {
        introduction: clip(course.intro, 2000),
        modules: course.modules.map((m, i) => ({
          number: i + 1,
          title: m.title,
          summary: m.summary,
          outcomes: m.outcomes,
          classes: course.classes.filter((c) => c.module_id === m.id).map((c) => ({ title: c.title, when: when(c.starts_at, ctx), link: link(ctx, `classes/${c.id}`) })),
          link: link(ctx, `course#module-${m.id}`),
        })),
      };
    },
  },
  {
    definition: {
      name: "list_classes",
      description: "The class schedule: upcoming or past classes with dates (in the classroom's time zone), topics, and whether a class was moved or cancelled and why.",
      input_schema: {
        type: "object",
        properties: {
          which: { type: "string", enum: ["upcoming", "past", "all"], description: "Which classes to list." },
        },
        required: ["which"],
        additionalProperties: false,
      },
    },
    label: (i) => `Checked ${i.which === "past" ? "past" : i.which === "all" ? "all" : "upcoming"} classes`,
    run: async (input, ctx) => {
      const { which } = z.object({ which: z.enum(["upcoming", "past", "all"]) }).parse(input);
      const schedule = await getSchedule(ctx.portalId);
      const now = Date.now();
      let rows = annotateSchedule(toSessionViews(schedule.sessions, schedule.settings), now);
      if (which !== "all") rows = rows.filter((s) => (s.phase === "done" || (s.phase === "cancelled" && Date.parse(s.starts_at) < now)) === (which === "past"));
      if (which === "past") rows.reverse();
      return rows.slice(0, 25).map((s) => ({
        number: s.index,
        title: s.title,
        topic: s.topic,
        when: when(s.starts_at, ctx),
        status: s.phase,
        moved_from: wasMoved(s) ? when(s.moved_from, ctx) : null,
        reason: s.phase === "cancelled" || wasMoved(s) ? s.status_reason : null,
        link: link(ctx, `classes/${s.id}`),
      }));
    },
  },
  {
    definition: {
      name: "get_class",
      description:
        "One class in detail: its date, topic, meeting status, and the assignments, resources and recordings attached to it. For one class the person asked about. To say anything about several classes, use list_classes, which already returns every class's title, topic, date, status and link; do not call this once per class to survey them.",
      input_schema: {
        type: "object",
        properties: { class_id: { type: "string", description: "The class id, taken from a link like /p/…/classes/{id}." } },
        required: ["class_id"],
        additionalProperties: false,
      },
    },
    label: () => "Opened a class",
    detail: true,
    run: async (input, ctx) => {
      const { class_id } = z.object({ class_id: uuid }).parse(input);
      const supabase = await createClient();
      const [{ data: session }, assignments, resources, media] = await Promise.all([
        supabase.from("class_sessions").select("id, title, topic, starts_at, duration_minutes, status, status_reason").eq("portal_id", ctx.portalId).eq("id", class_id).maybeSingle(),
        supabase.from("assignments").select("id, title, summary, due_at, status").eq("portal_id", ctx.portalId).eq("class_session_id", class_id),
        supabase.from("resources").select("id, title, description").eq("portal_id", ctx.portalId).eq("class_session_id", class_id),
        supabase.from("media_items").select("id, title, caption").eq("portal_id", ctx.portalId).eq("class_session_id", class_id),
      ]);
      if (!session) return { found: false };
      return {
        title: session.title,
        topic: session.topic,
        when: when(session.starts_at, ctx),
        duration_minutes: session.duration_minutes,
        status: session.status,
        reason: session.status_reason,
        assignments: (assignments.data ?? []).map((a) => ({ title: a.title, summary: a.summary, due: when(a.due_at, ctx), link: link(ctx, `a/${a.id}`) })),
        resources: (resources.data ?? []).map((r) => ({ title: r.title, description: clip(r.description, 300) })),
        media: (media.data ?? []).map((m) => ({ title: m.title, caption: clip(m.caption, 300) })),
        link: link(ctx, `classes/${session.id}`),
      };
    },
  },
  {
    definition: {
      name: "list_assignments",
      description:
        "Assignments in this classroom with due dates, rewards and — for a student — their own submission status (not started, submitted, needs changes, approved, rejected).",
      input_schema: { type: "object", properties: {}, additionalProperties: false },
    },
    label: () => "Checked assignments",
    run: async (_input, ctx) => {
      const items = await listAssignments(ctx.portalId);
      return items.slice(0, 40).map(({ assignment: a, mySubmissionStatus }) => ({
        title: a.title,
        summary: a.summary,
        due: when(a.due_at, ctx),
        overdue: a.due_at ? Date.parse(a.due_at) < Date.now() : false,
        xp: a.xp_reward,
        status: a.status,
        ...(ctx.role === "student" ? { my_submission: mySubmissionStatus ?? "not started" } : {}),
        link: link(ctx, `a/${a.id}`),
      }));
    },
  },
  {
    definition: {
      name: "get_assignment",
      description:
        "One assignment in full: instructions, due date, what can be submitted (text, link, which file types), and for a student their own latest submission status and teacher feedback. For one assignment the person asked about. To say anything about several, use list_assignments, which already returns each one's title, due date and status.",
      input_schema: {
        type: "object",
        properties: { assignment_id: { type: "string", description: "The assignment id, taken from a link like /p/…/a/{id}." } },
        required: ["assignment_id"],
        additionalProperties: false,
      },
    },
    label: () => "Opened an assignment",
    detail: true,
    run: async (input, ctx) => {
      const { assignment_id } = z.object({ assignment_id: uuid }).parse(input);
      const detail = await getAssignmentDetail(ctx.portalId, assignment_id);
      if (!detail) return { found: false };
      const a = detail.assignment;
      const cfg = a.submission_config;
      return {
        title: a.title,
        summary: a.summary,
        instructions: clip(a.instructions),
        due: when(a.due_at, ctx),
        xp: a.xp_reward,
        late_policy: a.late_policy,
        resubmission_policy: a.resubmission_policy,
        can_submit: cfg.types,
        file_types: cfg.types.includes("file") ? effectiveExts(cfg.allowed_ext) : [],
        ...(ctx.role === "student" && detail.mySubmission
          ? {
              my_submission: detail.mySubmission.submission.status,
              feedback: detail.mySubmission.feedback
                .slice(0, 3)
                .map((f) => ({ decision: f.decision, message: f.message === "(no note)" ? null : clip(f.message, 800) })),
            }
          : {}),
        link: link(ctx, `a/${a.id}`),
      };
    },
  },
  {
    definition: {
      name: "list_announcements",
      description: "The latest announcements from the teachers, newest first.",
      input_schema: { type: "object", properties: {}, additionalProperties: false },
    },
    label: () => "Read announcements",
    run: async (_input, ctx) => {
      const page = await pageAnnouncements(ctx.portalId, { pageSize: 8 });
      return page.items.map((n) => ({ title: n.title, body: clip(n.body, 800), importance: n.importance, pinned: n.is_pinned, posted: when(n.created_at, ctx) }));
    },
  },
  {
    definition: {
      name: "get_my_progress",
      description: "The asking student's own XP, level and badges in this classroom.",
      input_schema: { type: "object", properties: {}, additionalProperties: false },
    },
    label: () => "Checked your progress",
    run: async (_input, ctx) => {
      if (ctx.role !== "student") return { note: "Progress is tracked for students; the person asking is a teacher." };
      const [progress, badges] = await Promise.all([getProgress(ctx.portalId), getUserBadges(ctx.portalId)]);
      return {
        xp: progress?.totalXp ?? 0,
        level: progress?.level.level ?? 1,
        xp_to_next_level: progress?.level.xpForNext ?? null,
        badges: badges.map((b) => b.name),
      };
    },
  },
];

/** The tool names, in a fixed order so a cached prompt prefix never changes. */
export const TOOL_NAMES: string[] = TOOLS.map((t) => t.definition.name);

/**
 * How many single-item lookups one question may make.
 *
 * Three covers every honest case: the class you asked about, the assignment
 * attached to it, and one more. Past that the model is walking a list it has
 * already been given, which costs the person a wait and an answer that never
 * arrives, so it is told to stop rather than served.
 */
const DETAIL_BUDGET = 3;

/**
 * The tools as the AI SDK takes them, bound to one person's request.
 *
 * `onResult` reports how many rows a lookup found. That count is all the
 * browser is told about a tool's result — enough for "12 found" under the
 * status line, without shipping the whole lookup to the client and back.
 *
 * The budget lives here rather than in the prompt because a prompt is a
 * request. A model that decides to open all 24 classes of a term does it in
 * one step, in parallel, before anything between steps could intervene; the
 * only place left to say no is inside the tool itself.
 */
export function assistantTools(
  ctx: ToolContext,
  onResult?: (toolCallId: string, found: { count: number | null; name: string | null }) => void
): ToolSet {
  const set: ToolSet = {};
  let detailsUsed = 0;
  for (const t of TOOLS) {
    set[t.definition.name] = tool({
      description: t.definition.description,
      inputSchema: jsonSchema(t.definition.input_schema),
      execute: async (input: unknown, options: { toolCallId: string }) => {
        if (t.detail && ++detailsUsed > DETAIL_BUDGET) {
          onResult?.(options.toolCallId, { count: null, name: null });
          return JSON.stringify({
            skipped: true,
            note: "You have opened enough single items for one question. Answer now from the lists you already have, and say what you could not check.",
          });
        }
        const result = await runTool(t.definition.name, input, ctx);
        onResult?.(options.toolCallId, { count: result.count, name: result.name });
        if (result.isError) throw new Error(result.content);
        return result.content;
      },
    });
  }
  return set;
}

export function toolLabel(name: string, input: unknown): string {
  const tool = TOOLS.find((t) => t.definition.name === name);
  return tool ? tool.label((input ?? {}) as Record<string, unknown>) : "Looked something up";
}

/**
 * What a finished lookup found, in the few words the browser is allowed:
 * how many rows, or the title of the one thing that was opened. "Opened a
 * class" four times over reads like a stutter; naming each one reads like work.
 */
export type ToolOutcome = { content: string; isError: boolean; count: number | null; name: string | null };

/** The title of a single-item result, if it has one. Never a list, never an id. */
function titleOf(result: unknown): string | null {
  if (!result || typeof result !== "object" || Array.isArray(result)) return null;
  const title = (result as { title?: unknown }).title;
  return typeof title === "string" && title.trim() ? title.trim().slice(0, 80) : null;
}

/** Run a tool the model asked for. Unknown tools and bad input come back as errors, never thrown. */
export async function runTool(name: string, input: unknown, ctx: ToolContext): Promise<ToolOutcome> {
  const tool = TOOLS.find((t) => t.definition.name === name);
  if (!tool) return { content: `Unknown tool: ${name}`, isError: true, count: null, name: null };
  try {
    const result = await tool.run(input, ctx);
    return {
      content: JSON.stringify(result),
      isError: false,
      count: Array.isArray(result) ? result.length : null,
      name: titleOf(result),
    };
  } catch (err) {
    const message = err instanceof z.ZodError ? "The tool input was invalid (check the id format)." : "The lookup failed.";
    return { content: message, isError: true, count: null, name: null };
  }
}
