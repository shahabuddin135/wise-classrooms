import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = {
  createAssignmentAction: vi.fn(),
  updateAssignmentAction: vi.fn(),
  setAssignmentPublishAction: vi.fn(),
  setAssignmentStatusAction: vi.fn(),
  deleteAssignmentAction: vi.fn(),
  addAttachmentAction: vi.fn(),
  removeAttachmentAction: vi.fn(),
};
vi.mock("@/lib/actions/assignments", () => ({
  createAssignmentAction: (...a: unknown[]) => actions.createAssignmentAction(...a),
  updateAssignmentAction: (...a: unknown[]) => actions.updateAssignmentAction(...a),
  setAssignmentPublishAction: (...a: unknown[]) => actions.setAssignmentPublishAction(...a),
  setAssignmentStatusAction: (...a: unknown[]) => actions.setAssignmentStatusAction(...a),
  deleteAssignmentAction: (...a: unknown[]) => actions.deleteAssignmentAction(...a),
  addAttachmentAction: (...a: unknown[]) => actions.addAttachmentAction(...a),
  removeAttachmentAction: (...a: unknown[]) => actions.removeAttachmentAction(...a),
}));

import { assignmentTool, dueDatesTool, type AssignmentLookups, type AssignmentRow } from "./assignments";
import { isRefusal, type Prepared, type Refusal } from "./types";
import { newProposal } from "./token";
import type { ToolContext } from "../tool-types";

const ctx: ToolContext = { portalId: "portal-1", slug: "voyagers", role: "owner", timeZone: "Asia/Karachi", userId: "teacher-1" };
const NOW = Date.parse("2026-09-21T12:00:00Z");
const CLASS = "11111111-1111-4111-8111-111111111111";
const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const C = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

const row = (over: Partial<AssignmentRow>): AssignmentRow => ({
  id: A,
  title: "Loop practice",
  summary: null,
  instructions: null,
  status: "published",
  // 21:00 in Karachi.
  due_at: "2026-10-05T16:00:00.000Z",
  points: null,
  xp_reward: 20,
  class_session_id: null,
  late_policy: "allow_marked",
  resubmission_policy: "until_approved",
  submission_config: { types: ["text"] },
  ...over,
});

function world(over: Partial<AssignmentLookups> = {}, rows: AssignmentRow[] = [row({}), row({ id: B, title: "Warm-up", status: "draft", due_at: null }), row({ id: C, title: "Survey" })]) {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const lookups: AssignmentLookups = {
    findClass: async (_c, id) => (id === CLASS ? { id, title: "Class 3 · Loops" } : null),
    activeStudents: async () => 24,
    emailOn: () => true,
    now: () => NOW,
    findAssignment: async (_c, id) => byId.get(id) ?? null,
    assignmentsInClass: async (_c, id) => (id === CLASS ? rows.filter((r) => r.class_session_id === CLASS) : []),
    submissionCount: async (_c, id) => (id === C ? 3 : 0),
    findAttachment: async (_c, aid, att) => (aid === A && att === "dddddddd-dddd-4ddd-8ddd-dddddddddddd" ? { id: att, title: "Slides", type: "link" } : null),
    ...over,
  };
  return lookups;
}

async function prep(input: unknown, lookups = world()) {
  return assignmentTool(lookups).prepare(ctx, input);
}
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
const payloadOf = (p: Prepared, tool = "propose_assignment") =>
  newProposal({ portal_id: "portal-1", slug: "voyagers", user_id: "teacher-1", tool, ...p }, NOW);

