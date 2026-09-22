import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { link, type ToolDef } from "../tool-types";
import { shortWhen } from "../compact";
import { describeRule, parseRule } from "@/lib/schedule/recurrence";

/**
 * Reads only a teacher needs, to plan and to aim a proposal at the right thing.
 *
 * Counts, not names: "12 of 24 have handed in" is what planning needs, and the
 * names already live on the review page, where the teacher works with them.
 */

const uuid = z.string().uuid();

const assignmentStats: ToolDef = {
  definition: {
    name: "get_assignment_stats",
    description: "How many students have handed in one assignment, and where their work stands: counts only, never names.",
    input_schema: {
      type: "object",
      properties: { assignment_id: { type: "string", description: "From list_assignments." } },
      required: ["assignment_id"],
      additionalProperties: false,
    },
  },
  label: () => "Counted submissions",
  audience: "teacher",
  detail: true,
  run: async (input, ctx) => {
    const { assignment_id } = z.object({ assignment_id: uuid }).parse(input);
    const supabase = await createClient();
    const [{ data: assignment }, { data: subs }, { count: students }] = await Promise.all([
      supabase.from("assignments").select("title, status").eq("portal_id", ctx.portalId).eq("id", assignment_id).maybeSingle<{ title: string; status: string }>(),
      supabase.from("submissions").select("status").eq("portal_id", ctx.portalId).eq("assignment_id", assignment_id).returns<{ status: string }[]>(),
      supabase.from("portal_members").select("user_id", { count: "exact", head: true }).eq("portal_id", ctx.portalId).eq("role", "student").eq("status", "active"),
    ]);
    if (!assignment) return { found: false };
    const by = (s: string) => (subs ?? []).filter((r) => r.status === s).length;
    const handedIn = (subs ?? []).filter((r) => r.status !== "draft").length;
    return {
      assignment: assignment.title,
      status: assignment.status,
      students: students ?? 0,
      handed_in: handedIn,
      not_handed_in: Math.max(0, (students ?? 0) - handedIn),
      waiting_for_review: by("submitted") + by("under_review"),
      needs_changes: by("needs_changes"),
      approved: by("approved"),
      rejected: by("rejected"),
      review_page: link(ctx, `a/${assignment_id}/review`),
    };
  },
};

const listSeries: ToolDef = {
  definition: {
    name: "list_class_series",
    description: "The classroom's recurring class series: each one's rule in words, time, next class and how many are left. Ids for propose_series.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
  label: () => "Checked the weekly schedules",
  audience: "teacher",
  run: async (_input, ctx) => {
    const supabase = await createClient();
    const { data: series, error } = await supabase
      .from("class_series")
      .select("id, title_prefix, rrule, start_time, duration_minutes, timezone")
      .eq("portal_id", ctx.portalId)
      .limit(50)
      .returns<{ id: string; title_prefix: string; rrule: string; start_time: string; duration_minutes: number; timezone: string }[]>();
    if (error) return { available: false, note: "Recurring series aren't set up in this classroom's database yet." };
    if (!series?.length) return { note: "No recurring series. Classes were scheduled one at a time." };
    const { data: upcoming } = await supabase
      .from("class_sessions")
      .select("series_id, starts_at, status")
      .eq("portal_id", ctx.portalId)
      .in("series_id", series.map((s) => s.id))
      .gt("starts_at", new Date().toISOString())
      .order("starts_at", { ascending: true })
      .returns<{ series_id: string; starts_at: string; status: string }[]>();
    return series.map((s) => {
      const rule = parseRule(s.rrule);
      const mine = (upcoming ?? []).filter((c) => c.series_id === s.id && c.status !== "cancelled");
      return {
        id: s.id,
        name: s.title_prefix,
        rule: rule.ok ? describeRule(rule.value, s.start_time.slice(0, 5)) : s.rrule,
        minutes: s.duration_minutes,
        zone: s.timezone,
        next: shortWhen(mine[0]?.starts_at, ctx.timeZone),
        left: mine.length,
      };
    });
  },
};

export const TEACHER_READS: ToolDef[] = [assignmentStats, listSeries];
