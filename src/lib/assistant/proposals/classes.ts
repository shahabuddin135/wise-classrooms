import "server-only";
import { z } from "zod";
import { cancelClassAction, createClassAction, deleteClassAction, restoreClassAction, updateClassAction } from "@/lib/actions/schedule";
import { classCreateSchema, classUpdateSchema } from "@/lib/validation";
import { createClient } from "@/lib/supabase/server";
import { zoneLabel } from "@/lib/datetime";
import type { ToolContext } from "../tool-types";
import { dateStr, dropEmpty, firstIssue, longWhen, notice, q, realLookups, rowWhen, shiftInZone, timeOfDay, timeStr, zoned, type Lookups } from "./helpers";
import { refuse, type Outcome, type Prepared, type ProposalTool, type Refusal } from "./types";
import type { ProposalPayload } from "./token";

/**
 * propose_class and propose_classes_bulk: the schedule.
 *
 * Every rule here is one the schedule actions already enforce, checked early
 * so the card never promises what approval would refuse: moving a class needs
 * a reason students will read; moving it back to its original slot clears the
 * move; a class moved or re-timed by hand leaves its weekly series; deleting a
 * class never deletes its work, which goes back to the whole classroom.
 */

export type ClassRow = {
  id: string;
  title: string;
  topic: string | null;
  starts_at: string;
  duration_minutes: number;
  status: "scheduled" | "rescheduled" | "cancelled";
  status_reason: string | null;
  moved_from: string | null;
  is_published: boolean;
  meet_url: string | null;
  series_id: string | null;
  detached: boolean | null;
};

export type ClassLookups = Lookups & {
  findSession(ctx: ToolContext, id: string): Promise<ClassRow | null>;
  /** Classes in this classroom starting within 12 hours either side of an instant. */
  classesNear(ctx: ToolContext, ms: number): Promise<ClassRow[]>;
  defaultMeetUrl(ctx: ToolContext): Promise<string | null>;
  attachedWork(ctx: ToolContext, classId: string): Promise<string[]>;
};

const COLUMNS = "id, title, topic, starts_at, duration_minutes, status, status_reason, moved_from, is_published, meet_url, series_id, detached";
const isUuid = (s: string) => z.string().uuid().safeParse(s).success;

export const realClassLookups: ClassLookups = {
  ...realLookups,
  async findSession(ctx, id) {
    if (!isUuid(id)) return null;
    const supabase = await createClient();
    const { data } = await supabase.from("class_sessions").select(COLUMNS).eq("portal_id", ctx.portalId).eq("id", id).maybeSingle<ClassRow>();
    return data ?? null;
  },
  async classesNear(ctx, ms) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("class_sessions")
      .select(COLUMNS)
      .eq("portal_id", ctx.portalId)
      .gte("starts_at", new Date(ms - 12 * 3_600_000).toISOString())
      .lte("starts_at", new Date(ms + 12 * 3_600_000).toISOString())
      .limit(50)
      .returns<ClassRow[]>();
    return data ?? [];
  },
  async defaultMeetUrl(ctx) {
    const supabase = await createClient();
    const { data } = await supabase.from("portals").select("default_meet_url").eq("id", ctx.portalId).maybeSingle<{ default_meet_url: string | null }>();
    return data?.default_meet_url ?? null;
  },
  async attachedWork(ctx, classId) {
    const supabase = await createClient();
    const tables = ["assignments", "resources", "media_items"] as const;
    const results = await Promise.all(tables.map((t) => supabase.from(t).select("title").eq("portal_id", ctx.portalId).eq("class_session_id", classId).limit(50)));
    return results.flatMap((r) => ((r.data ?? []) as { title: string }[]).map((x) => x.title));
  },
};

const endOf = (c: Pick<ClassRow, "starts_at" | "duration_minutes">) => Date.parse(c.starts_at) + c.duration_minutes * 60_000;
/** The same rule the schedule actions use before telling students anything. */
const affectsStudents = (c: Pick<ClassRow, "is_published" | "starts_at" | "duration_minutes">, now: number) => c.is_published && endOf(c) > now;
const inSeries = (c: ClassRow) => !!c.series_id && !c.detached;

