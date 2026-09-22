import "server-only";
import { z } from "zod";
import {
  addAttachmentAction,
  createAssignmentAction,
  deleteAssignmentAction,
  removeAttachmentAction,
  setAssignmentPublishAction,
  setAssignmentStatusAction,
  updateAssignmentAction,
} from "@/lib/actions/assignments";
import { assignmentCreateSchema, assignmentUpdateSchema, httpUrl } from "@/lib/validation";
import { DEFAULT_ALLOWED_EXTS } from "@/lib/files/kinds";
import { createClient } from "@/lib/supabase/server";
import type { ToolContext } from "../tool-types";
import {
  dateStr,
  dropEmpty,
  firstIssue,
  longWhen,
  notice,
  q,
  realLookups,
  rowWhen,
  shiftInZone,
  timeOfDay,
  timeStr,
  zoned,
  type Lookups,
} from "./helpers";
import { zoneLabel } from "@/lib/datetime";
import { utcToZonedParts } from "@/lib/schedule/recurrence";
import { refuse, type Outcome, type Prepared, type ProposalTool, type Refusal } from "./types";
import type { ProposalPayload } from "./token";

/**
 * propose_assignment and propose_due_dates: set work, change it, and move it.
 *
 * Draft unless the teacher says otherwise: a draft is invisible to students, so
 * the worst a misunderstood request can do is leave a draft to delete.
 *
 * Deleting is the one op that can destroy student work: submissions cascade
 * from their assignment, so deleting an assignment someone has handed in to
 * would erase what they handed in. The agent may only delete an assignment
 * nobody has submitted to, checked when it is proposed and again when it is
 * approved, and it offers archive (which keeps everything) instead.
 */

const OPS = ["create", "update", "publish", "unpublish", "close", "reopen", "archive", "delete", "add_link", "remove_attachment"] as const;
type Op = (typeof OPS)[number];

export type AssignmentRow = {
  id: string;
  title: string;
  summary: string | null;
  instructions: string | null;
  status: "draft" | "published" | "closed" | "archived";
  due_at: string | null;
  points: number | null;
  xp_reward: number;
  class_session_id: string | null;
  late_policy: string;
  resubmission_policy: string;
  submission_config: { types?: string[]; allowed_ext?: string[] } | null;
};

export type AssignmentLookups = Lookups & {
  findAssignment(ctx: ToolContext, id: string): Promise<AssignmentRow | null>;
  assignmentsInClass(ctx: ToolContext, classId: string): Promise<AssignmentRow[]>;
  /** Any submission row at all, any status: all of it would go with a delete. */
  submissionCount(ctx: ToolContext, assignmentId: string): Promise<number>;
  findAttachment(ctx: ToolContext, assignmentId: string, attachmentId: string): Promise<{ id: string; title: string | null; type: string } | null>;
};

const COLUMNS = "id, title, summary, instructions, status, due_at, points, xp_reward, class_session_id, late_policy, resubmission_policy, submission_config";
const isUuid = (s: string) => z.string().uuid().safeParse(s).success;

export const realAssignmentLookups: AssignmentLookups = {
  ...realLookups,
  async findAssignment(ctx, id) {
    if (!isUuid(id)) return null;
    const supabase = await createClient();
    const { data } = await supabase.from("assignments").select(COLUMNS).eq("portal_id", ctx.portalId).eq("id", id).maybeSingle<AssignmentRow>();
    return data ?? null;
  },
  async assignmentsInClass(ctx, classId) {
    if (!isUuid(classId)) return [];
    const supabase = await createClient();
    const { data } = await supabase.from("assignments").select(COLUMNS).eq("portal_id", ctx.portalId).eq("class_session_id", classId).limit(21).returns<AssignmentRow[]>();
    return data ?? [];
  },
  async submissionCount(ctx, assignmentId) {
    const supabase = await createClient();
    const { count } = await supabase.from("submissions").select("id", { count: "exact", head: true }).eq("portal_id", ctx.portalId).eq("assignment_id", assignmentId);
    return count ?? 0;
  },
  async findAttachment(_ctx, assignmentId, attachmentId) {
    if (!isUuid(attachmentId)) return null;
    const supabase = await createClient();
    const { data } = await supabase
      .from("assignment_attachments")
      .select("id, title, type")
      .eq("assignment_id", assignmentId)
      .eq("id", attachmentId)
      .maybeSingle<{ id: string; title: string | null; type: string }>();
    return data ?? null;
  },
};

