import { describe, expect, it, vi } from "vitest";
import type { ProposalCard, ProposalTool } from "./proposals/types";

/**
 * A lesson rewrite is judged by reading it, so its card carries the full new
 * text. The token must not: it would double in size for nothing, and what runs
 * on approval is the signed input the text was copied from.
 */

const BODY = "Loops repeat code.\n\n".repeat(40);

vi.mock("./proposals/registry", () => {
  const fake: ProposalTool = {
    kind: "lesson",
    definition: { name: "propose_fake", description: "test", input_schema: { type: "object", properties: {}, additionalProperties: false } },
    label: () => "Drafted a fake change",
    prepare: async () => ({
      op: "update",
      input: { lesson_id: "l1", patch: { body_md: BODY } },
      title: "Edit lesson “Loops”",
      summary: ["Lesson text: rewritten"],
      warnings: [],
      notifies: "none",
      targets: [{ kind: "lesson", id: "l1", title: "Loops" }],
      details: [{ label: "Lesson text", text: BODY }],
    }),
    execute: async () => ({ ok: true, message: "done", links: [] }),
  };
  return { PROPOSAL_TOOLS: [fake], auditDecision: vi.fn(), recentDecisions: vi.fn() };
});

import { assistantTools, type ToolContext } from "./tools";

const teacher: ToolContext = { portalId: "portal-1", slug: "voyagers", role: "owner", timeZone: "UTC", userId: "teacher-1" };
type Callable = { execute: (input: unknown, options: { toolCallId: string }) => Promise<string> };

describe("a card's full text", () => {
  it("reaches the card, and stays out of the token and the model's reply", async () => {
    const cards: ProposalCard[] = [];
    const set = assistantTools(teacher, undefined, (c) => cards.push(c));
    const reply = await (set.propose_fake as unknown as Callable).execute({}, { toolCallId: "t1" });

    expect(cards).toHaveLength(1);
    expect(cards[0]!.details).toEqual([{ label: "Lesson text", text: BODY }]);

    const payload = JSON.parse(Buffer.from(cards[0]!.token.split(".")[0]!, "base64url").toString("utf8"));
    expect(payload.details).toBeUndefined();
    expect(payload.input.patch.body_md).toBe(BODY);
    expect(reply).not.toContain("Loops repeat code.\\n\\nLoops");
  });
});
