import "server-only";
import { jsonSchema, tool, type ToolSet } from "ai";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { searchPortal } from "@/lib/data/search";
import { getCourse } from "@/lib/data/course";
import { getSchedule, toSessionViews } from "@/lib/data/schedule";
import { getAssignmentDetail, listAssignments } from "@/lib/data/assignments";
import { pageAnnouncements } from "@/lib/data/content";
import { getProgress, getUserBadges } from "@/lib/data/gamification";
import { annotateSchedule, wasMoved } from "@/lib/class-schedule";
import { capResult, compact, shortWhen } from "./compact";
import { effectiveExts } from "@/lib/files/kinds";
import { describeZodError, isTeacher, lenientSchema, visibleTo, withoutNulls, type ToolContext, type ToolDef } from "./tool-types";
import { STUDY_READS } from "./reads/study";
import { TEACHER_READS } from "./reads/teacher";
import { PROPOSAL_TOOLS } from "./proposals/registry";
import { newProposal, signProposal } from "./proposals/token";
import { isRefusal, type ProposalCard } from "./proposals/types";

export type { ToolContext } from "./tool-types";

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

const MAX_TEXT = 4000;
const clip = (s: string | null | undefined, n = MAX_TEXT) => {
  const t = (s ?? "").trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
};
const uuid = z.string().uuid();

/** Submissions handed in (anything past a draft), per assignment. One query for the whole list. */
async function handedInCounts(ctx: ToolContext): Promise<Map<string, number>> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("submissions")
    .select("assignment_id")
    .eq("portal_id", ctx.portalId)
    .neq("status", "draft")
    .limit(5000)
    .returns<{ assignment_id: string }[]>();
  const counts = new Map<string, number>();
  for (const r of data ?? []) counts.set(r.assignment_id, (counts.get(r.assignment_id) ?? 0) + 1);
  return counts;
}

/** Short dates ("Sat 12 Sep 20:00"); the zone is named once, in the context block. */
const when = (iso: string | null | undefined, ctx: ToolContext) => shortWhen(iso, ctx.timeZone);
const link = (ctx: ToolContext, path: string) => `/p/${ctx.slug}/${path}`;

/** Assignments, resources and recordings attached to each class, by class id. */
async function attachedCounts(ctx: ToolContext, ids: string[]): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (ids.length === 0) return counts;
  const supabase = await createClient();
  const tables = ["assignments", "resources", "media_items"] as const;
  const results = await Promise.all(tables.map((t) => supabase.from(t).select("class_session_id").eq("portal_id", ctx.portalId).in("class_session_id", ids)));
  for (const { data } of results) {
    for (const r of (data ?? []) as { class_session_id: string | null }[]) {
      if (r.class_session_id) counts.set(r.class_session_id, (counts.get(r.class_session_id) ?? 0) + 1);
    }
  }
  return counts;
}