const inputSchema = z.preprocess(
  dropEmpty,
  z.object({
    op: z.enum(OPS),
    assignment_id: z.string().trim().optional(),
    title: z.string().trim().min(1).max(160).optional(),
    summary: z.string().trim().max(300).optional(),
    instructions: z.string().trim().max(20000).optional(),
    due_date: dateStr.optional(),
    due_time: timeStr.optional(),
    clear_due: z.boolean().optional(),
    points: z.coerce.number().int().min(0).max(1000).optional(),
    xp: z.coerce.number().int().min(0).max(10000).optional(),
    class_id: z.string().trim().optional(),
    submit_as: z.array(z.enum(["text", "url", "file"])).min(1).max(3).optional(),
    file_types: z.array(z.string().trim().toLowerCase().max(10)).max(20).optional(),
    late_policy: z.enum(["block", "allow", "allow_marked"]).optional(),
    resubmission_policy: z.enum(["disallow", "until_due", "until_approved", "always"]).optional(),
    publish: z.boolean().optional(),
    link_url: z.string().trim().max(2048).optional(),
    link_title: z.string().trim().max(160).optional(),
    attachment_id: z.string().trim().optional(),
  })
);

type Input = z.infer<typeof inputSchema>;

const SUBMIT_WORDS: Record<string, string> = { text: "written answer", url: "link", file: "file" };
const LATE_WORDS: Record<string, string> = { block: "not accepted", allow: "accepted", allow_marked: "accepted, marked late" };
const RESUBMIT_WORDS: Record<string, string> = { disallow: "not allowed", until_due: "until the due date", until_approved: "until approved", always: "any time" };
const STATUS_WORDS: Record<string, string> = { draft: "draft", published: "published", closed: "closed", archived: "archived" };

function submissionConfig(i: Input) {
  if (!i.submit_as && !i.file_types) return undefined;
  const types = i.submit_as ?? (i.file_types?.length ? ["file" as const] : ["text" as const]);
  return { types, ...(types.includes("file") ? { allowed_ext: i.file_types?.length ? i.file_types : [...DEFAULT_ALLOWED_EXTS] } : {}) };
}

const handInWords = (cfg: { types?: string[]; allowed_ext?: string[] } | null | undefined) => {
  const types = cfg?.types?.length ? cfg.types : ["text"];
  const exts = types.includes("file") && cfg?.allowed_ext?.length ? ` (${cfg.allowed_ext.join(", ")})` : "";
  return types.map((t) => SUBMIT_WORDS[t] ?? t).join(", ") + exts;
};

async function resolveClass(ctx: ToolContext, classId: string | undefined, lookups: Lookups) {
  if (classId === undefined) return { ok: true as const, id: undefined, title: undefined };
  if (classId === "none") return { ok: true as const, id: null, title: null };
  const found = await lookups.findClass(ctx, classId);
  return found ? { ok: true as const, id: found.id, title: found.title } : { ok: false as const };
}

const NOT_HERE = refuse("That class isn't in this classroom.", "Use list_classes to find the class id, or 'none' for the whole classroom.");

// ---------------------------------------------------------------------------
// create
// ---------------------------------------------------------------------------