describe("propose_assignment · create", () => {
  it("turns a date and time in the classroom's zone into the exact instant", async () => {
    const p = await card({ op: "create", title: "Loop practice", due_date: "2026-10-05", due_time: "21:00" });
    expect(p.input.due_at).toBe("2026-10-05T16:00:00.000Z");
    expect(p.summary.join("\n")).toMatch(/Due: Monday,? 5 October 2026(,| at) 9:00\spm \(GMT\+5\)/);
  });

  it("defaults the time to 23:59 when only a day is given", async () => {
    expect((await card({ op: "create", title: "Essay", due_date: "2026-10-05" })).input.due_at).toBe("2026-10-05T18:59:00.000Z");
  });

  it("is a draft unless asked, and a draft notifies nobody", async () => {
    const p = await card({ op: "create", title: "Loops" });
    expect(p.input.status).toBe("draft");
    expect(p.notifies).toBe("none");
    expect(p.warnings).toEqual([]);
  });

  it("says who is told when it is published, and doesn't promise email that isn't set up", async () => {
    expect((await card({ op: "create", title: "Loops", publish: true })).warnings).toContain("24 students get a notification and an email.");
    const quiet = await card({ op: "create", title: "Loops", publish: true }, world({ emailOn: () => false }));
    expect(quiet.notifies).toBe("in_app");
  });

  it("files it under a class by name, and 'none' means the whole classroom", async () => {
    expect((await card({ op: "create", title: "L", class_id: CLASS })).summary).toContain("Class: Class 3 · Loops");
    expect((await card({ op: "create", title: "L", class_id: "none" })).input.class_session_id).toBeNull();
  });

  it("maps what students hand in; file types imply a file", async () => {
    expect((await card({ op: "create", title: "Upload", file_types: ["pdf"] })).input.submission_config).toMatchObject({ types: ["file"], allowed_ext: ["pdf"] });
  });

  it("refuses without a title, a real date, or a class from this classroom", async () => {
    expect((await refused({ op: "create" })).why).toMatch(/title/i);
    expect((await refused({ op: "create", title: "X", due_date: "2026-02-31", due_time: "25:00" })).why).toBeTruthy();
    expect((await refused({ op: "create", title: "X", class_id: "22222222-2222-4222-8222-222222222222" })).suggestion).toMatch(/list_classes/);
  });

  it("explains a missing op instead of failing", async () => {
    expect((await refused({ title: "Loop practice" })).why).toBe("op is required.");
  });
});