async function overlaps(ctx: ToolContext, lookups: ClassLookups, start: number, minutes: number, exceptId?: string) {
  const end = start + minutes * 60_000;
  const near = await lookups.classesNear(ctx, start);
  // Touching is not overlapping: a class ending at 8:00 and one starting at 8:00 are fine.
  return near.filter((c) => c.id !== exceptId && c.status !== "cancelled" && Date.parse(c.starts_at) < end && endOf(c) > start);
}

const overlapWarning = (list: ClassRow[], tz: string) =>
  list.length ? [`Overlaps ${list.map((c) => `${q(c.title)} (${rowWhen(c.starts_at, tz)})`).join(", ")}.`] : [];

const OPS = ["create", "update", "move", "cancel", "restore", "delete"] as const;
type Op = (typeof OPS)[number];

const inputSchema = z.preprocess(
  dropEmpty,
  z.object({
    op: z.enum(OPS),
    class_id: z.string().trim().optional(),
    title: z.string().trim().min(1).max(140).optional(),
    topic: z.string().trim().max(300).optional(),
    date: dateStr.optional(),
    time: timeStr.optional(),
    shift_days: z.coerce.number().int().min(-60).max(60).optional(),
    shift_hours: z.coerce.number().int().min(-48).max(48).optional(),
    duration_minutes: z.coerce.number().int().min(5).max(600).optional(),
    meet_url: z.string().trim().max(500).optional(),
    publish: z.boolean().optional(),
    reason: z.string().trim().max(300).optional(),
  })
);
type Input = z.infer<typeof inputSchema>;

const target = (c: { id: string | null; title: string }) => ({ kind: "class", id: c.id, title: c.title });

async function prepareCreate(ctx: ToolContext, i: Input, lookups: ClassLookups): Promise<Prepared | Refusal> {
  if (!i.title) return refuse("A class needs a title.");
  if (!i.date || !i.time) return refuse("A class needs a date and a start time.", "Ask the teacher when it starts.");
  if (!i.duration_minutes) return refuse("A class needs a length in minutes.", "Ask how long it runs.");
  if (i.publish === undefined) return refuse("publish is required: should students see this class now?", "Ask the teacher, or use false to keep it hidden.");
  const start = zoned(i.date, i.time, ctx.timeZone);
  if (start === null) return refuse(`${i.date} ${i.time} is not a real date and time.`);

  const meet = i.meet_url ?? (await lookups.defaultMeetUrl(ctx));
  const parsed = classCreateSchema.safeParse({
    title: i.title,
    topic: i.topic,
    starts_at: new Date(start).toISOString(),
    duration_minutes: i.duration_minutes,
    meet_url: meet ?? null,
    is_published: i.publish,
  });
  if (!parsed.success) return refuse(firstIssue(parsed.error));
  const input = parsed.data;
  const tz = ctx.timeZone;

  const summary = [
    `Class: ${q(input.title)}${input.topic ? ` · ${input.topic}` : ""}`,
    `Starts: ${longWhen(input.starts_at, tz)}`,
    `Length: ${input.duration_minutes} minutes`,
    input.meet_url ? `Meeting link: ${input.meet_url}${i.meet_url ? "" : " (the classroom's default)"}` : "Meeting link: none yet",
    input.is_published ? "Students can see it" : "Hidden from students until you publish it",
  ];
  const warnings = [...overlapWarning(await overlaps(ctx, lookups, start, input.duration_minutes), tz)];
  if (start < lookups.now()) warnings.push("That start time is already in the past.");
  let notifies: Prepared["notifies"] = "none";
  if (affectsStudents({ is_published: input.is_published, starts_at: input.starts_at, duration_minutes: input.duration_minutes }, lookups.now())) {
    const n = notice("class_scheduled", await lookups.activeStudents(ctx), lookups);
    notifies = n.notifies;
    warnings.push(n.warning);
  }
  return { op: "create", input: input as unknown as Record<string, unknown>, title: `Schedule ${q(input.title)}`, summary, warnings, notifies, targets: [target({ id: null, title: input.title })] };
}

