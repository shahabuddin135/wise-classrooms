import "server-only";
import { z } from "zod";
import { createSeriesAction, deleteSeriesAction, updateSeriesAction } from "@/lib/actions/schedule";
import { seriesCreateSchema, type SeriesInput } from "@/lib/validation";
import { createClient } from "@/lib/supabase/server";
import { offsetMinutes } from "@/lib/datetime";
import { describeRule, expandSeries, parseRule, WEEKDAYS, type Rule } from "@/lib/schedule/recurrence";
import { planSeriesUpdate, type PlanSession } from "@/lib/schedule/series-plan";
import type { ToolContext } from "../tool-types";
import { dateStr, dropEmpty, firstIssue, longWhen, notice, q, realLookups, timeStr, type Lookups } from "./helpers";
import { refuse, type Outcome, type Prepared, type ProposalTool, type Refusal } from "./types";
import type { ProposalPayload } from "./token";

/**
 * propose_series: recurring classes (create, change, end).
 *
 * Every preview is computed by the same pure functions the actions use:
 * expandSeries for what a rule produces, planSeriesUpdate for what an edit does
 * to the classes already there. So "retimes 6, adds 2, keeps 1 because work is
 * attached" on the card is what approval does, not an estimate. The rule the
 * schedule already guarantees still holds here: an edit never deletes a class
 * that has work attached, and never touches a past, moved, cancelled or
 * hand-edited class.
 */

export type SeriesRow = {
  id: string;
  title_prefix: string;
  rrule: string;
  start_date: string;
  start_time: string;
  duration_minutes: number;
  timezone: string;
  meet_url: string | null;
};

export type SeriesLookups = Lookups & {
  findSeries(ctx: ToolContext, id: string): Promise<SeriesRow | null>;
  seriesSessions(ctx: ToolContext, seriesId: string): Promise<PlanSession[]>;
  withContent(ctx: ToolContext, ids: string[]): Promise<Set<string>>;
};

const isUuid = (s: string) => z.string().uuid().safeParse(s).success;

export const realSeriesLookups: SeriesLookups = {
  ...realLookups,
  async findSeries(ctx, id) {
    if (!isUuid(id)) return null;
    const supabase = await createClient();
    const { data } = await supabase
      .from("class_series")
      .select("id, title_prefix, rrule, start_date, start_time, duration_minutes, timezone, meet_url")
      .eq("portal_id", ctx.portalId)
      .eq("id", id)
      .maybeSingle<SeriesRow>();
    return data ?? null;
  },
  async seriesSessions(ctx, seriesId) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("class_sessions")
      .select("id, starts_at, duration_minutes, meet_url, status, detached")
      .eq("portal_id", ctx.portalId)
      .eq("series_id", seriesId)
      .limit(400)
      .returns<(Omit<PlanSession, "detached"> & { detached: boolean | null })[]>();
    return (data ?? []).map((s) => ({ ...s, detached: s.detached ?? false }));
  },
  async withContent(ctx, ids) {
    if (ids.length === 0) return new Set();
    const supabase = await createClient();
    const tables = ["assignments", "resources", "media_items"] as const;
    const results = await Promise.all(tables.map((t) => supabase.from(t).select("class_session_id").eq("portal_id", ctx.portalId).in("class_session_id", ids)));
    const out = new Set<string>();
    for (const { data } of results) for (const r of (data ?? []) as { class_session_id: string | null }[]) if (r.class_session_id) out.add(r.class_session_id);
    return out;
  },
};

const OPS = ["create", "update", "end"] as const;
const inputSchema = z.preprocess(
  dropEmpty,
  z.object({
    op: z.enum(OPS),
    series_id: z.string().trim().optional(),
    name: z.string().trim().min(1).max(80).optional(),
    days: z.array(z.enum(WEEKDAYS)).min(1).max(7).optional(),
    daily: z.boolean().optional(),
    every_weeks: z.coerce.number().int().min(1).max(8).optional(),
    start_date: dateStr.optional(),
    time: timeStr.optional(),
    duration_minutes: z.coerce.number().int().min(5).max(600).optional(),
    until_date: dateStr.optional(),
    count: z.coerce.number().int().min(1).max(200).optional(),
    meet_url: z.string().trim().max(500).optional(),
    publish: z.boolean().optional(),
    remove_future: z.boolean().optional(),
  })
);
type Input = z.infer<typeof inputSchema>;