describe("propose_assignment · update", () => {
  it("moving only the day keeps the time it was due at", async () => {
    const p = await card({ op: "update", assignment_id: A, due_date: "2026-10-09" });
    expect(p.input).toEqual({ assignment_id: A, patch: { due_at: "2026-10-09T16:00:00.000Z" } });
    expect(p.summary[0]).toMatch(/^Due: .*5 October.*→ .*9 October 2026(,| at) 9:00\spm/);
  });

  it("lists only what changes", async () => {
    const p = await card({ op: "update", assignment_id: A, title: "Loop practice", xp: 30 });
    expect(p.summary).toEqual(["XP: 20 → 30"]);
    expect(p.input.patch).toEqual({ xp_reward: 30 });
  });

  it("can clear a due date", async () => {
    expect((await card({ op: "update", assignment_id: A, clear_due: true })).input.patch).toEqual({ due_at: null });
  });

  it("refuses a change that changes nothing", async () => {
    expect((await refused({ op: "update", assignment_id: A, xp: 20 })).why).toMatch(/Nothing to change/);
  });

  it("warns that a published assignment's students hear about the change", async () => {
    expect((await card({ op: "update", assignment_id: A, xp: 30 })).warnings.join(" ")).toMatch(/24 students get an 'assignment updated' notification and an email/);
    expect((await card({ op: "update", assignment_id: B, title: "Warm-up 2" })).warnings).toEqual([]);
  });

  it("needs an assignment from this classroom", async () => {
    expect((await refused({ op: "update", xp: 1 })).why).toBe("assignment_id is required.");
    expect((await refused({ op: "update", assignment_id: "99999999-9999-4999-8999-999999999999", xp: 1 })).why).toMatch(/isn't in this classroom/);
  });
});

describe("propose_assignment · status", () => {
  it("publishes a draft and says who is told", async () => {
    const p = await card({ op: "publish", assignment_id: B });
    expect(p.summary[0]).toBe("Status: draft → published");
    expect(p.notifies).toBe("in_app_and_email");
  });

  it("refuses what is already so", async () => {
    expect((await refused({ op: "publish", assignment_id: A })).why).toMatch(/already published/);
    expect((await refused({ op: "unpublish", assignment_id: B })).why).toMatch(/already a draft/);
    expect((await refused({ op: "close", assignment_id: B })).why).toMatch(/Only a published/);
  });

  it("warns that unpublishing hides work students already started, which is kept", async () => {
    expect((await card({ op: "unpublish", assignment_id: C })).warnings[0]).toMatch(/3 students have already started or handed in\. Their work is kept\./);
  });

  it("archives with every submission kept", async () => {
    expect((await card({ op: "archive", assignment_id: C })).summary.join(" ")).toMatch(/Every submission and its feedback is kept/);
  });
});

describe("propose_assignment · delete", () => {
  it("refuses when anyone has handed in, and offers archive", async () => {
    const r = await refused({ op: "delete", assignment_id: C });
    expect(r.why).toMatch(/3 students have started or handed in/);
    expect(r.suggestion).toMatch(/archive/);
  });

  it("proposes deleting one nobody has handed in to", async () => {
    expect((await card({ op: "delete", assignment_id: B })).title).toBe("Delete “Warm-up”");
  });

  it("checks again at approval, and keeps the assignment if work arrived since", async () => {
    let subs = 0;
    const lookups = world({ submissionCount: async () => subs });
    const tool = assignmentTool(lookups);
    const p = (await tool.prepare(ctx, { op: "delete", assignment_id: B })) as Prepared;
    subs = 1; // a student hands in while the card waits
    actions.deleteAssignmentAction.mockReset();
    const outcome = await tool.execute(payloadOf(p));
    expect(outcome.ok).toBe(false);
    expect(actions.deleteAssignmentAction).not.toHaveBeenCalled();
  });
});

describe("propose_assignment · attachments", () => {
  it("adds only http(s) links", async () => {
    expect((await card({ op: "add_link", assignment_id: A, link_url: "https://example.com/slides", link_title: "Slides" })).input).toEqual({
      assignment_id: A,
      attachment: { type: "link", url: "https://example.com/slides", title: "Slides" },
    });
    expect((await refused({ op: "add_link", assignment_id: A, link_url: "javascript:alert(1)" })).why).toMatch(/http/);
  });

  it("removes only an attachment on that assignment", async () => {
    expect((await card({ op: "remove_attachment", assignment_id: A, attachment_id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd" })).summary).toEqual(["Removes: Slides"]);
    expect((await refused({ op: "remove_attachment", assignment_id: B, attachment_id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd" })).why).toMatch(/isn't on/);
  });
});

describe("propose_assignment · approval runs the page's own action", () => {
  beforeEach(() => Object.values(actions).forEach((f) => f.mockReset().mockResolvedValue({ ok: true, data: { id: "new-1" } })));

  it.each([
    [{ op: "create", title: "Loops" }, "createAssignmentAction"],
    [{ op: "update", assignment_id: A, xp: 30 }, "updateAssignmentAction"],
    [{ op: "publish", assignment_id: B }, "setAssignmentPublishAction"],
    [{ op: "archive", assignment_id: C }, "setAssignmentStatusAction"],
    [{ op: "delete", assignment_id: B }, "deleteAssignmentAction"],
    [{ op: "add_link", assignment_id: A, link_url: "https://example.com" }, "addAttachmentAction"],
  ] as const)("%o → %s", async (input, action) => {
    const tool = assignmentTool(world());
    const p = (await tool.prepare(ctx, input)) as Prepared;
    const outcome = await tool.execute(payloadOf(p));
    expect(outcome.ok).toBe(true);
    expect(actions[action]).toHaveBeenCalledTimes(1);
    expect(actions[action].mock.calls[0]![0]).toBe("portal-1");
  });

  it("passes an action's refusal back unchanged", async () => {
    actions.updateAssignmentAction.mockResolvedValue({ ok: false, code: "FORBIDDEN", message: "You do not have permission to do that." });
    const tool = assignmentTool(world());
    const p = (await tool.prepare(ctx, { op: "update", assignment_id: A, xp: 30 })) as Prepared;
    expect(await tool.execute(payloadOf(p))).toMatchObject({ ok: false, message: "You do not have permission to do that." });
  });
});

describe("propose_due_dates", () => {
  const bulk = (input: unknown, lookups = world()) => dueDatesTool(lookups).prepare(ctx, input);

  it("shifts each by whole days, keeping its time of day", async () => {
    const p = (await bulk({ assignment_ids: [A, C], shift_days: 2 })) as Prepared;
    expect(p.input.items).toEqual([
      { id: A, title: "Loop practice", due_at: "2026-10-07T16:00:00.000Z" },
      { id: C, title: "Survey", due_at: "2026-10-07T16:00:00.000Z" },
    ]);
    expect(p.summary).toHaveLength(3);
  });

  it("keeps the wall-clock time across a clock change", async () => {
    // London leaves summer time on 25 Oct 2026: 20:00 BST on the 24th, two
    // days later, is 20:00 GMT on the 26th: 49 hours, not 48.
    const london = { ...ctx, timeZone: "Europe/London" };
    const lookups = world({}, [row({ due_at: "2026-10-24T19:00:00.000Z" })]);
    const p = (await dueDatesTool(lookups).prepare(london, { assignment_ids: [A], shift_days: 2 })) as Prepared;
    expect((p.input.items as { due_at: string }[])[0]!.due_at).toBe("2026-10-26T20:00:00.000Z");
  });

  it("sets one date for all, keeping each one's time unless a time is given", async () => {
    const p = (await bulk({ assignment_ids: [A], set_date: "2026-10-12" })) as Prepared;
    expect((p.input.items as { due_at: string }[])[0]!.due_at).toBe("2026-10-12T16:00:00.000Z");
  });

  it("leaves one with no due date alone when shifting, and says so", async () => {
    const p = (await bulk({ assignment_ids: [A, B], shift_days: 1 })) as Prepared;
    expect((p.input.items as unknown[]).length).toBe(1);
    expect(p.warnings.join(" ")).toMatch(/no due date: Warm-up/);
  });

  it("refuses unclear or oversized requests", async () => {
    expect(isRefusal(await bulk({ assignment_ids: [A], shift_days: 1, set_date: "2026-10-01" }))).toBe(true);
    expect(isRefusal(await bulk({ assignment_ids: [A] }))).toBe(true);
    expect(isRefusal(await bulk({ shift_days: 1 }))).toBe(true);
    expect(isRefusal(await bulk({ assignment_ids: Array(21).fill(A), shift_days: 1 }))).toBe(true);
    expect(isRefusal(await bulk({ assignment_ids: ["99999999-9999-4999-8999-999999999999"], shift_days: 1 }))).toBe(true);
  });

  it("reports each item on approval, successes beside a failure", async () => {
    actions.updateAssignmentAction.mockReset().mockResolvedValueOnce({ ok: true, data: undefined }).mockResolvedValueOnce({ ok: false, code: "SERVER_ERROR", message: "Could not save the change." });
    const tool = dueDatesTool(world());
    const p = (await tool.prepare(ctx, { assignment_ids: [A, C], shift_days: 1 })) as Prepared;
    const outcome = await tool.execute(payloadOf(p, "propose_due_dates"));
    expect(outcome).toMatchObject({ ok: true, message: "Moved 1 of 2 due dates. The others were left as they were." });
    expect(outcome.ok && outcome.results).toEqual([
      { title: "Loop practice", ok: true, message: "Moved." },
      { title: "Survey", ok: false, message: "Could not save the change." },
    ]);
  });
});
