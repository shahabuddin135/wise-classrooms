import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = {
  createAnnouncementAction: vi.fn(),
  updateAnnouncementAction: vi.fn(),
  setAnnouncementPublishAction: vi.fn(),
  setAnnouncementPinAction: vi.fn(),
  archiveAnnouncementAction: vi.fn(),
  deleteAnnouncementAction: vi.fn(),
  setContentClassAction: vi.fn(),
};
vi.mock("@/lib/actions/content", () => ({
  createAnnouncementAction: (...a: unknown[]) => actions.createAnnouncementAction(...a),
  updateAnnouncementAction: (...a: unknown[]) => actions.updateAnnouncementAction(...a),
  setAnnouncementPublishAction: (...a: unknown[]) => actions.setAnnouncementPublishAction(...a),
  setAnnouncementPinAction: (...a: unknown[]) => actions.setAnnouncementPinAction(...a),
  archiveAnnouncementAction: (...a: unknown[]) => actions.archiveAnnouncementAction(...a),
  deleteAnnouncementAction: (...a: unknown[]) => actions.deleteAnnouncementAction(...a),
}));
vi.mock("@/lib/actions/class-content", () => ({ setContentClassAction: (...a: unknown[]) => actions.setContentClassAction(...a) }));

import { announcementTool, moveToClassTool, type ContentLookups } from "./content";
import { isRefusal, type Prepared, type Refusal } from "./types";
import { newProposal } from "./token";
import type { ToolContext } from "../tool-types";

const ctx: ToolContext = { portalId: "portal-1", slug: "voyagers", role: "owner", timeZone: "Asia/Karachi", userId: "teacher-1" };
const N = "44444444-4444-4444-8444-444444444444"; // a published announcement
const D = "66666666-6666-4666-8666-666666666666"; // a draft
const CLASS = "11111111-1111-4111-8111-111111111111";
const ASG = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const RES = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function world(over: Partial<ContentLookups> = {}): ContentLookups {
  const anns = new Map([
    [N, { id: N, title: "Exam on Friday", body: "Bring a pencil.", importance: "important" as const, is_pinned: false, status: "published" as const }],
    [D, { id: D, title: "Trip", body: "Draft text.", importance: "normal" as const, is_pinned: false, status: "draft" as const }],
  ]);
  return {
    findClass: async (_c, id) => (id === CLASS ? { id, title: "Class 3 · Loops" } : null),
    activeStudents: async () => 24,
    emailOn: () => true,
    now: () => Date.parse("2026-09-21T12:00:00Z"),
    findAnnouncement: async (_c, id) => anns.get(id) ?? null,
    otherMembers: async () => 26,
    findItem: async (_c, kind, id) =>
      kind === "assignment" && id === ASG ? { id, title: "Loop worksheet", class_session_id: null } : kind === "resource" && id === RES ? { id, title: "Cheat sheet", class_session_id: CLASS } : null,
    ...over,
  };
}

const prep = (input: unknown, lookups = world()) => announcementTool(lookups).prepare(ctx, input);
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
const payloadOf = (p: Prepared, tool: string) => newProposal({ portal_id: "portal-1", slug: "voyagers", user_id: "teacher-1", tool, ...p });