async function prepareCreate(ctx: ToolContext, i: Input, lookups: AssignmentLookups): Promise<Prepared | Refusal> {
  if (!i.title) return refuse("An assignment needs a title.", "Ask the teacher what to call it.");

  let dueAt: string | undefined;
  if (i.due_time && !i.due_date) return refuse("A due time was given without a date.", "Ask which day it is due.");
  if (i.due_date) {
    const ms = zoned(i.due_date, i.due_time ?? "23:59", ctx.timeZone);
    if (ms === null) return refuse(`${i.due_date} ${i.due_time ?? ""} is not a real date and time.`);
    dueAt = new Date(ms).toISOString();
  }

  const cls = await resolveClass(ctx, i.class_id, lookups);
  if (!cls.ok) return NOT_HERE;

  const parsed = assignmentCreateSchema.safeParse({
    title: i.title,
    summary: i.summary,
    instructions: i.instructions,
    due_at: dueAt,
    points: i.points,
    xp_reward: i.xp ?? 0,
    submission_config: submissionConfig(i),
    late_policy: i.late_policy,
    resubmission_policy: i.resubmission_policy,
    status: i.publish ? "published" : "draft",
    class_session_id: cls.id ?? null,
  });
  if (!parsed.success) return refuse(firstIssue(parsed.error));
  const input = parsed.data;

  const summary = [
    `Title: ${q(input.title)}`,
    cls.title ? `Class: ${cls.title}` : "For: the whole classroom",
    input.due_at ? `Due: ${longWhen(input.due_at, ctx.timeZone)}` : "Due: no due date",
  ];
  if (input.xp_reward) summary.push(`XP for approved work: ${input.xp_reward}`);
  if (input.points !== undefined) summary.push(`Points: ${input.points}`);
  summary.push(`Students hand in: ${handInWords(input.submission_config)}`);
  if (input.instructions) summary.push(`Instructions: ${input.instructions.length.toLocaleString("en-GB")} characters`);
  summary.push(input.status === "published" ? "Published straight away" : "Saved as a draft: only teachers can see it");

  const warnings: string[] = [];
  if (input.due_at && Date.parse(input.due_at) < lookups.now()) warnings.push("The due date is already in the past.");
  let notifies: Prepared["notifies"] = "none";
  if (input.status === "published") {
    const n = notice("new_assignment", await lookups.activeStudents(ctx), lookups);
    notifies = n.notifies;
    warnings.push(n.warning);
  }

  return {
    op: "create",
    input: input as unknown as Record<string, unknown>,
    title: `Create assignment ${q(input.title)}`,
    summary,
    warnings,
    notifies,
    targets: [{ kind: "assignment", id: null, title: input.title }],
  };
}

// ---------------------------------------------------------------------------
// update
// ---------------------------------------------------------------------------