async function prepareUpdate(ctx: ToolContext, c: ClassRow, i: Input, lookups: ClassLookups): Promise<Prepared | Refusal> {
  if (i.date || i.time || i.shift_days || i.shift_hours) {
    return refuse("Changing when a class starts is a move, and a move needs a reason students will see.", "Use op move with the new time and a reason.");
  }
  const patch: Record<string, unknown> = {};
  const lines: string[] = [];
  if (i.title && i.title !== c.title) (patch.title = i.title), lines.push(`Title: ${q(c.title)} → ${q(i.title)}`);
  if (i.topic !== undefined && i.topic !== (c.topic ?? "")) (patch.topic = i.topic), lines.push(`Topic: ${i.topic || "none"}`);
  if (i.duration_minutes && i.duration_minutes !== c.duration_minutes) (patch.duration_minutes = i.duration_minutes), lines.push(`Length: ${c.duration_minutes} → ${i.duration_minutes} minutes`);
  if (i.meet_url !== undefined && i.meet_url !== (c.meet_url ?? "")) (patch.meet_url = i.meet_url), lines.push(`Meeting link: ${i.meet_url}`);
  if (i.publish !== undefined && i.publish !== c.is_published) (patch.is_published = i.publish), lines.push(i.publish ? "Students can now see it" : "Hidden from students");
  if (lines.length === 0) return refuse(`Nothing to change: ${q(c.title)} already looks like that.`);
  const parsed = classUpdateSchema.safeParse(patch);
  if (!parsed.success) return refuse(firstIssue(parsed.error));

  const warnings: string[] = [];
  if (patch.duration_minutes && inSeries(c)) warnings.push("Changing its length takes it out of its weekly series: series changes won't re-time it any more.");
  if (patch.duration_minutes) warnings.push(...overlapWarning(await overlaps(ctx, lookups, Date.parse(c.starts_at), Number(patch.duration_minutes), c.id), ctx.timeZone));
  let notifies: Prepared["notifies"] = "none";
  if (patch.is_published === true && affectsStudents({ ...c, is_published: true }, lookups.now())) {
    const n = notice("class_scheduled", await lookups.activeStudents(ctx), lookups);
    notifies = n.notifies;
    warnings.push(n.warning);
  }
  return { op: "update", input: { class_id: c.id, patch: parsed.data }, title: `Change ${q(c.title)}`, summary: lines, warnings, notifies, targets: [target(c)] };
}

function newStart(c: ClassRow, i: Pick<Input, "date" | "time" | "shift_days" | "shift_hours">, tz: string): number | null {
  if (i.date || i.time) {
    const date = i.date ?? new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(Date.parse(c.starts_at));
    return zoned(date, i.time ?? timeOfDay(c.starts_at, tz), tz);
  }
  if (i.shift_days || i.shift_hours) return shiftInZone(c.starts_at, i.shift_days ?? 0, i.shift_hours ?? 0, tz);
  return null;
}

async function prepareMove(ctx: ToolContext, c: ClassRow, i: Input, lookups: ClassLookups): Promise<Prepared | Refusal> {
  const tz = ctx.timeZone;
  const next = newStart(c, i, tz);
  if (next === null) return refuse(i.date || i.time || i.shift_days || i.shift_hours ? "That isn't a real date and time." : "Say where it moves: date and time, or shift_days / shift_hours.");
  if (next === Date.parse(c.starts_at)) return refuse(`${q(c.title)} already starts then.`);
  const backToOriginal = !!c.moved_from && Date.parse(c.moved_from) === next;
  if (!backToOriginal && !i.reason) return refuse("Moving a class needs a reason, which students will see.", "Ask the teacher why it's moving.");

  const iso = new Date(next).toISOString();
  const summary = [`Starts: ${longWhen(c.starts_at, tz)} → ${longWhen(iso, tz)}`];
  if (backToOriginal) summary.push("Back in its original slot, so it is no longer marked as moved.");
  else summary.push(`Reason students see: ${i.reason}`);
  const warnings = [...overlapWarning(await overlaps(ctx, lookups, next, c.duration_minutes, c.id), tz)];
  if (next < lookups.now()) warnings.push("The new time is already in the past.");
  if (inSeries(c)) warnings.push("Moving it by hand takes it out of its weekly series.");
  let notifies: Prepared["notifies"] = "none";
  if (!backToOriginal && affectsStudents({ ...c, starts_at: iso }, lookups.now())) {
    const n = notice("class_rescheduled", await lookups.activeStudents(ctx), lookups);
    notifies = n.notifies;
    warnings.push(n.warning.replace("a notification", "a 'class moved' notification"));
  }
  return {
    op: "move",
    input: { class_id: c.id, patch: { starts_at: iso, ...(i.reason ? { reason: i.reason } : {}) } },
    title: `Move ${q(c.title)}`,
    summary,
    warnings,
    notifies,
    targets: [target(c)],
  };
}