const CORE_READS: ToolDef[] = [
  {
    definition: {
      name: "search_course",
      description:
        "Search this classroom's classes, assignments, announcements, resources, media and modules by topic or keyword. Returns titles, snippets and links.",
      input_schema: {
        type: "object",
        properties: { query: { type: "string" } },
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
          ...(isTeacher(ctx) ? { id: m.id } : {}),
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
      rows = rows.slice(0, 25);
      const attached = isTeacher(ctx) ? await attachedCounts(ctx, rows.map((s) => s.id)) : null;
      return rows.map((s) => ({
        // A teacher also gets what a proposal needs: the id, whether the class
        // is hidden or still follows its weekly series, and how much work hangs
        // off it (moving or deleting a class moves or orphans that work).
        ...(attached ? { id: s.id, hidden: !s.is_published, in_series: !!s.series_id && !s.detached, attached: attached.get(s.id) ?? 0 } : {}),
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
        "One class the person asked about, with the work, resources and recordings attached to it. Not for surveying: list_classes already has every class.",
      input_schema: {
        type: "object",
        properties: { class_id: { type: "string", description: "From a link /p/…/classes/{id}" } },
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
        "Assignments with due dates, XP and, for a student, their own submission status. only_open keeps what a student still has to hand in or fix.",
      input_schema: {
        type: "object",
        properties: { only_open: { type: "boolean", description: "Only work still to hand in or fix." } },
        additionalProperties: false,
      },
    },
    label: (i) => (i.only_open ? "Checked what's still to do" : "Checked assignments"),
    run: async (input, ctx) => {
      const { only_open } = z.object({ only_open: z.boolean().optional() }).parse(input ?? {});
      const items = await listAssignments(ctx.portalId);
      // For a student, open means: still accepting work, and theirs isn't in
      // (or came back for changes). For a teacher, open means published.
      const open = items.filter(({ assignment: a, mySubmissionStatus: mine }) => isOpenFor(ctx.role, a.status, mine));
      // A teacher also gets each id (to aim a proposal) and how many have handed in.
      const handedIn = isTeacher(ctx) ? await handedInCounts(ctx) : new Map<string, number>();
      return (only_open ? open : items).slice(0, 40).map(({ assignment: a, mySubmissionStatus }) => ({
        ...(isTeacher(ctx) ? { id: a.id, handed_in: handedIn.get(a.id) ?? 0 } : {}),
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
        "One assignment the person asked about: instructions, what can be handed in, and for a student their own status and feedback. Not for surveying: list_assignments already has every one.",
      input_schema: {
        type: "object",
        properties: { assignment_id: { type: "string", description: "From a link /p/…/a/{id}" } },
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
        ...(isTeacher(ctx)
          ? {
              id: a.id,
              status: a.status,
              attachments: detail.attachments.map((t) => ({ id: t.id, title: t.title, type: t.type })),
              handed_in: (await handedInCounts(ctx)).get(a.id) ?? 0,
            }
          : {}),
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
      return page.items.map((n) => ({
        ...(isTeacher(ctx) ? { id: n.id, status: n.status } : {}),
        title: n.title,
        body: clip(n.body, 800),
        importance: n.importance,
        pinned: n.is_pinned,
        posted: when(n.created_at, ctx),
      }));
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

/**
 * Every read tool, in a fixed order: the order is part of the cached prompt
 * prefix, so it never changes between requests. Each role gets the subset it
 * can use (visibleTo), and that subset is the same for everyone in the role.
 */
const TOOLS: ToolDef[] = [...CORE_READS, ...STUDY_READS, ...TEACHER_READS];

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

/** Cards one message may produce. More than this is a list to go through together, not one request. */
const PROPOSAL_BUDGET = 5;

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
  onResult?: (toolCallId: string, found: { count: number | null; name: string | null }) => void,
  onProposal?: (card: ProposalCard) => void
): ToolSet {
  const set: ToolSet = {};
  let detailsUsed = 0;
  let proposalsMade = 0;
  const seen = new Set<string>();
  for (const t of TOOLS) {
    if (!visibleTo(t, ctx)) continue;
    set[t.definition.name] = tool({
      description: t.definition.description,
      inputSchema: jsonSchema(lenientSchema(t.definition.input_schema)),
      execute: async (input: unknown, options: { toolCallId: string }) => {
        // The same lookup twice in one answer: the first result is still in the
        // model's context, so sending it again only costs tokens. Checked before
        // the budget, so a repeat never uses up a detail read.
        const key = `${t.definition.name}:${stableJson(input)}`;
        if (seen.has(key)) {
          onResult?.(options.toolCallId, { count: null, name: null });
          return JSON.stringify({ same_as_before: true });
        }
        seen.add(key);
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

  // Proposal tools exist only for teachers. A student's model is never told
  // they exist, so there is nothing to talk it into calling.
  if (!isTeacher(ctx)) return set;

  for (const p of PROPOSAL_TOOLS) {
    set[p.definition.name] = tool({
      description: p.definition.description,
      inputSchema: jsonSchema(lenientSchema(p.definition.input_schema)),
      execute: async (input: unknown, options: { toolCallId: string }) => {
        const key = `${p.definition.name}:${stableJson(input)}`;
        if (seen.has(key)) {
          onResult?.(options.toolCallId, { count: null, name: null });
          return JSON.stringify({ same_as_before: true, note: "That card is already in the chat." });
        }
        seen.add(key);
        if (++proposalsMade > PROPOSAL_BUDGET) {
          onResult?.(options.toolCallId, { count: null, name: null });
          return JSON.stringify({
            skipped: true,
            note: `That is ${PROPOSAL_BUDGET} changes for one message. Tell the teacher which ones you drafted and ask them to approve those before asking for more.`,
          });
        }

        let prepared;
        try {
          prepared = await p.prepare(ctx, withoutNulls(input));
        } catch {
          onResult?.(options.toolCallId, { count: null, name: null });
          return JSON.stringify({ refused: true, why: "That change could not be prepared just now." });
        }
        if (isRefusal(prepared)) {
          onResult?.(options.toolCallId, { count: null, name: null });
          return JSON.stringify(prepared);
        }

        // The full text rides on the card only; the token carries what will run.
        const { details, ...signed } = prepared;
        const payload = newProposal({ portal_id: ctx.portalId, slug: ctx.slug, user_id: ctx.userId, tool: p.definition.name, ...signed });
        onProposal?.({
          proposal_id: payload.id,
          tool: payload.tool,
          kind: p.kind,
          op: payload.op,
          title: payload.title,
          summary: payload.summary,
          warnings: payload.warnings,
          notifies: payload.notifies,
          expires_at: payload.expires_at,
          token: signProposal(payload),
          ...(details?.length ? { details } : {}),
        });
        onResult?.(options.toolCallId, { count: null, name: prepared.targets[0]?.title ?? null });
        // The model gets the description, never the token: approving is the
        // teacher's move, and nothing the model says can make it.
        return JSON.stringify({
          proposed: true,
          proposal_id: payload.id,
          summary: payload.summary,
          warnings: payload.warnings,
          note: "Nothing has changed yet. The teacher sees a card and approves or cancels it.",
        });
      },
    });
  }
  return set;
}

/**
 * Still to do. For a student: accepting work, and theirs isn't in or came back
 * for changes. For a teacher: published.
 */
export function isOpenFor(role: ToolContext["role"], status: string, mine: string | null | undefined): boolean {
  if (status !== "published") return false;
  if (role !== "student") return true;
  return !mine || mine === "draft" || mine === "needs_changes";
}

/** JSON with object keys sorted, so {a,b} and {b,a} are the same call. */
export function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`).join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}

export function toolLabel(name: string, input: unknown): string {
  const args = (input ?? {}) as Record<string, unknown>;
  const read = TOOLS.find((t) => t.definition.name === name);
  if (read) return read.label(args);
  const proposal = PROPOSAL_TOOLS.find((t) => t.definition.name === name);
  return proposal ? proposal.label(args) : "Looked something up";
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
    const result = await tool.run(withoutNulls(input), ctx);
    return {
      content: capResult(compact(result)).json,
      isError: false,
      count: Array.isArray(result) ? result.length : null,
      name: titleOf(result),
    };
  } catch (err) {
    const message = err instanceof z.ZodError ? `Invalid input: ${describeZodError(err)} Fix it and call again.` : "The lookup failed.";
    return { content: message, isError: true, count: null, name: null };
  }
}