async function prepareUpdate(ctx: ToolContext, a: AssignmentRow, i: Input, lookups: AssignmentLookups): Promise<Prepared | Refusal> {
  const patch: Record<string, unknown> = {};
  const lines: string[] = [];
  const tz = ctx.timeZone;

  if (i.title && i.title !== a.title) {
    patch.title = i.title;
    lines.push(`Title: ${q(a.title)} → ${q(i.title)}`);
  }
  if (i.summary !== undefined && i.summary !== (a.summary ?? "")) {
    patch.summary = i.summary;
    lines.push(`Summary: now ${q(i.summary.slice(0, 80))}`);
  }
  if (i.instructions !== undefined && i.instructions !== (a.instructions ?? "")) {
    patch.instructions = i.instructions;
    lines.push(`Instructions: rewritten (${i.instructions.length.toLocaleString("en-GB")} characters)`);
  }

  if (i.clear_due) {
    if (a.due_at) {
      patch.due_at = null;
      lines.push(`Due: ${longWhen(a.due_at, tz)} → no due date`);
    }
  } else if (i.due_date || i.due_time) {
    if (!i.due_date && !a.due_at) return refuse("It has no due date yet, so a time alone isn't enough.", "Ask which day it is due.");
    // The day as the classroom sees it, not as UTC does.
    const date = i.due_date ?? utcToZonedParts(Date.parse(a.due_at!), tz).date;
    // Moving only the day keeps the time it was already due at.
    const time = i.due_time ?? (a.due_at ? timeOfDay(a.due_at, tz) : "23:59");
    const ms = zoned(date, time, tz);
    if (ms === null) return refuse(`${date} ${time} is not a real date and time.`);
    const next = new Date(ms).toISOString();
    if (!a.due_at || Date.parse(a.due_at) !== ms) {
      patch.due_at = next;
      lines.push(`Due: ${a.due_at ? longWhen(a.due_at, tz) : "no due date"} → ${longWhen(next, tz)}`);
    }
  }

  if (i.points !== undefined && i.points !== a.points) {
    patch.points = i.points;
    lines.push(`Points: ${a.points ?? "none"} → ${i.points}`);
  }
  if (i.xp !== undefined && i.xp !== a.xp_reward) {
    patch.xp_reward = i.xp;
    lines.push(`XP: ${a.xp_reward} → ${i.xp}`);
  }
  if (i.class_id !== undefined) {
    const cls = await resolveClass(ctx, i.class_id, lookups);
    if (!cls.ok) return NOT_HERE;
    if ((cls.id ?? null) !== a.class_session_id) {
      patch.class_session_id = cls.id ?? null;
      lines.push(`Class: ${cls.title ?? "the whole classroom"}`);
    }
  }
  const cfg = submissionConfig(i);
  if (cfg) {
    patch.submission_config = cfg;
    lines.push(`Students hand in: ${handInWords(a.submission_config)} → ${handInWords(cfg)}`);
  }
  if (i.late_policy && i.late_policy !== a.late_policy) {
    patch.late_policy = i.late_policy;
    lines.push(`Late work: ${LATE_WORDS[a.late_policy] ?? a.late_policy} → ${LATE_WORDS[i.late_policy]}`);
  }
  if (i.resubmission_policy && i.resubmission_policy !== a.resubmission_policy) {
    patch.resubmission_policy = i.resubmission_policy;
    lines.push(`Resubmitting: ${RESUBMIT_WORDS[a.resubmission_policy] ?? a.resubmission_policy} → ${RESUBMIT_WORDS[i.resubmission_policy]}`);
  }

  if (lines.length === 0) return refuse(`Nothing to change: ${q(a.title)} already looks like that.`);
  const parsed = assignmentUpdateSchema.safeParse(patch);
  if (!parsed.success) return refuse(firstIssue(parsed.error));

  const warnings: string[] = [];
  if (typeof patch.due_at === "string" && Date.parse(patch.due_at) < lookups.now()) warnings.push("The new due date is already in the past.");
  let notifies: Prepared["notifies"] = "none";
  if (a.status === "published") {
    const n = notice("assignment_updated", await lookups.activeStudents(ctx), lookups);
    notifies = n.notifies;
    warnings.push(n.warning.replace("a notification", "an 'assignment updated' notification"));
  }

  return {
    op: "update",
    // The patch exactly as validated; null stays null (it means "clear").
    input: { assignment_id: a.id, patch: parsed.data },
    title: `Change ${q(a.title)}`,
    summary: lines,
    warnings,
    notifies,
    targets: [{ kind: "assignment", id: a.id, title: a.title }],
  };
}

// ---------------------------------------------------------------------------
// status, delete, attachments
// ---------------------------------------------------------------------------