async function prepareCancelRestore(ctx: ToolContext, c: ClassRow, op: "cancel" | "restore", i: Input, lookups: ClassLookups): Promise<Prepared | Refusal> {
  const tz = ctx.timeZone;
  if (op === "cancel") {
    if (c.status === "cancelled") return refuse(`${q(c.title)} is already cancelled.`);
    if (!i.reason) return refuse("Cancelling needs a reason, which students will see.", "Ask the teacher why.");
    const warnings = ["Work, resources and recordings attached to it stay on the class."];
    let notifies: Prepared["notifies"] = "none";
    if (affectsStudents(c, lookups.now())) {
      const n = notice("class_cancelled", await lookups.activeStudents(ctx), lookups);
      notifies = n.notifies;
      warnings.unshift(n.warning.replace("a notification", "a 'class cancelled' notification"));
    }
    return { op, input: { class_id: c.id, reason: i.reason }, title: `Cancel ${q(c.title)}`, summary: [`Class: ${q(c.title)}, ${longWhen(c.starts_at, tz)}`, `Reason students see: ${i.reason}`], warnings, notifies, targets: [target(c)] };
  }
  if (c.status !== "cancelled") return refuse(`${q(c.title)} isn't cancelled, so there's nothing to restore.`);
  let notifies: Prepared["notifies"] = "none";
  const warnings: string[] = [];
  if (affectsStudents(c, lookups.now())) {
    const n = notice("class_scheduled", await lookups.activeStudents(ctx), lookups);
    notifies = n.notifies;
    warnings.push(n.warning);
  }
  return { op, input: { class_id: c.id }, title: `Restore ${q(c.title)}`, summary: [`Class: ${q(c.title)}, ${longWhen(c.starts_at, tz)}`, "Back on the schedule."], warnings, notifies, targets: [target(c)] };
}

async function prepareDelete(ctx: ToolContext, c: ClassRow, lookups: ClassLookups): Promise<Prepared | Refusal> {
  const work = await lookups.attachedWork(ctx, c.id);
  const summary = [`Deletes ${q(c.title)} (${longWhen(c.starts_at, ctx.timeZone)}).`];
  if (work.length) {
    const shown = work.slice(0, 5).map(q).join(", ");
    summary.push(`Nothing attached is deleted. These go back to the whole classroom: ${shown}${work.length > 5 ? ` and ${work.length - 5} more` : ""}.`);
  }
  const warnings: string[] = [];
  if (endOf(c) < lookups.now()) warnings.push("This class has already happened; deleting it removes its record from the schedule.");
  else warnings.push("To keep it on the schedule with a reason for students, cancel it instead.");
  return { op: "delete", input: { class_id: c.id }, title: `Delete ${q(c.title)}`, summary, warnings, notifies: "none", targets: [target(c)] };
}

async function executeClass(payload: ProposalPayload): Promise<Outcome> {
  const portal = payload.portal_id;
  const input = payload.input as { class_id?: string; patch?: unknown; reason?: string };
  const title = payload.targets[0]?.title ?? "the class";
  const classLink = (id: string) => [{ label: "Open the class", href: `/p/${payload.slug}/classes/${id}` }];
  let r;
  switch (payload.op as Op) {
    case "create": {
      const created = await createClassAction(portal, payload.input);
      return created.ok ? { ok: true, message: `Scheduled ${q(title)}.`, links: classLink(created.data.id) } : { ok: false, message: created.message, fieldErrors: created.fieldErrors };
    }
    case "update":
    case "move":
      r = await updateClassAction(portal, input.class_id!, input.patch);
      return r.ok ? { ok: true, message: payload.op === "move" ? `Moved ${q(title)}.` : `Updated ${q(title)}.`, links: classLink(input.class_id!) } : { ok: false, message: r.message, fieldErrors: r.fieldErrors };
    case "cancel":
      r = await cancelClassAction(portal, input.class_id!, { reason: input.reason });
      return r.ok ? { ok: true, message: `Cancelled ${q(title)}.`, links: classLink(input.class_id!) } : { ok: false, message: r.message };
    case "restore":
      r = await restoreClassAction(portal, input.class_id!);
      return r.ok ? { ok: true, message: `${q(title)} is back on the schedule.`, links: classLink(input.class_id!) } : { ok: false, message: r.message };
    case "delete":
      r = await deleteClassAction(portal, input.class_id!);
      return r.ok ? { ok: true, message: `Deleted ${q(title)}.`, links: [{ label: "Classes", href: `/p/${payload.slug}/classes` }] } : { ok: false, message: r.message };
    default:
      return { ok: false, message: "That change isn't available." };
  }
}

