import { describe, expect, it } from "vitest";
import { assistantTools } from "../tools";
import { verifyProposal } from "./token";
import type { ProposalCard } from "./types";
import type { ToolContext } from "../tool-types";

/**
 * The boundary between reading and changing: which people get which tools,
 * and what a proposal hands to the model versus to the browser.
 */

const base = { portalId: "portal-1", slug: "voyagers", timeZone: "Asia/Karachi", userId: "u-1" };
const student: ToolContext = { ...base, role: "student" };
const owner: ToolContext = { ...base, role: "owner" };
const coTeacher: ToolContext = { ...base, role: "admin" };

type Callable = { execute: (input: unknown, options: { toolCallId: string }) => Promise<unknown> };
const run = (set: ReturnType<typeof assistantTools>, name: string, input: unknown, id = "call-1") =>
  (set[name] as unknown as Callable).execute(input, { toolCallId: id }) as Promise<string>;

describe("who can propose", () => {
  it("gives a student no proposal tool at all", () => {
    const names = Object.keys(assistantTools(student));
    expect(names.filter((n) => n.startsWith("propose_"))).toEqual([]);
    expect(names).toContain("list_classes");
  });

  it("gives the owner and a co-teacher the proposal tools", () => {
    expect(Object.keys(assistantTools(owner))).toContain("propose_assignment");
    expect(Object.keys(assistantTools(coTeacher))).toContain("propose_assignment");
  });
});

describe("what a proposal hands out", () => {
  it("gives the browser a signed card and the model only a description", async () => {
    const cards: ProposalCard[] = [];
    const set = assistantTools(owner, undefined, (c) => cards.push(c));
    const out = JSON.parse(await run(set, "propose_assignment", { op: "create", title: "Loops", due_date: "2026-10-05", due_time: "21:00" }));

    expect(out).toMatchObject({ proposed: true, summary: expect.any(Array) });
    expect(out.note).toMatch(/Nothing has changed yet/);
    expect(JSON.stringify(out)).not.toContain(cards[0]!.token);

    expect(cards).toHaveLength(1);
    const verified = verifyProposal(cards[0]!.token);
    expect(verified.ok).toBe(true);
    if (verified.ok) {
      expect(verified.payload).toMatchObject({ portal_id: "portal-1", user_id: "u-1", tool: "propose_assignment", op: "create" });
      expect(verified.payload.id).toBe(out.proposal_id);
    }
  });

  it("makes no card when it refuses, and says why", async () => {
    const cards: ProposalCard[] = [];
    const set = assistantTools(owner, undefined, (c) => cards.push(c));
    const out = JSON.parse(await run(set, "propose_assignment", { op: "create" }));
    expect(out.refused).toBe(true);
    expect(out.why).toMatch(/title/i);
    expect(cards).toEqual([]);
  });

  it("makes one card for the same proposal twice", async () => {
    const cards: ProposalCard[] = [];
    const set = assistantTools(owner, undefined, (c) => cards.push(c));
    await run(set, "propose_assignment", { op: "create", title: "Loops" }, "a");
    const again = JSON.parse(await run(set, "propose_assignment", { title: "Loops", op: "create" }, "b"));
    expect(again.same_as_before).toBe(true);
    expect(cards).toHaveLength(1);
  });

  it("stops at five cards in one message", async () => {
    const cards: ProposalCard[] = [];
    const set = assistantTools(owner, undefined, (c) => cards.push(c));
    const outs = [];
    for (let i = 1; i <= 7; i++) outs.push(JSON.parse(await run(set, "propose_assignment", { op: "create", title: `Task ${i}` }, `c${i}`)));
    expect(cards).toHaveLength(5);
    expect(outs.slice(5).every((o) => o.skipped === true)).toBe(true);
  });
});