async function prepareStatus(ctx: ToolContext, a: AssignmentRow, op: Op, lookups: AssignmentLookups): Promise<Prepared | Refusal> {
  const now = STATUS_WORDS[a.status] ?? a.status;
  const target = { kind: "assignment", id: a.id, title: a.title };
  const base = { targets: [target], notifies: "none" as Prepared["notifies"] };

  if (op === "publish") {
    if (a.status === "published") return refuse(`${q(a.title)} is already published.`);
    const n = notice("new_assignment", await lookups.activeStudents(ctx), lookups);
    return {
      ...base,
      op,
      input: { assignment_id: a.id },
      title: `Publish ${q(a.title)}`,
      summary: [`Status: ${now} → published`, "Students can see it and hand in work."],
      warnings: [n.warning, ...(a.due_at && Date.parse(a.due_at) < lookups.now() ? ["Its due date has already passed."] : [])],
      notifies: n.notifies,
    };
  }
  if (op === "unpublish") {
    if (a.status === "draft") return refuse(`${q(a.title)} is already a draft.`);
    const subs = await lookups.submissionCount(ctx, a.id);
    return {
      ...base,
      op,
      input: { assignment_id: a.id },
      title: `Unpublish ${q(a.title)}`,
      summary: [`Status: ${now} → draft`, "Students stop seeing it until you publish it again."],
      warnings: subs ? [`${subs === 1 ? "1 student has" : `${subs} students have`} already started or handed in. Their work is kept.`] : [],
    };
  }
  if (op === "close") {
    if (a.status !== "published") return refuse(`Only a published assignment can be closed; ${q(a.title)} is ${now}.`);
    return { ...base, op, input: { assignment_id: a.id, status: "closed" }, title: `Close ${q(a.title)}`, summary: [`Status: published → closed`, "Students can still see it, but can't hand in any more."], warnings: [] };
  }
  if (op === "reopen") {
    if (a.status !== "closed" && a.status !== "archived") return refuse(`${q(a.title)} is ${now}; only a closed or archived assignment can be reopened.`);
    return { ...base, op, input: { assignment_id: a.id, status: "published" }, title: `Reopen ${q(a.title)}`, summary: [`Status: ${now} → published`, "Students can hand in work again."], warnings: [] };
  }
  // archive
  if (a.status === "archived") return refuse(`${q(a.title)} is already archived.`);
  return { ...base, op, input: { assignment_id: a.id, status: "archived" }, title: `Archive ${q(a.title)}`, summary: [`Status: ${now} → archived`, "Taken out of the lists. Every submission and its feedback is kept."], warnings: [] };
}

async function prepareDelete(ctx: ToolContext, a: AssignmentRow, lookups: AssignmentLookups): Promise<Prepared | Refusal> {
  const subs = await lookups.submissionCount(ctx, a.id);
  if (subs > 0) {
    return refuse(
      `${subs === 1 ? "1 student has" : `${subs} students have`} started or handed in work for ${q(a.title)}. Deleting it would erase that work, so the agent won't.`,
      "Offer to archive it instead (op archive): it leaves the lists and every submission is kept."
    );
  }
  return {
    op: "delete",
    input: { assignment_id: a.id },
    title: `Delete ${q(a.title)}`,
    summary: [`Deletes ${q(a.title)} and its attachments for good.`, "Nobody has handed in work for it."],
    warnings: a.status === "published" ? ["It is published, so students may have seen it."] : [],
    notifies: "none",
    targets: [{ kind: "assignment", id: a.id, title: a.title }],
  };
}

async function prepareAttachment(ctx: ToolContext, a: AssignmentRow, i: Input, lookups: AssignmentLookups): Promise<Prepared | Refusal> {
  if (i.op === "add_link") {
    const url = httpUrl.safeParse(i.link_url ?? "");
    if (!url.success) return refuse("That link must start with http:// or https://.");
    const title = i.link_title ?? url.data;
    return {
      op: "add_link",
      input: { assignment_id: a.id, attachment: { type: "link", url: url.data, ...(i.link_title ? { title: i.link_title } : {}) } },
      title: `Add a link to ${q(a.title)}`,
      summary: [`Link: ${title}`, `Opens: ${url.data}`],
      warnings: [],
      notifies: "none",
      targets: [{ kind: "assignment", id: a.id, title: a.title }],
    };
  }
  if (!i.attachment_id) return refuse("attachment_id is required.", "Use get_assignment to see its attachments.");
  const att = await lookups.findAttachment(ctx, a.id, i.attachment_id);
  if (!att) return refuse(`That attachment isn't on ${q(a.title)}.`, "Use get_assignment to see its attachments.");
  return {
    op: "remove_attachment",
    input: { assignment_id: a.id, attachment_id: att.id },
    title: `Remove an attachment from ${q(a.title)}`,
    summary: [`Removes: ${att.title ?? (att.type === "link" ? "a link" : "a file")}`],
    warnings: [],
    notifies: "none",
    targets: [{ kind: "assignment", id: a.id, title: a.title }],
  };
}