const ruleOf = (s: SeriesInput): Rule => ({
  freq: s.freq,
  interval: s.interval,
  byDay: s.freq === "WEEKLY" ? s.days : [],
  until: s.until ?? null,
  count: s.count ?? null,
});

/** Start instants, or a refusal the teacher can act on. */
function starts(s: SeriesInput): { ok: true; value: number[] } | { ok: false; why: string } {
  const r = expandSeries({ rule: ruleOf(s), startDate: s.start_date, startTime: s.start_time, timeZone: s.timezone });
  if (!r.ok) return { ok: false, why: r.error };
  if (r.value.truncated) return { ok: false, why: "That would be more than 200 classes. Pick an earlier end date or fewer classes." };
  if (r.value.starts.length === 0) return { ok: false, why: "That rule doesn't produce any classes." };
  return { ok: true, value: r.value.starts };
}

/** A warning when the clocks change inside the series (each class keeps its wall-clock time). */
function dstNote(list: number[], tz: string): string[] {
  const offsets = new Set(list.map((ms) => offsetMinutes(ms, tz)));
  return offsets.size > 1 ? ["The clocks change during this series. Each class keeps its local start time."] : [];
}

function validate(candidate: unknown): { ok: true; value: SeriesInput } | Refusal {
  const parsed = seriesCreateSchema.safeParse(candidate);
  return parsed.success ? { ok: true, value: parsed.data } : refuse(firstIssue(parsed.error));
}

async function prepareCreate(ctx: ToolContext, i: Input, lookups: SeriesLookups): Promise<Prepared | Refusal> {
  if (!i.start_date || !i.time) return refuse("A series needs a first date and a start time.");
  if (!i.duration_minutes) return refuse("A series needs a class length in minutes.");
  if (!i.daily && !i.days?.length) return refuse("Say which days, e.g. [\"SA\", \"SU\"].");
  if (!!i.until_date === !!i.count) return refuse("Give either an end date (until_date) or a number of classes (count).");
  if (i.publish === undefined) return refuse("publish is required: should students see these classes now?");

  const v = validate({
    title_prefix: i.name ?? "Class",
    freq: i.daily ? "DAILY" : "WEEKLY",
    days: i.daily ? [] : i.days,
    interval: i.every_weeks ?? 1,
    start_date: i.start_date,
    start_time: i.time,
    until: i.until_date ?? null,
    count: i.count ?? null,
    duration_minutes: i.duration_minutes,
    timezone: ctx.timeZone,
    meet_url: i.meet_url ?? null,
    is_published: i.publish,
  });
  if ("refused" in v) return v;
  const s = v.value;
  const list = starts(s);
  if (!list.ok) return refuse(list.why);

  const tz = ctx.timeZone;
  const summary = [
    `Series: ${q(s.title_prefix)}, ${describeRule(ruleOf(s), s.start_time)}`,
    `${list.value.length} classes of ${s.duration_minutes} minutes`,
    `First: ${longWhen(list.value[0]!, tz)}`,
    `Last: ${longWhen(list.value.at(-1)!, tz)}`,
    s.is_published ? "Students can see them" : "Hidden from students until you publish them",
  ];
  const warnings = dstNote(list.value, tz);
  if (list.value[0]! < lookups.now()) warnings.push("Some of those dates are already in the past.");
  let notifies: Prepared["notifies"] = "none";
  if (s.is_published) {
    const n = notice("class_scheduled", await lookups.activeStudents(ctx), lookups);
    notifies = n.notifies;
    warnings.push(n.warning.replace("a notification", "one notification for the whole series"));
  }
  return {
    op: "create",
    input: s as unknown as Record<string, unknown>,
    title: `Schedule ${list.value.length} classes: ${q(s.title_prefix)}`,
    summary,
    warnings,
    notifies,
    targets: [{ kind: "class", id: null, title: s.title_prefix }],
  };
}

/** The series as it stands, in the shape its schema takes. */
function currentInput(row: SeriesRow): SeriesInput | null {
  const rule = parseRule(row.rrule);
  if (!rule.ok) return null;
  return {
    title_prefix: row.title_prefix,
    freq: rule.value.freq,
    days: rule.value.byDay,
    interval: rule.value.interval,
    start_date: row.start_date,
    start_time: row.start_time.slice(0, 5),
    until: rule.value.until,
    count: rule.value.count,
    duration_minutes: row.duration_minutes,
    timezone: row.timezone,
    meet_url: row.meet_url,
    is_published: true,
  };
}

