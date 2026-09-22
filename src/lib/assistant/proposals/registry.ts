import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { appendAudit } from "@/lib/audit";
import { assignmentTool, dueDatesTool } from "./assignments";
import { classTool, classesBulkTool } from "./classes";
import { seriesTool } from "./series";
import { announcementTool, moveToClassTool } from "./content";
import { mediaTool, resourceTool } from "./materials";
import { courseModuleTool, lessonTool } from "./course";
import type { ProposalTool } from "./types";
import type { ProposalPayload } from "./token";

/**
 * Every proposal tool, in a fixed order (the order is part of the cached
 * prompt prefix, so it never changes between requests).
 */
export const PROPOSAL_TOOLS: ProposalTool[] = [assignmentTool(), dueDatesTool(), classTool(), classesBulkTool(), seriesTool(), moveToClassTool(), announcementTool(), resourceTool(), mediaTool(), courseModuleTool(), lessonTool()];

export function findProposalTool(name: string): ProposalTool | undefined {
  return PROPOSAL_TOOLS.find((t) => t.definition.name === name);
}

export type Decision = "done" | "failed" | "cancelled" | "refused";

/** One audit row per decision on a card. The trail the next turn reads, and a record of what the agent did. */
export async function auditDecision(payload: ProposalPayload, actorId: string, decision: Decision, detail?: string): Promise<void> {
  await appendAudit({
    portalId: payload.portal_id,
    actorId,
    action: `agent.${payload.tool}`,
    entityType: payload.targets[0]?.kind,
    entityId: payload.targets[0]?.id ?? null,
    metadata: {
      proposal_id: payload.id,
      op: payload.op,
      decision,
      title: payload.title.slice(0, 200),
      detail: detail ? detail.slice(0, 200) : null,
    },
  });
}

const DECISION_WORD: Record<Decision, string> = {
  done: "Approved and done",
  failed: "Approved but it failed",
  cancelled: "Cancelled by the teacher",
  refused: "Refused",
};

/**
 * What this teacher decided on the agent's cards in the last half hour, newest
 * first, as lines for the server context block. Read from the audit trail, so
 * the model hears it from the server and never from the chat history.
 */
export async function recentDecisions(portalId: string, userId: string, now = Date.now()): Promise<string[]> {
  try {
    const { data } = await createAdminClient()
      .from("audit_logs")
      .select("safe_metadata, created_at")
      .eq("portal_id", portalId)
      .eq("actor_id", userId)
      .like("action", "agent.%")
      .gte("created_at", new Date(now - 30 * 60_000).toISOString())
      .order("created_at", { ascending: false })
      .limit(10)
      .returns<{ safe_metadata: { decision?: Decision; title?: string; detail?: string | null } | null; created_at: string }[]>();
    return (data ?? [])
      .map((row) => row.safe_metadata)
      .filter((m): m is { decision: Decision; title?: string; detail?: string | null } => !!m?.decision && m.decision in DECISION_WORD)
      .map((m) => `${DECISION_WORD[m.decision]}: ${m.title ?? "a change"}${m.detail ? ` (${m.detail})` : ""}`);
  } catch {
    // The trail is a nicety for the model; a failure to read it never blocks an answer.
    return [];
  }
}