async function executeAssignment(payload: ProposalPayload, lookups: AssignmentLookups): Promise<Outcome> {
  const portal = payload.portal_id;
  const input = payload.input as Record<string, unknown> & { assignment_id?: string };
  const id = input.assignment_id!;
  const open = (href: string) => [{ label: "Open the assignment", href }];
  const page = `/p/${payload.slug}/a/${id}`;
  const title = payload.targets[0]?.title ?? "the assignment";
  let result;

  switch (payload.op as Op) {
    case "create": {
      const created = await createAssignmentAction(portal, input);
      if (!created.ok) return { ok: false, message: created.message, fieldErrors: created.fieldErrors };
      const draft = input.status !== "published";
      return { ok: true, message: `Created ${q(String(input.title))}${draft ? " as a draft" : " and published it"}.`, links: open(`/p/${payload.slug}/a/${created.data.id}`) };
    }
    case "update":
      result = await updateAssignmentAction(portal, id, input.patch);
      return result.ok ? { ok: true, message: `Updated ${q(title)}.`, links: open(page) } : { ok: false, message: result.message, fieldErrors: result.fieldErrors };
    case "publish":
    case "unpublish":
      result = await setAssignmentPublishAction(portal, id, payload.op === "publish");
      return result.ok ? { ok: true, message: payload.op === "publish" ? `Published ${q(title)}.` : `${q(title)} is a draft again.`, links: open(page) } : { ok: false, message: result.message };
    case "close":
    case "reopen":
    case "archive":
      result = await setAssignmentStatusAction(portal, id, input.status as "published" | "closed" | "archived");
      return result.ok ? { ok: true, message: `${q(title)} is now ${STATUS_WORDS[String(input.status)]}.`, links: open(page) } : { ok: false, message: result.message };
    case "delete": {
      // Checked again now: someone may have handed in since the card was made.
      const ctx = { portalId: portal, slug: payload.slug, role: "owner", timeZone: "UTC", userId: payload.user_id } as ToolContext;
      const subs = await lookups.submissionCount(ctx, id);
      if (subs > 0) return { ok: false, message: `A student handed in work for ${q(title)} after this was proposed, so it wasn't deleted. Archive it instead to keep their work.` };
      result = await deleteAssignmentAction(portal, id);
      return result.ok ? { ok: true, message: `Deleted ${q(title)}.`, links: [{ label: "Assignments", href: `/p/${payload.slug}/assignments` }] } : { ok: false, message: result.message };
    }
    case "add_link":
      result = await addAttachmentAction(portal, id, input.attachment);
      return result.ok ? { ok: true, message: `Added the link to ${q(title)}.`, links: open(page) } : { ok: false, message: result.message, fieldErrors: result.fieldErrors };
    case "remove_attachment":
      result = await removeAttachmentAction(portal, String(input.attachment_id));
      return result.ok ? { ok: true, message: `Removed the attachment from ${q(title)}.`, links: open(page) } : { ok: false, message: result.message };
    default:
      return { ok: false, message: "That change isn't available." };
  }
}

