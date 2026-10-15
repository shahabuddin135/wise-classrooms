import { describe, expect, it } from "vitest";
import { consumeProposal, newProposal, PROPOSAL_TTL_MS, signProposal, verifyProposal, type ProposalDraft } from "./token";

/**
 * The signed card is the whole security story of agent changes: what the
 * teacher approves must be exactly what runs, it must run once, and only for
 * a short while. Each of those is a test here.
 */

const draft: ProposalDraft = {
  portal_id: "portal-1",
  slug: "voyagers",
  user_id: "teacher-1",
  tool: "propose_assignment",
  op: "create",
  input: { title: "Loops", status: "draft", xp_reward: 20 },
  title: "Create assignment “Loops”",
  summary: ["Title: “Loops”"],
  warnings: [],
  notifies: "none",
  targets: [{ kind: "assignment", id: null, title: "Loops" }],
};

const NOW = Date.parse("2026-09-21T12:00:00Z");

describe("signed proposals", () => {
  it("verify what was signed, unchanged", () => {
    const payload = newProposal(draft, NOW);
    const result = verifyProposal(signProposal(payload), NOW + 1000);
    expect(result).toEqual({ ok: true, payload });
  });

  it("give every proposal its own id", () => {
    expect(newProposal(draft, NOW).id).not.toBe(newProposal(draft, NOW).id);
  });

  it("refuse a payload edited after signing", () => {
    const token = signProposal(newProposal(draft, NOW));
    const [body, sig] = token.split(".") as [string, string];
    const edited = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    edited.input.xp_reward = 10_000; // what a tamperer would try
    const forged = `${Buffer.from(JSON.stringify(edited)).toString("base64url")}.${sig}`;
    expect(verifyProposal(forged, NOW)).toEqual({ ok: false, reason: "signature" });
  });

  it("refuse a changed signature, even by one character", () => {
    const token = signProposal(newProposal(draft, NOW));
    const [body, sig] = token.split(".") as [string, string];
    // The FIRST character of the signature, not the last: base64url's last
    // character of a 32-byte MAC carries only four significant bits, so four
    // different characters there decode to the same bytes and a "flip" that
    // landed on one of them verified fine — about once every twenty runs.
    const flipped = `${body}.${sig.startsWith("A") ? "B" : "A"}${sig.slice(1)}`;
    expect(verifyProposal(flipped, NOW).ok).toBe(false);
  });

  it("refuse a card for another user id by signature, not by trust", () => {
    const token = signProposal(newProposal(draft, NOW));
    const [body, sig] = token.split(".") as [string, string];
    const other = { ...JSON.parse(Buffer.from(body, "base64url").toString("utf8")), user_id: "attacker" };
    expect(verifyProposal(`${Buffer.from(JSON.stringify(other)).toString("base64url")}.${sig}`, NOW).ok).toBe(false);
  });

  it("expire after fifteen minutes", () => {
    const token = signProposal(newProposal(draft, NOW));
    expect(verifyProposal(token, NOW + PROPOSAL_TTL_MS - 1).ok).toBe(true);
    expect(verifyProposal(token, NOW + PROPOSAL_TTL_MS + 1)).toEqual({ ok: false, reason: "expired" });
  });

  it("refuse anything that isn't a token", () => {
    for (const bad of [undefined, 42, "", "no-dot", "a.b.c", ".", "x".repeat(30_000)]) {
      expect(verifyProposal(bad, NOW).ok, String(bad).slice(0, 20)).toBe(false);
    }
  });
});

describe("spending a proposal", () => {
  it("works the first time and never again", async () => {
    const seen = new Set<string>();
    const check = async (bucket: string) => (seen.has(bucket) ? false : (seen.add(bucket), true));
    expect(await consumeProposal("p1", check)).toBe("first");
    expect(await consumeProposal("p1", check)).toBe("used");
    expect(await consumeProposal("p2", check)).toBe("first");
  });

  it("fails closed: if the check can't answer, nothing is approved", async () => {
    const broken = async () => {
      throw new Error("database unreachable");
    };
    await expect(consumeProposal("p1", broken)).rejects.toThrow();
  });

  it("namespaces the bucket so it can't collide with other rate limits", async () => {
    let bucket = "";
    await consumeProposal("abc", async (b) => ((bucket = b), true));
    expect(bucket).toBe("agent-action:abc");
  });
});
