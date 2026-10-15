import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getUser, isGuest, requireRole } from "@/lib/auth/permissions";
import { enforceRateLimit } from "@/lib/rate-limit";
import { AppError } from "@/lib/errors";
import { consumeProposal, verifyProposal } from "@/lib/assistant/proposals/token";
import { auditDecision, findProposalTool } from "@/lib/assistant/proposals/registry";

/**
 * POST /api/assistant/actions — the teacher decides one of the agent's cards.
 *
 * This is the only place an agent proposal becomes a change, and it trusts
 * nothing but the signature. In order:
 *   1. a signed-in person, and a token whose signature checks out and hasn't expired;
 *   2. that person is the teacher the card was made for;
 *   3. the card's id is spent, once, atomically (failing closed if that can't
 *      be confirmed), so a double click, a second tab or a replay does nothing;
 *   4. they are still a teacher in that classroom, right now;
 *   5. the change runs through the same server action as the page's button,
 *      which checks the role again, validates, audits, notifies and revalidates.
 * Cancelling also spends the id, so a cancelled card can't be approved later.
 */
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  token: z.string().min(16).max(24_000),
  decision: z.enum(["approve", "cancel"]),
});

const reply = (status: number, body: Record<string, unknown>) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(request: NextRequest) {
  const user = await getUser();
  if (!user) return reply(401, { outcome: "error", message: "Sign in to decide this card." });
  if (isGuest(user)) return reply(403, { outcome: "error", message: "Save your account to use the course agent." });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply(400, { outcome: "error", message: "That request didn't make sense." });

  const verified = verifyProposal(parsed.data.token);
  if (!verified.ok) {
    return verified.reason === "expired"
      ? reply(410, { outcome: "expired", message: "This card has expired. Ask the agent again if you still want it." })
      : reply(400, { outcome: "error", message: "This card isn't valid." });
  }
  const payload = verified.payload;

  if (payload.user_id !== user.id) {
    return reply(403, { outcome: "error", message: "Only the teacher who asked can decide this card." });
  }

  const tool = findProposalTool(payload.tool);
  if (!tool) return reply(400, { outcome: "error", message: "This card isn't valid." });

  try {
    await enforceRateLimit(`agent-actions:10m:${user.id}`, 30, 600);
  } catch (err) {
    if (err instanceof AppError && err.code === "RATE_LIMITED") {
      return reply(429, { outcome: "error", message: "That's a lot of changes in a short time. Wait a minute and try again." });
    }
    throw err;
  }

  let use: "first" | "used";
  try {
    use = await consumeProposal(payload.id);
  } catch {
    // When in doubt, nothing runs.
    return reply(503, { outcome: "error", message: "Couldn't confirm that just now. Try again in a moment." });
  }
  if (use === "used") return reply(409, { outcome: "used", message: "This card has already been decided." });

  if (parsed.data.decision === "cancel") {
    await auditDecision(payload, user.id, "cancelled");
    return reply(200, { outcome: "cancelled", message: "Cancelled. Nothing was changed." });
  }

  try {
    await requireRole(payload.portal_id, ["admin", "owner"]);
  } catch {
    await auditDecision(payload, user.id, "refused", "no longer a teacher here");
    return reply(403, { outcome: "error", message: "You're no longer a teacher in this classroom, so this can't run." });
  }

  try {
    const outcome = await tool.execute(payload);
    if (!outcome.ok) {
      await auditDecision(payload, user.id, "failed", outcome.message);
      return reply(422, { outcome: "failed", message: outcome.message, fieldErrors: outcome.fieldErrors ?? null, results: outcome.results ?? null });
    }
    await auditDecision(payload, user.id, "done", outcome.results ? `${outcome.results.filter((r) => r.ok).length}/${outcome.results.length} done` : undefined);
    return reply(200, { outcome: "done", message: outcome.message, links: outcome.links, results: outcome.results ?? null });
  } catch (err) {
    console.error("agent action failed:", err);
    await auditDecision(payload, user.id, "failed", "unexpected error");
    return reply(500, { outcome: "failed", message: "Something went wrong while making that change. Nothing may have changed; check the page before trying again." });
  }
}