export function assignmentTool(lookups: AssignmentLookups = realAssignmentLookups): ProposalTool {
  return {
    kind: "assignment",
    definition: {
      name: "propose_assignment",
      description:
        "Propose a change to one assignment. delete only works when nobody has handed in; otherwise archive.",
      input_schema: {
        type: "object",
        properties: {
          op: { type: "string", enum: [...OPS] },
          assignment_id: { type: "string" },
          title: { type: "string" },
          summary: { type: "string" },
          instructions: { type: "string", description: "Markdown." },
          due_date: { type: "string", description: "YYYY-MM-DD" },
          due_time: { type: "string", description: "HH:MM. Omit to keep the old time." },
          clear_due: { type: "boolean", description: "update: remove the due date." },
          points: { type: "integer" },
          xp: { type: "integer" },
          class_id: { type: "string", description: "'none' = whole classroom" },
          submit_as: { type: "array", items: { type: "string", enum: ["text", "url", "file"] } },
          file_types: { type: "array", items: { type: "string" } },
          late_policy: { type: "string", enum: ["block", "allow", "allow_marked"] },
          resubmission_policy: { type: "string", enum: ["disallow", "until_due", "until_approved", "always"] },
          publish: { type: "boolean" },
          link_url: { type: "string" },
          link_title: { type: "string" },
          attachment_id: { type: "string" },
        },
        required: ["op"],
        additionalProperties: false,
      },
    },
    label: (i) => (i.op === "create" ? "Drafted a new assignment" : "Drafted an assignment change"),
    async prepare(ctx, raw) {
      const parsed = inputSchema.safeParse(raw);
      if (!parsed.success) return refuse(firstIssue(parsed.error));
      const i = parsed.data;
      if (i.op === "create") return prepareCreate(ctx, i, lookups);

      if (!i.assignment_id) return refuse("assignment_id is required.", "Use list_assignments to find it.");
      const a = await lookups.findAssignment(ctx, i.assignment_id);
      if (!a) return refuse("That assignment isn't in this classroom.", "Use list_assignments to find its id.");

      if (i.op === "update") return prepareUpdate(ctx, a, i, lookups);
      if (i.op === "delete") return prepareDelete(ctx, a, lookups);
      if (i.op === "add_link" || i.op === "remove_attachment") return prepareAttachment(ctx, a, i, lookups);
      return prepareStatus(ctx, a, i.op, lookups);
    },
    execute: (payload) => executeAssignment(payload, lookups),
  };
}

// ---------------------------------------------------------------------------
// propose_due_dates: move several due dates in one card
// ---------------------------------------------------------------------------

const BULK_MAX = 20;

const bulkSchema = z.preprocess(
  dropEmpty,
  z.object({
    assignment_ids: z.array(z.string().trim()).max(BULK_MAX + 1).optional(),
    class_id: z.string().trim().optional(),
    shift_days: z.coerce.number().int().min(-60).max(60).optional(),
    shift_hours: z.coerce.number().int().min(-48).max(48).optional(),
    set_date: dateStr.optional(),
    set_time: timeStr.optional(),
  })
);