async function prepareUpdate(ctx: ToolContext, row: SeriesRow, i: Input, lookups: SeriesLookups): Promise<Prepared | Refusal> {
  const now = currentInput(row);
  if (!now) return refuse("That series' rule couldn't be read, so it can't be changed from here.");
  const endChanged = i.until_date !== undefined || i.count !== undefined;
  const v = validate({
    ...now,
    title_prefix: i.name ?? now.title_prefix,
    freq: i.daily === undefined ? now.freq : i.daily ? "DAILY" : "WEEKLY",
    days: i.days ?? now.days,
    interval: i.every_weeks ?? now.interval,
    start_date: i.start_date ?? now.start_date,
    start_time: i.time ?? now.start_time,
    until: endChanged ? (i.until_date ?? null) : now.until,
    count: endChanged ? (i.count ?? null) : now.count,
    duration_minutes: i.duration_minutes ?? now.duration_minutes,
    meet_url: i.meet_url ?? now.meet_url,
    is_published: i.publish ?? true,
  });
  if ("refused" in v) return v;
  const next = v.value;
  const list = starts(next);
  if (!list.ok) return refuse(list.why);

  // Exactly what updateSeriesAction will do, with the same inputs.
  const sessions = await lookups.seriesSessions(ctx, row.id);
  const clock = lookups.now();

  // Known scheduler issue: the planner pairs the classes it may change with
  // the new times in date order, and doesn't reserve the slot a moved,
  // cancelled or hand-edited class still occupies. With one of those coming
  // up, every class after it would shift a week and the empty slot would get a
  // new class. Until the planner matches by slot, the agent won't do it.
  const blocked = sessions.filter((s) => Date.parse(s.starts_at) > clock && (s.status !== "scheduled" || s.detached));
  if (blocked.length) {
    return refuse(
      `${blocked.length === 1 ? "1 upcoming class" : `${blocked.length} upcoming classes`} in this series ${blocked.length === 1 ? "was" : "were"} moved, cancelled or edited by hand. Changing the whole series now would shift the classes after ${blocked.length === 1 ? "it" : "them"} by a week, so the agent won't.`,
      "Change the classes one at a time with propose_class, or end this series and create a new one."
    );
  }
  const candidates = sessions.filter((s) => Date.parse(s.starts_at) > clock && s.status === "scheduled" && !s.detached).map((s) => s.id);
  const content = await lookups.withContent(ctx, candidates);
  const plan = planSeriesUpdate({ sessions, newStarts: list.value, now: clock, durationMinutes: next.duration_minutes, oldMeetUrl: row.meet_url, newMeetUrl: next.meet_url ?? null, hasContent: (id) => content.has(id) });
  const changes = plan.retime.length + plan.insert.length + plan.remove.length + plan.detach.length;
  if (changes === 0 && next.title_prefix === now.title_prefix) return refuse("That wouldn't change any class in the series.");

  const summary = [
    `Series: ${q(row.title_prefix)} → ${describeRule(ruleOf(next), next.start_time)}, ${next.duration_minutes} minutes`,
    `Re-timed: ${plan.retime.length}`,
    `New classes: ${plan.insert.length}`,
    `Removed: ${plan.remove.length}`,
  ];
  if (plan.detach.length) summary.push(`Kept, because work is attached: ${plan.detach.length} (they become ordinary classes)`);
  summary.push(`Untouched (past, moved, cancelled or edited by hand): ${plan.untouched.length}`);
  const warnings = dstNote(list.value, ctx.timeZone);
  let notifies: Prepared["notifies"] = "none";
  if (plan.retime.length + plan.insert.length + plan.remove.length > 0) {
    const n = notice("class_rescheduled", await lookups.activeStudents(ctx), lookups);
    notifies = n.notifies;
    warnings.push(n.warning.replace("a notification", "one 'class times changed' notification"));
  }
  return {
    op: "update",
    input: { series_id: row.id, series: next, expect: { retimed: plan.retime.length, added: plan.insert.length, removed: plan.remove.length, kept: plan.detach.length } },
    title: `Change the ${q(row.title_prefix)} series`,
    summary,
    warnings,
    notifies,
    targets: [{ kind: "class", id: row.id, title: row.title_prefix }],
  };
}

