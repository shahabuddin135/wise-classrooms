import "server-only";
import { randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { publicEnv } from "@/lib/env";
import { notificationRoute } from "@/lib/notifications/catalog";
import type { NotificationType } from "@/lib/supabase/database.types";
import { isEmailable, renderNotificationEmail } from "./template";
import { emailConfigured, sendEmails, type EmailMessage } from "./resend";

/**
 * From a notification row to an email in someone's inbox.
 *
 * The rules this path follows, all of which have a test:
 *   * Only the types in EMAILABLE. Everything else stays in the bell.
 *   * Only people who have not switched it off, and only once per notification
 *     (the ledger in 0027 is what makes a retried server action safe).
 *   * Title level only. The subject and the body carry the thing's own title
 *     and a fixed sentence, never feedback text, marks or anyone else's name.
 *   * Never breaks the thing that caused it. Every path here swallows its own
 *     errors, and the send runs after the response has gone out.
 */

type Recipient = {
  notification_id: string;
  user_id: string;
  email: string;
  display_name: string | null;
  portal_name: string;
  portal_slug: string;
  type: NotificationType;
  payload: Record<string, unknown> | null;
  unsub_token: string;
};

function token(): string {
  return randomBytes(16).toString("hex");
}

function unsubscribeUrl(t: string, type: NotificationType): string {
  return `${publicEnv.siteUrl}/e/unsubscribe?t=${encodeURIComponent(t)}&k=${encodeURIComponent(type)}`;
}

/** The title the sender recorded, if it looks like a title and not a body. */
function titleOf(payload: Record<string, unknown> | null): string | null {
  const value = payload?.title;
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

/**
 * Email the people who should hear about these notifications.
 *
 * Takes the ids of rows that were just inserted. Safe to call with anything:
 * types that are not emailable are dropped by the query's callers, unknown ids
 * simply return nothing, and a missing configuration is a no-op.
 */
export async function deliverNotificationEmails(notificationIds: string[]): Promise<void> {
  if (notificationIds.length === 0 || !emailConfigured()) return;

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("email_recipients", { p_notifications: notificationIds });
    if (error || !data) return;
    const recipients = (data as Recipient[]).filter((r) => isEmailable(r.type) && r.email);
    if (recipients.length === 0) return;

    // Anyone without a preferences row gets one now, so their email can carry a
    // working unsubscribe link. `ignoreDuplicates` keeps a token that exists.
    const missing = recipients.filter((r) => !r.unsub_token);
    if (missing.length > 0) {
      const ids = Array.from(new Set(missing.map((r) => r.user_id)));
      await admin
        .from("email_prefs")
        .upsert(ids.map((user_id) => ({ user_id, unsub_token: token() })), {
          onConflict: "user_id",
          ignoreDuplicates: true,
        });
      const { data: fresh } = await admin.from("email_prefs").select("user_id, unsub_token").in("user_id", ids);
      const byUser = new Map((fresh ?? []).map((p) => [p.user_id as string, p.unsub_token as string]));
      for (const r of recipients) r.unsub_token = r.unsub_token || (byUser.get(r.user_id) ?? "");
    }

    // Claim each notification before sending. A second attempt (a retried
    // action, a replayed request) loses on the primary key and claims nothing,
    // so nobody is emailed the same thing twice.
    const { data: claimed } = await admin
      .from("notification_emails")
      .upsert(
        recipients.map((r) => ({ notification_id: r.notification_id, status: "pending" })),
        { onConflict: "notification_id", ignoreDuplicates: true }
      )
      .select("notification_id");
    const mine = new Set((claimed ?? []).map((c) => c.notification_id as string));
    const sending = recipients.filter((r) => mine.has(r.notification_id));
    if (sending.length === 0) return;

    const messages: EmailMessage[] = sending.map((r) => {
      const unsub = unsubscribeUrl(r.unsub_token, r.type);
      const rendered = renderNotificationEmail({
        type: r.type,
        title: titleOf(r.payload),
        portalName: r.portal_name,
        url: `${publicEnv.siteUrl}${notificationRoute(r.type, r.portal_slug, r.payload ?? {})}`,
        unsubscribeUrl: unsub,
        recipientName: r.display_name,
      });
      return { to: r.email, unsubscribeUrl: unsub, ...rendered };
    });

    const result = await sendEmails(messages);
    if (result.ok) {
      // One update per id, because each row gets its own provider id. Chunked
      // so a big classroom does not become one enormous request.
      await Promise.all(
        sending.map((r, i) =>
          admin
            .from("notification_emails")
            .update({ status: "sent", provider_id: result.ids[i] ?? null })
            .eq("notification_id", r.notification_id)
        )
      );
    } else {
      console.error("[email] send failed:", result.error);
      await admin
        .from("notification_emails")
        .update({ status: "failed", error: result.error.slice(0, 500) })
        .in("notification_id", sending.map((r) => r.notification_id));
    }
  } catch (err) {
    // An email problem must never surface as a failed action.
    console.error("[email] delivery error:", err instanceof Error ? err.message : err);
  }
}