async function prepareBulk(ctx: ToolContext, raw: unknown, lookups: AssignmentLookups): Promise<Prepared | Refusal> {
  const parsed = bulkSchema.safeParse(raw);
  if (!parsed.success) return refuse(firstIssue(parsed.error));
  const b = parsed.data;
  const shifting = !!(b.shift_days || b.shift_hours);
  const setting = !!(b.set_date || b.set_time);
  if (shifting && setting) return refuse("Either shift the due dates or set one date, not both.");
  if (!shifting && !setting) return refuse("Say how to move them: shift_days / shift_hours, or set_date.");
  if (b.set_time && !b.set_date) return refuse("set_time needs a set_date.");

  let rows: AssignmentRow[];
  if (b.assignment_ids?.length) {
    if (b.assignment_ids.length > BULK_MAX) return refuse(`That's more than ${BULK_MAX} assignments for one card.`, "Split it into smaller groups.");
    rows = [];
    for (const id of b.assignment_ids) {
      const a = await lookups.findAssignment(ctx, id);
      if (!a) return refuse(`${id} isn't an assignment in this classroom.`, "Use list_assignments for the ids.");
      rows.push(a);
    }
  } else if (b.class_id) {
    rows = await lookups.assignmentsInClass(ctx, b.class_id);
    if (rows.length > BULK_MAX) return refuse(`That class has more than ${BULK_MAX} assignments.`, "Pick them by id instead.");
  } else {
    return refuse("Say which assignments: assignment_ids, or class_id for everything in a class.");
  }
  if (rows.length === 0) return refuse("No assignments matched.");

  const tz = ctx.timeZone;
  const items: { id: string; title: string; from: string | null; due_at: string; published: boolean }[] = [];
  const skipped: string[] = [];
  for (const a of rows) {
    let next: number | null;
    if (shifting) {
      if (!a.due_at) {
        skipped.push(a.title);
        continue;
      }
      next = shiftInZone(a.due_at, b.shift_days ?? 0, b.shift_hours ?? 0, tz);
    } else {
      next = zoned(b.set_date!, b.set_time ?? (a.due_at ? timeOfDay(a.due_at, tz) : "23:59"), tz);
    }
    if (next === null) return refuse(`Couldn't work out the new due date for ${q(a.title)}.`);
    if (a.due_at && Date.parse(a.due_at) === next) continue;
    items.push({ id: a.id, title: a.title, from: a.due_at, due_at: new Date(next).toISOString(), published: a.status === "published" });
  }
  if (items.length === 0) return refuse(skipped.length ? "None of those has a due date to shift." : "Those due dates are already there.");

  const summary = [
    `Times are in ${tz} (${zoneLabel(Date.now(), tz)}).`,
    ...items.map((it) => `${it.title}: ${it.from ? rowWhen(it.from, tz) : "no due date"} → ${rowWhen(it.due_at, tz)}`),
  ];
  const warnings: string[] = [];
  if (skipped.length) warnings.push(`Left alone, no due date: ${skipped.join(", ")}.`);
  if (items.some((it) => Date.parse(it.due_at) < lookups.now())) warnings.push("Some new due dates are already in the past.");
  const published = items.filter((it) => it.published).length;
  let notifies: Prepared["notifies"] = "none";
  if (published) {
    const n = notice("assignment_updated", await lookups.activeStudents(ctx), lookups);
    notifies = n.notifies;
    if (n.notifies !== "none") warnings.push(`${published} of these ${published === 1 ? "is" : "are"} published: ${n.warning.replace(" a notification", " a notification for each")}`);
  }

  return {
    op: "move",
    input: { items: items.map(({ id, title, due_at }) => ({ id, title, due_at })) },
    title: `Move ${items.length} due date${items.length === 1 ? "" : "s"}`,
    summary,
    warnings,
    notifies,
    targets: items.map((it) => ({ kind: "assignment", id: it.id, title: it.title })),
  };
}

async function executeBulk(payload: ProposalPayload): Promise<Outcome> {
  const items = (payload.input.items ?? []) as { id: string; title: string; due_at: string }[];
  const results: { title: string; ok: boolean; message: string }[] = [];
  // One at a time, in order: each is its own action with its own checks, and
  // a failure in the middle is reported beside the ones that worked.
  for (const it of items) {
    const r = await updateAssignmentAction(payload.portal_id, it.id, { due_at: it.due_at });
    results.push({ title: it.title, ok: r.ok, message: r.ok ? "Moved." : r.message });
  }
  const done = results.filter((r) => r.ok).length;
  if (done === 0) return { ok: false, message: results[0]?.message ?? "None of the due dates could be moved.", results };
  return {
    ok: true,
    message: done === results.length ? `Moved ${done} due date${done === 1 ? "" : "s"}.` : `Moved ${done} of ${results.length} due dates. The others were left as they were.`,
    links: [{ label: "Assignments", href: `/p/${payload.slug}/assignments` }],
    results,
  };
}

export function dueDatesTool(lookups: AssignmentLookups = realAssignmentLookups): ProposalTool {
  return {
    kind: "assignment",
    definition: {
      name: "propose_due_dates",
      description:
        "Propose moving up to 20 due dates at once: by id or every assignment in a class; shift by days/hours (keeps each time of day), or set one date.",
      input_schema: {
        type: "object",
        properties: {
          assignment_ids: { type: "array", items: { type: "string" } },
          class_id: { type: "string", description: "Instead of ids" },
          shift_days: { type: "integer" },
          shift_hours: { type: "integer" },
          set_date: { type: "string", description: "YYYY-MM-DD" },
          set_time: { type: "string", description: "HH:MM" },
        },
        additionalProperties: false,
      },
    },
    label: () => "Drafted due-date changes",
    prepare: (ctx, raw) => prepareBulk(ctx, raw, lookups),
    execute: executeBulk,
  };
}