async function prepareEnd(ctx: ToolContext, row: SeriesRow, i: Input, lookups: SeriesLookups): Promise<Prepared | Refusal> {
  const sessions = await lookups.seriesSessions(ctx, row.id);
  const clock = lookups.now();
  const future = sessions.filter((s) => Date.parse(s.starts_at) > clock && s.status === "scheduled" && !s.detached).map((s) => s.id);
  const content = await lookups.withContent(ctx, future);
  const removable = future.filter((id) => !content.has(id)).length;
  const summary = [`Ends the ${q(row.title_prefix)} series (${sessions.length} classes so far).`];
  if (i.remove_future) {
    summary.push(`Removes ${removable} future class${removable === 1 ? "" : "es"} with nothing attached.`);
    if (future.length - removable > 0) summary.push(`Keeps ${future.length - removable} future class${future.length - removable === 1 ? "" : "es"} that have work attached.`);
  } else {
    summary.push("Every class stays on the schedule as an ordinary class; nothing is deleted.");
  }
  return {
    op: "end",
    input: { series_id: row.id, remove_future: !!i.remove_future },
    title: `End the ${q(row.title_prefix)} series`,
    summary,
    warnings: i.remove_future && removable ? ["Removed classes don't notify students, so tell them if they were expecting those."] : [],
    notifies: "none",
    targets: [{ kind: "class", id: row.id, title: row.title_prefix }],
  };
}

async function execute(payload: ProposalPayload): Promise<Outcome> {
  const portal = payload.portal_id;
  const classes = [{ label: "Classes", href: `/p/${payload.slug}/classes` }];
  if (payload.op === "create") {
    const r = await createSeriesAction(portal, payload.input);
    return r.ok ? { ok: true, message: `Scheduled ${r.data.created} classes.`, links: classes } : { ok: false, message: r.message, fieldErrors: r.fieldErrors };
  }
  const input = payload.input as { series_id: string; series?: SeriesInput; remove_future?: boolean };
  if (payload.op === "update") {
    const r = await updateSeriesAction(portal, input.series_id, input.series);
    if (!r.ok) return { ok: false, message: r.message, fieldErrors: r.fieldErrors };
    const { retimed, added, removed, kept } = r.data;
    return { ok: true, message: `Series changed: ${retimed} re-timed, ${added} added, ${removed} removed${kept ? `, ${kept} kept because work is attached` : ""}.`, links: classes };
  }
  const r = await deleteSeriesAction(portal, input.series_id, { removeFuture: !!input.remove_future });
  return r.ok ? { ok: true, message: `Series ended${r.data.removed ? `; ${r.data.removed} future classes removed` : ""}.`, links: classes } : { ok: false, message: r.message };
}

export function seriesTool(lookups: SeriesLookups = realSeriesLookups): ProposalTool {
  return {
    kind: "class",
    definition: {
      name: "propose_series",
      description:
        "Propose recurring classes: create, update (time, days, length, end) or end a series. Classes with work attached are never removed.",
      input_schema: {
        type: "object",
        properties: {
          op: { type: "string", enum: [...OPS] },
          series_id: { type: "string" },
          name: { type: "string", description: "Classes become '<name> 1', '<name> 2'" },
          days: { type: "array", items: { type: "string", enum: [...WEEKDAYS] } },
          daily: { type: "boolean" },
          every_weeks: { type: "integer" },
          start_date: { type: "string", description: "YYYY-MM-DD" },
          time: { type: "string", description: "HH:MM" },
          duration_minutes: { type: "integer" },
          until_date: { type: "string", description: "YYYY-MM-DD; or count" },
          count: { type: "integer" },
          meet_url: { type: "string" },
          publish: { type: "boolean", description: "create: required" },
          remove_future: { type: "boolean", description: "end: remove future empty classes" },
        },
        required: ["op"],
        additionalProperties: false,
      },
    },
    label: () => "Drafted a series change",
    async prepare(ctx, raw) {
      const parsed = inputSchema.safeParse(raw);
      if (!parsed.success) return refuse(firstIssue(parsed.error));
      const i = parsed.data;
      if (i.op === "create") return prepareCreate(ctx, i, lookups);
      if (!i.series_id) return refuse("series_id is required.", "Use list_class_series to find it.");
      const row = await lookups.findSeries(ctx, i.series_id);
      if (!row) return refuse("That series isn't in this classroom.", "Use list_class_series to find it.");
      return i.op === "update" ? prepareUpdate(ctx, row, i, lookups) : prepareEnd(ctx, row, i, lookups);
    },
    execute,
  };
}
