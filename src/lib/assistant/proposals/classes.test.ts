import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = {
  createClassAction: vi.fn(),
  updateClassAction: vi.fn(),
  cancelClassAction: vi.fn(),
  restoreClassAction: vi.fn(),
  deleteClassAction: vi.fn(),
};
vi.mock("@/lib/actions/schedule", () => ({
  createClassAction: (...a: unknown[]) => actions.createClassAction(...a),
  updateClassAction: (...a: unknown[]) => actions.updateClassAction(...a),
  cancelClassAction: (...a: unknown[]) => actions.cancelClassAction(...a),
  restoreClassAction: (...a: unknown[]) => actions.restoreClassAction(...a),
  deleteClassAction: (...a: unknown[]) => actions.deleteClassAction(...a),
}));

import { classTool, classesBulkTool, type ClassLookups, type ClassRow } from "./classes";
import { isRefusal, type Prepared, type Refusal } from "./types";
import { newProposal } from "./token";
import type { ToolContext } from "../tool-types";

const ctx: ToolContext = { portalId: "portal-1", slug: "voyagers", role: "owner", timeZone: "Asia/Karachi", userId: "teacher-1" };
const NOW = Date.parse("2026-09-21T12:00:00Z");
const K = "11111111-1111-4111-8111-111111111111"; // Class 5, Sat 26 Sep 20:00 PKT, 90 min, in a series
const L = "22222222-2222-4222-8222-222222222222"; // Class 6, cancelled
const M = "33333333-3333-4333-8333-333333333333"; // moved from Thu 24 to Fri 25 Sep

const cls = (over: Partial<ClassRow>): ClassRow => ({
  id: K,
  title: "Class 5",
  topic: "Loops",
  starts_at: "2026-09-26T15:00:00.000Z",
  duration_minutes: 90,
  status: "scheduled",
  status_reason: null,
  moved_from: null,
  is_published: true,
  meet_url: "https://meet.example.com/abc",
  series_id: "s-1",
  detached: false,
  ...over,
});

function world(over: Partial<ClassLookups> = {}) {
  const rows = [
    cls({}),
    cls({ id: L, title: "Class 6", starts_at: "2026-09-27T15:00:00.000Z", status: "cancelled", status_reason: "Eid" }),
    cls({ id: M, title: "Class 4", starts_at: "2026-09-25T15:00:00.000Z", status: "rescheduled", moved_from: "2026-09-24T15:00:00.000Z", status_reason: "Lab booked", series_id: null }),
  ];
  const lookups: ClassLookups = {
    findClass: async () => null,
    activeStudents: async () => 24,
    emailOn: () => true,
    now: () => NOW,
    findSession: async (_c, id) => rows.find((r) => r.id === id) ?? null,
    classesNear: async () => rows,
    defaultMeetUrl: async () => "https://meet.example.com/default",
    attachedWork: async (_c, id) => (id === K ? ["Loop worksheet", "Slides"] : []),
    ...over,
  };
  return lookups;
}

const prep = (input: unknown, lookups = world()) => classTool(lookups).prepare(ctx, input);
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
const payloadOf = (p: Prepared, tool = "propose_class") => newProposal({ portal_id: "portal-1", slug: "voyagers", user_id: "teacher-1", tool, ...p }, NOW);

