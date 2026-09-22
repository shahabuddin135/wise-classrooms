import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = { createSeriesAction: vi.fn(), updateSeriesAction: vi.fn(), deleteSeriesAction: vi.fn() };
vi.mock("@/lib/actions/schedule", () => ({
  createSeriesAction: (...a: unknown[]) => actions.createSeriesAction(...a),
  updateSeriesAction: (...a: unknown[]) => actions.updateSeriesAction(...a),
  deleteSeriesAction: (...a: unknown[]) => actions.deleteSeriesAction(...a),
}));

import { seriesTool, type SeriesLookups, type SeriesRow } from "./series";
import { isRefusal, type Prepared, type Refusal } from "./types";
import { newProposal } from "./token";
import type { ToolContext } from "../tool-types";
import type { PlanSession } from "@/lib/schedule/series-plan";

const ctx: ToolContext = { portalId: "portal-1", slug: "voyagers", role: "owner", timeZone: "Asia/Karachi", userId: "teacher-1" };
const NOW = Date.parse("2026-09-21T12:00:00Z");
const S = "55555555-5555-4555-8555-555555555555";

// Saturdays at 20:00 Karachi (15:00 UTC), eight of them from 26 Sep.
const row: SeriesRow = { id: S, title_prefix: "Class", rrule: "FREQ=WEEKLY;BYDAY=SA;COUNT=8", start_date: "2026-09-26", start_time: "20:00:00", duration_minutes: 90, timezone: "Asia/Karachi", meet_url: null };
const sat = (d: string, over: Partial<PlanSession> = {}): PlanSession => ({ id: `c-${d}`, starts_at: `${d}T15:00:00.000Z`, duration_minutes: 90, meet_url: null, status: "scheduled", detached: false, ...over });
const sessions = [
  sat("2026-09-26"),
  sat("2026-10-03"),
  sat("2026-10-10"),
  sat("2026-10-17"),
  sat("2026-10-24"),
  sat("2026-10-31"),
  sat("2026-11-07"),
  sat("2026-11-14"),
];

function world(over: Partial<SeriesLookups> = {}, list: PlanSession[] = sessions): SeriesLookups {
  return {
    findClass: async () => null,
    activeStudents: async () => 24,
    emailOn: () => true,
    now: () => NOW,
    findSeries: async (_c, id) => (id === S ? row : null),
    seriesSessions: async () => list,
    // The last Saturday has an assignment attached.
    withContent: async (_c, ids) => new Set(ids.filter((id) => id === "c-2026-11-14")),
    ...over,
  };
}

const prep = (input: unknown, lookups = world()) => seriesTool(lookups).prepare(ctx, input);
async function card(input: unknown, lookups = world()): Promise<Prepared> {
  const r = await prep(input, lookups);
  if (isRefusal(r)) throw new Error(`refused: ${r.why}`);
  return r;
}
async function refused(input: unknown, lookups = world()): Promise<Refusal> {
  const r = await prep(input, lookups);
  if (!isRefusal(r)) throw new Error("expected a refusal");
  return r;
}

describe("propose_series · create", () => {
  it("says how many classes, and the first and last, before anything is written", async () => {
    const p = await card({ op: "create", name: "Class", days: ["SA", "SU"], start_date: "2026-10-03", time: "20:00", duration_minutes: 90, count: 16, publish: true });
    expect(p.summary).toContain("16 classes of 90 minutes");
    expect(p.summary.join(" ")).toMatch(/First: Saturday,? 3 October 2026/);
    expect(p.summary.join(" ")).toMatch(/Last: Sunday,? 22 November 2026/);
    expect(p.warnings.join(" ")).toMatch(/one notification for the whole series/);
    expect(p.input).toMatchObject({ timezone: "Asia/Karachi", freq: "WEEKLY", days: ["SA", "SU"], count: 16 });
  });

  it("notes when the clocks change inside the series", async () => {
    const london = { ...ctx, timeZone: "Europe/London" };
    const p = (await seriesTool(world()).prepare(london, { op: "create", days: ["SA"], start_date: "2026-10-17", time: "19:00", duration_minutes: 60, count: 4, publish: false })) as Prepared;
    expect(p.warnings.join(" ")).toMatch(/clocks change/);
  });

  it("refuses what the schedule would refuse", async () => {
    expect((await refused({ op: "create", days: ["SA"], start_date: "2026-10-03", time: "20:00", duration_minutes: 90, publish: true })).why).toMatch(/either an end date/);
    expect((await refused({ op: "create", start_date: "2026-10-03", time: "20:00", duration_minutes: 90, count: 4, publish: true })).why).toMatch(/which days/);
    expect((await refused({ op: "create", days: ["SA"], start_date: "2026-10-03", time: "20:00", duration_minutes: 90, count: 4 })).why).toMatch(/publish is required/);
    expect((await refused({ op: "create", daily: true, start_date: "2026-10-03", time: "20:00", duration_minutes: 90, until_date: "2027-12-31", publish: true })).why).toMatch(/more than 200/);
  });
});