describe("propose_announcement", () => {
  it("drafts by default and tells nobody", async () => {
    const p = await card({ op: "create", title: "Trip on Monday", body: "We meet at 9." });
    expect(p.input).toMatchObject({ status: "draft", importance: "normal" });
    expect(p.notifies).toBe("none");
  });

  it("counts everyone in the classroom when it is published, not only students", async () => {
    const p = await card({ op: "create", title: "Holiday", body: "No class.", publish: true, importance: "urgent", pin: true });
    expect(p.warnings).toContain("26 people get a notification and an email.");
    expect(p.summary).toContain("Importance: urgent, pinned to the top");
  });

  it("says who is told when a published one is edited, and changes only what differs", async () => {
    const p = await card({ op: "update", announcement_id: N, title: "Exam on Friday", body: "Bring two pencils." });
    expect(p.summary).toHaveLength(1);
    expect(p.warnings.join(" ")).toMatch(/'announcement updated' notification/);
  });

  it("never slips a default status into an edit, which would unpublish it", async () => {
    const p = await card({ op: "update", announcement_id: N, importance: "urgent" });
    expect(p.input).toEqual({ announcement_id: N, patch: { importance: "urgent" } });
  });

  it("refuses what is already so", async () => {
    expect((await refused({ op: "publish", announcement_id: N })).why).toMatch(/already published/);
    expect((await refused({ op: "unpublish", announcement_id: D })).why).toMatch(/isn't published/);
    expect((await refused({ op: "unpin", announcement_id: N })).why).toMatch(/already not pinned/);
    expect((await refused({ op: "update", announcement_id: N, title: "Exam on Friday" })).why).toMatch(/Nothing to change/);
  });

  it("needs a title and text to create, and an announcement from this classroom to change", async () => {
    expect((await refused({ op: "create", body: "x" })).why).toMatch(/title/);
    expect((await refused({ op: "create", title: "x" })).why).toMatch(/text/);
    expect((await refused({ op: "archive", announcement_id: "99999999-9999-4999-8999-999999999999" })).why).toMatch(/isn't in this classroom/);
  });

  it("suggests archive before deleting a published one", async () => {
    expect((await card({ op: "delete", announcement_id: N })).warnings.join(" ")).toMatch(/Archive keeps a record/);
  });

  describe("approval runs the page's own action", () => {
    beforeEach(() => Object.values(actions).forEach((f) => f.mockReset().mockResolvedValue({ ok: true, data: { id: "a-new" } })));
    it.each([
      [{ op: "create", title: "T", body: "B" }, "createAnnouncementAction"],
      [{ op: "update", announcement_id: N, body: "New" }, "updateAnnouncementAction"],
      [{ op: "publish", announcement_id: D }, "setAnnouncementPublishAction"],
      [{ op: "pin", announcement_id: N }, "setAnnouncementPinAction"],
      [{ op: "archive", announcement_id: N }, "archiveAnnouncementAction"],
      [{ op: "delete", announcement_id: D }, "deleteAnnouncementAction"],
    ] as const)("%o → %s", async (input, action) => {
      const tool = announcementTool(world());
      const p = (await tool.prepare(ctx, input)) as Prepared;
      expect((await tool.execute(payloadOf(p, "propose_announcement"))).ok).toBe(true);
      expect(actions[action]).toHaveBeenCalledTimes(1);
    });
  });
});

describe("propose_move_to_class", () => {
  const move = (input: unknown, lookups = world()) => moveToClassTool(lookups).prepare(ctx, input);

  it("shows each item's move, from where to where", async () => {
    const p = (await move({ items: [{ kind: "assignment", id: ASG }], class_id: CLASS })) as Prepared;
    expect(p.summary).toEqual(["Loop worksheet: the whole classroom → Class 3 · Loops"]);
    expect(p.input).toEqual({ class_session_id: CLASS, items: [{ kind: "assignment", id: ASG, title: "Loop worksheet" }] });
  });

  it("'none' takes things back to the whole classroom, and skips what is already there", async () => {
    const p = (await move({ items: [{ kind: "resource", id: RES }, { kind: "assignment", id: ASG }], class_id: "none" })) as Prepared;
    expect(p.summary).toEqual(["Cheat sheet: Class 3 · Loops → the whole classroom"]);
    expect(p.warnings.join(" ")).toMatch(/Already there, left alone: Loop worksheet/);
  });

  it("refuses a class or item from somewhere else, and more than 20", async () => {
    expect(isRefusal(await move({ items: [{ kind: "assignment", id: ASG }], class_id: "22222222-2222-4222-8222-222222222222" }))).toBe(true);
    expect(isRefusal(await move({ items: [{ kind: "media", id: ASG }], class_id: CLASS }))).toBe(true);
    expect(isRefusal(await move({ items: Array(21).fill({ kind: "assignment", id: ASG }), class_id: CLASS }))).toBe(true);
  });

  it("runs setContentClassAction for each item on approval", async () => {
    actions.setContentClassAction.mockReset().mockResolvedValue({ ok: true, data: { class_session_id: CLASS } });
    const tool = moveToClassTool(world());
    const p = (await tool.prepare(ctx, { items: [{ kind: "assignment", id: ASG }], class_id: CLASS })) as Prepared;
    expect(await tool.execute(payloadOf(p, "propose_move_to_class"))).toMatchObject({ ok: true, message: "Moved 1 item." });
    expect(actions.setContentClassAction).toHaveBeenCalledWith("portal-1", { kind: "assignment", id: ASG, class_session_id: CLASS });
  });
});
