import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";

/**
 * Append an audit record (server-side only, best-effort). safe_metadata must be
 * redacted — no secrets, PII, emails, or internal paths.
 */
export async function appendAudit(entry: {
  portalId: string;
  actorId?: string | null;
  action: string;
  entityType?: string;
  entityId?: string | null;
  metadata?: Record<string, string | number | boolean | null>;
}): Promise<void> {
  try {
    const admin = createAdminClient();
    await admin.from("audit_logs").insert({
      portal_id: entry.portalId,
      actor_id: entry.actorId ?? null,
      action: entry.action,
      entity_type: entry.entityType ?? null,
      entity_id: entry.entityId ?? null,
      safe_metadata: (entry.metadata ?? null) as Json,
    });
  } catch {
    // Auditing must never break the primary action.
  }
}