describe("propose_class · create", () => {
  it("schedules at the exact instant in the classroom's zone, with the default link", async () => {
    const p = await card({ op: "create", title: "Class 7", date: "2026-10-03", time: "20:00", duration_minutes: 90, publish: true });
    expect(p.input).toMatchObject({ starts_at: "2026-10-03T15:00:00.000Z", duration_minutes: 90, meet_url: "https://meet.example.com/default", is_published: true });
    expect(p.summary.join(" ")).toMatch(/the classroom's default/);
    expect(p.warnings).toContain("24 students get a notification and an email.");
  });

  it("insists on knowing whether students should see it", async () => {
    expect((await refused({ op: "create", title: "Class 7", date: "2026-10-03", time: "20:00", duration_minutes: 90 })).why).toMatch(/publish is required/);
  });

  it("names the class it overlaps, and doesn't count touching as overlapping", async () => {
    const overlapping = await card({ op: "create", title: "Extra", date: "2026-09-26", time: "21:00", duration_minutes: 60, publish: false });
    expect(overlapping.warnings.join(" ")).toMatch(/Overlaps “Class 5”/);
    // Class 5 runs 20:00-21:30; starting exactly at 21:30 is fine.
    const touching = await card({ op: "create", title: "Extra", date: "2026-09-26", time: "21:30", duration_minutes: 60, publish: false });
    expect(touching.warnings.join(" ")).not.toMatch(/Overlaps/);
  });

  it("tells nobody about a hidden class", async () => {
    expect((await card({ op: "create", title: "Draft", date: "2026-10-03", time: "20:00", duration_minutes: 60, publish: false })).notifies).toBe("none");
  });
});

describe("propose_class · update and move", () => {
  it("won't change a start time as a plain update", async () => {
    const r = await refused({ op: "update", class_id: K, time: "19:00" });
    expect(r.suggestion).toMatch(/op move/);
  });

  it("warns that a new length takes a class out of its series", async () => {
    expect((await card({ op: "update", class_id: K, duration_minutes: 120 })).warnings.join(" ")).toMatch(/out of its weekly series/);
  });

  it("needs a reason to move", async () => {
    expect((await refused({ op: "move", class_id: K, date: "2026-09-27" })).why).toMatch(/needs a reason/);
  });

  it("moves by date, keeping the start time, and says what students will read", async () => {
    const p = await card({ op: "move", class_id: K, date: "2026-09-27", reason: "Lab booked" });
    expect(p.input).toEqual({ class_id: K, patch: { starts_at: "2026-09-27T15:00:00.000Z", reason: "Lab booked" } });
    expect(p.summary).toContain("Reason students see: Lab booked");
    expect(p.warnings.join(" ")).toMatch(/'class moved' notification/);
    expect(p.warnings.join(" ")).toMatch(/out of its weekly series/);
  });

  it("moves by a shift of hours", async () => {
    expect((await card({ op: "move", class_id: K, shift_hours: -1, reason: "Earlier" })).input).toMatchObject({ patch: { starts_at: "2026-09-26T14:00:00.000Z" } });
  });

  it("moving back to the original slot needs no reason and clears the move", async () => {
    const p = await card({ op: "move", class_id: M, date: "2026-09-24" });
    expect(p.summary.join(" ")).toMatch(/no longer marked as moved/);
    expect(p.notifies).toBe("none");
  });
});

describe("propose_class · cancel, restore, delete", () => {
  it("cancels with a reason and keeps attached work", async () => {
    const p = await card({ op: "cancel", class_id: K, reason: "Teacher is ill" });
    expect(p.input).toEqual({ class_id: K, reason: "Teacher is ill" });
    expect(p.warnings.join(" ")).toMatch(/stay on the class/);
    expect((await refused({ op: "cancel", class_id: K })).why).toMatch(/needs a reason/);
    expect((await refused({ op: "cancel", class_id: L, reason: "x" })).why).toMatch(/already cancelled/);
  });

  it("restores only a cancelled class", async () => {
    expect((await card({ op: "restore", class_id: L })).title).toBe("Restore “Class 6”");
    expect((await refused({ op: "restore", class_id: K })).why).toMatch(/isn't cancelled/);
  });

  it("deletes a class but names the work that goes back to the whole classroom", async () => {
    const p = await card({ op: "delete", class_id: K });
    expect(p.summary.join(" ")).toMatch(/Nothing attached is deleted\. These go back to the whole classroom: “Loop worksheet”, “Slides”/);
    expect(p.warnings.join(" ")).toMatch(/cancel it instead/);
  });

  it("warns that deleting a past class removes its record", async () => {
    const past = world({ now: () => Date.parse("2026-12-01T00:00:00Z") });
    expect((await card({ op: "delete", class_id: K }, past)).warnings.join(" ")).toMatch(/already happened/);
  });
});

describe("propose_class · approval runs the schedule's own actions", () => {
  beforeEach(() => Object.values(actions).forEach((f) => f.mockReset().mockResolvedValue({ ok: true, data: { id: "new-1" } })));

  it.each([
    [{ op: "create", title: "C", date: "2026-10-03", time: "20:00", duration_minutes: 60, publish: false }, "createClassAction"],
    [{ op: "update", class_id: K, title: "Class 5 · Loops" }, "updateClassAction"],
    [{ op: "move", class_id: K, date: "2026-09-27", reason: "Lab" }, "updateClassAction"],
    [{ op: "cancel", class_id: K, reason: "Ill" }, "cancelClassAction"],
    [{ op: "restore", class_id: L }, "restoreClassAction"],
    [{ op: "delete", class_id: K }, "deleteClassAction"],
  ] as const)("%o → %s", async (input, action) => {
    const tool = classTool(world());
    const p = (await tool.prepare(ctx, input)) as Prepared;
    expect((await tool.execute(payloadOf(p))).ok).toBe(true);
    expect(actions[action]).toHaveBeenCalledTimes(1);
  });

  it("gives the move's reason to the action, which keeps moved_from", async () => {
    const tool = classTool(world());
    const p = (await tool.prepare(ctx, { op: "move", class_id: K, date: "2026-09-27", reason: "Lab" })) as Prepared;
    await tool.execute(payloadOf(p));
    expect(actions.updateClassAction).toHaveBeenCalledWith("portal-1", K, { starts_at: "2026-09-27T15:00:00.000Z", reason: "Lab" });
  });
});

describe("propose_classes_bulk", () => {
  const bulk = (input: unknown, lookups = world()) => classesBulkTool(lookups).prepare(ctx, input);

  it("cancels several with one reason, leaving the already-cancelled one alone", async () => {
    const p = (await bulk({ op: "cancel", class_ids: [K, L, M], reason: "Eid holidays" })) as Prepared;
    expect((p.input.items as unknown[]).length).toBe(2);
    expect(p.warnings.join(" ")).toMatch(/Left alone: Class 6/);
    expect(p.summary.at(-1)).toBe("Reason students see: Eid holidays");
    expect(p.title).toBe("Cancel 2 classes");
  });

  it("needs a reason to cancel or shift, and a distance to shift", async () => {
    expect(isRefusal(await bulk({ op: "cancel", class_ids: [K] }))).toBe(true);
    expect(isRefusal(await bulk({ op: "shift", class_ids: [K], reason: "x" }))).toBe(true);
    expect(isRefusal(await bulk({ op: "cancel", class_ids: Array(21).fill(K), reason: "x" }))).toBe(true);
    expect(isRefusal(await bulk({ op: "cancel", class_ids: ["99999999-9999-4999-8999-999999999999"], reason: "x" }))).toBe(true);
  });

  it("shifts each class and reports each on approval", async () => {
    actions.updateClassAction.mockReset().mockResolvedValue({ ok: true, data: undefined });
    const tool = classesBulkTool(world());
    const p = (await tool.prepare(ctx, { op: "shift", class_ids: [K, M], shift_days: 7, reason: "Exams week" })) as Prepared;
    expect((p.input.items as { starts_at: string }[])[0]!.starts_at).toBe("2026-10-03T15:00:00.000Z");
    const outcome = await tool.execute(payloadOf(p, "propose_classes_bulk"));
    expect(outcome).toMatchObject({ ok: true, message: "Moved 2 classes." });
    expect(actions.updateClassAction).toHaveBeenCalledWith("portal-1", K, { starts_at: "2026-10-03T15:00:00.000Z", reason: "Exams week" });
  });
});