describe("propose_series · update", () => {
  it("previews an edit with the same planner the action runs", async () => {
    // One hour earlier: every future Saturday is re-timed, nothing added or removed.
    const p = await card({ op: "update", series_id: S, time: "19:00" });
    expect(p.summary).toContain("Re-timed: 8");
    expect(p.summary).toContain("New classes: 0");
    expect(p.summary).toContain("Removed: 0");
    expect(p.input).toMatchObject({ series_id: S, expect: { retimed: 8, added: 0, removed: 0, kept: 0 } });
  });

  it("refuses to change a series with a moved or cancelled class ahead, which would shift the rest", async () => {
    // Known scheduler issue (see series.ts): with 3 Oct cancelled, re-timing
    // the series would move 10 Oct to 3 Oct, 17 Oct to 10 Oct, and so on.
    const withCancelled = sessions.map((x) => (x.id === "c-2026-10-03" ? { ...x, status: "cancelled" } : x));
    const r = await refused({ op: "update", series_id: S, time: "19:00" }, world({}, withCancelled));
    expect(r.why).toMatch(/1 upcoming class in this series was moved, cancelled or edited by hand/);
    expect(r.suggestion).toMatch(/one at a time with propose_class/);
  });

  it("never removes a class that has work attached; it keeps it", async () => {
    // Cut the series from 8 to 6: the last two are no longer needed, and the
    // last one has an assignment.
    const p = await card({ op: "update", series_id: S, count: 6 });
    expect(p.summary).toContain("Removed: 1");
    expect(p.summary.join(" ")).toMatch(/Kept, because work is attached: 1/);
  });

  it("refuses an edit that changes nothing", async () => {
    expect((await refused({ op: "update", series_id: S, time: "20:00" })).why).toMatch(/wouldn't change any class/);
  });

  it("needs a series from this classroom", async () => {
    expect((await refused({ op: "update", time: "19:00" })).why).toBe("series_id is required.");
    expect((await refused({ op: "update", series_id: "99999999-9999-4999-8999-999999999999", time: "19:00" })).why).toMatch(/isn't in this classroom/);
  });
});

describe("propose_series · end", () => {
  it("keeps every class by default", async () => {
    expect((await card({ op: "end", series_id: S })).summary.join(" ")).toMatch(/nothing is deleted/);
  });

  it("with remove_future, removes only future classes with nothing attached", async () => {
    const p = await card({ op: "end", series_id: S, remove_future: true });
    expect(p.summary.join(" ")).toMatch(/Removes 7 future classes with nothing attached/);
    expect(p.summary.join(" ")).toMatch(/Keeps 1 future class/);
  });
});

describe("propose_series · approval", () => {
  beforeEach(() => {
    actions.createSeriesAction.mockReset().mockResolvedValue({ ok: true, data: { id: "s-new", created: 16 } });
    actions.updateSeriesAction.mockReset().mockResolvedValue({ ok: true, data: { retimed: 7, added: 0, removed: 0, kept: 0 } });
    actions.deleteSeriesAction.mockReset().mockResolvedValue({ ok: true, data: { removed: 6 } });
  });
  const run = async (input: unknown) => {
    const tool = seriesTool(world());
    const p = (await tool.prepare(ctx, input)) as Prepared;
    return tool.execute(newProposal({ portal_id: "portal-1", slug: "voyagers", user_id: "teacher-1", tool: "propose_series", ...p }, NOW));
  };

  it("create runs createSeriesAction with the validated series", async () => {
    expect(await run({ op: "create", days: ["SA"], start_date: "2026-10-03", time: "20:00", duration_minutes: 90, count: 16, publish: true })).toMatchObject({ ok: true, message: "Scheduled 16 classes." });
    expect(actions.createSeriesAction.mock.calls[0]![1]).toMatchObject({ days: ["SA"], start_time: "20:00", timezone: "Asia/Karachi" });
  });

  it("update runs updateSeriesAction with the merged series", async () => {
    await run({ op: "update", series_id: S, time: "19:00" });
    expect(actions.updateSeriesAction).toHaveBeenCalledWith("portal-1", S, expect.objectContaining({ start_time: "19:00", days: ["SA"], count: 8 }));
  });

  it("end passes remove_future through", async () => {
    await run({ op: "end", series_id: S, remove_future: true });
    expect(actions.deleteSeriesAction).toHaveBeenCalledWith("portal-1", S, { removeFuture: true });
  });
});