export function classTool(lookups: ClassLookups = realClassLookups): ProposalTool {
  return {
    kind: "class",
    definition: {
      name: "propose_class",
      description:
        "Propose a change to one class: create, update (details), move (new time + reason), cancel (reason), restore, delete (its work is kept).",
      input_schema: {
        type: "object",
        properties: {
          op: { type: "string", enum: [...OPS] },
          class_id: { type: "string" },
          title: { type: "string" },
          topic: { type: "string" },
          date: { type: "string", description: "YYYY-MM-DD" },
          time: { type: "string", description: "HH:MM" },
          shift_days: { type: "integer" },
          shift_hours: { type: "integer" },
          duration_minutes: { type: "integer" },
          meet_url: { type: "string" },
          publish: { type: "boolean", description: "create: required" },
          reason: { type: "string", description: "move/cancel: shown to students" },
        },
        required: ["op"],
        additionalProperties: false,
      },
    },
    label: (i) => (i.op === "create" ? "Drafted a new class" : "Drafted a class change"),
    async prepare(ctx, raw) {
      const parsed = inputSchema.safeParse(raw);
      if (!parsed.success) return refuse(firstIssue(parsed.error));
      const i = parsed.data;
      if (i.op === "create") return prepareCreate(ctx, i, lookups);
      if (!i.class_id) return refuse("class_id is required.", "Use list_classes to find it.");
      const c = await lookups.findSession(ctx, i.class_id);
      if (!c) return refuse("That class isn't in this classroom.", "Use list_classes to find its id.");
      if (i.op === "update") return prepareUpdate(ctx, c, i, lookups);
      if (i.op === "move") return prepareMove(ctx, c, i, lookups);
      if (i.op === "delete") return prepareDelete(ctx, c, lookups);
      return prepareCancelRestore(ctx, c, i.op, i, lookups);
    },
    execute: executeClass,
  };
}

// ---------------------------------------------------------------------------
// propose_classes_bulk: "no classes next week" in one card
// ---------------------------------------------------------------------------

const BULK_MAX = 20;
const bulkSchema = z.preprocess(
  dropEmpty,
  z.object({
    op: z.enum(["cancel", "restore", "shift"]),
    class_ids: z.array(z.string().trim()).min(1).max(BULK_MAX + 1),
    reason: z.string().trim().max(300).optional(),
    shift_days: z.coerce.number().int().min(-60).max(60).optional(),
    shift_hours: z.coerce.number().int().min(-48).max(48).optional(),
  })
);

async function prepareBulk(ctx: ToolContext, raw: unknown, lookups: ClassLookups): Promise<Prepared | Refusal> {
  const parsed = bulkSchema.safeParse(raw);
  if (!parsed.success) return refuse(firstIssue(parsed.error));
  const b = parsed.data;
  if (b.class_ids.length > BULK_MAX) return refuse(`That's more than ${BULK_MAX} classes for one card.`);
  if ((b.op === "cancel" || b.op === "shift") && !b.reason) return refuse(`${b.op === "cancel" ? "Cancelling" : "Moving"} classes needs a reason, which students will see.`);
  if (b.op === "shift" && !b.shift_days && !b.shift_hours) return refuse("Say how far to move them: shift_days or shift_hours.");

  const tz = ctx.timeZone;
  const rows: ClassRow[] = [];
  for (const id of b.class_ids) {
    const c = await lookups.findSession(ctx, id);
    if (!c) return refuse(`${id} isn't a class in this classroom.`, "Use list_classes for the ids.");
    rows.push(c);
  }
  const now = lookups.now();
  const items: { id: string; title: string; starts_at?: string }[] = [];
  const lines: string[] = [`Times are in ${tz} (${zoneLabel(now, tz)}).`];
  const skipped: string[] = [];
  let affected = 0;
  for (const c of rows) {
    if (b.op === "cancel" && c.status === "cancelled") {
      skipped.push(c.title);
      continue;
    }
    if (b.op === "restore" && c.status !== "cancelled") {
      skipped.push(c.title);
      continue;
    }
    if (b.op === "shift") {
      const next = shiftInZone(c.starts_at, b.shift_days ?? 0, b.shift_hours ?? 0, tz);
      if (next === null) return refuse(`Couldn't work out the new time for ${q(c.title)}.`);
      const iso = new Date(next).toISOString();
      items.push({ id: c.id, title: c.title, starts_at: iso });
      lines.push(`${c.title}: ${rowWhen(c.starts_at, tz)} → ${rowWhen(iso, tz)}`);
    } else {
      items.push({ id: c.id, title: c.title });
      lines.push(`${c.title}: ${rowWhen(c.starts_at, tz)}`);
    }
    if (affectsStudents(c, now)) affected++;
  }
  if (items.length === 0) return refuse(b.op === "cancel" ? "Those are all cancelled already." : b.op === "restore" ? "None of those is cancelled." : "Nothing to move.");
  if (b.reason) lines.push(`Reason students see: ${b.reason}`);

  const warnings: string[] = [];
  if (skipped.length) warnings.push(`Left alone: ${skipped.join(", ")}.`);
  if (b.op === "shift" && rows.some(inSeries)) warnings.push("Classes moved by hand leave their weekly series.");
  let notifies: Prepared["notifies"] = "none";
  if (affected) {
    const type = b.op === "cancel" ? "class_cancelled" : b.op === "restore" ? "class_scheduled" : "class_rescheduled";
    const n = notice(type, await lookups.activeStudents(ctx), lookups);
    notifies = n.notifies;
    if (n.notifies !== "none") warnings.push(`${n.warning.replace(" a notification", " a notification for each class")}`);
  }
  const verb = b.op === "cancel" ? "Cancel" : b.op === "restore" ? "Restore" : "Move";
  return {
    op: b.op,
    input: { items, ...(b.reason ? { reason: b.reason } : {}) },
    title: `${verb} ${items.length} class${items.length === 1 ? "" : "es"}`,
    summary: lines,
    warnings,
    notifies,
    targets: items.map((it) => target(it)),
  };
}

async function executeBulk(payload: ProposalPayload): Promise<Outcome> {
  const { items, reason } = payload.input as { items: { id: string; title: string; starts_at?: string }[]; reason?: string };
  const results: { title: string; ok: boolean; message: string }[] = [];
  for (const it of items) {
    const r =
      payload.op === "cancel"
        ? await cancelClassAction(payload.portal_id, it.id, { reason })
        : payload.op === "restore"
          ? await restoreClassAction(payload.portal_id, it.id)
          : await updateClassAction(payload.portal_id, it.id, { starts_at: it.starts_at, reason });
    results.push({ title: it.title, ok: r.ok, message: r.ok ? "Done." : r.message });
  }
  const done = results.filter((r) => r.ok).length;
  if (done === 0) return { ok: false, message: results[0]?.message ?? "None of those could be changed.", results };
  const verb = payload.op === "cancel" ? "Cancelled" : payload.op === "restore" ? "Restored" : "Moved";
  return {
    ok: true,
    message: done === results.length ? `${verb} ${done} class${done === 1 ? "" : "es"}.` : `${verb} ${done} of ${results.length} classes. The others were left as they were.`,
    links: [{ label: "Classes", href: `/p/${payload.slug}/classes` }],
    results,
  };
}

export function classesBulkTool(lookups: ClassLookups = realClassLookups): ProposalTool {
  return {
    kind: "class",
    definition: {
      name: "propose_classes_bulk",
      description: "Propose cancelling, restoring or shifting up to 20 classes with one reason, e.g. a holiday week.",
      input_schema: {
        type: "object",
        properties: {
          op: { type: "string", enum: ["cancel", "restore", "shift"] },
          class_ids: { type: "array", items: { type: "string" } },
          reason: { type: "string", description: "shown to students" },
          shift_days: { type: "integer" },
          shift_hours: { type: "integer" },
        },
        required: ["op", "class_ids"],
        additionalProperties: false,
      },
    },
    label: () => "Drafted changes to several classes",
    prepare: (ctx, raw) => prepareBulk(ctx, raw, lookups),
    execute: executeBulk,
  };
}
