import "server-only";

/**
 * Sending, over Resend's HTTP API with `fetch`.
 *
 * No SDK: the whole surface we use is one POST, and a dependency that wraps one
 * POST is a dependency that can break a build for nothing. `RESEND_BASE_URL`
 * lets the tests point this at a local server and assert on the exact request.
 *
 * Email is optional. With no key or no from-address configured, every function
 * here reports "off" and the app carries on with in-app notifications only, so
 * a fresh clone and a local dev environment need no mail setup at all.
 */

export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Goes into List-Unsubscribe so mail clients can offer a one-tap opt-out. */
  unsubscribeUrl?: string;
};

export type SendResult = { ok: true; ids: (string | null)[] } | { ok: false; error: string };

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

function baseUrl(): string {
  return (process.env.RESEND_BASE_URL ?? "https://api.resend.com").replace(/\/+$/, "");
}

/** Resend accepts at most 100 messages in one batch call. */
const BATCH_MAX = 100;

function payload(message: EmailMessage, withHeaders: boolean) {
  const body: Record<string, unknown> = {
    from: process.env.EMAIL_FROM,
    to: [message.to],
    subject: message.subject,
    html: message.html,
    text: message.text,
  };
  if (withHeaders && message.unsubscribeUrl) {
    body.headers = {
      "List-Unsubscribe": `<${message.unsubscribeUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    };
  }
  return body;
}

async function post(path: string, body: unknown, signal?: AbortSignal) {
  return fetch(`${baseUrl()}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal,
  });
}

/**
 * Send a batch. One HTTP call for up to a hundred people, which matters: the
 * default Resend rate limit is a couple of requests a second, and a classroom
 * announcement is thirty emails at once.
 *
 * Returns one id per message, in the order given, so the caller can record what
 * actually went out. Never throws.
 */
export async function sendEmails(messages: EmailMessage[]): Promise<SendResult> {
  if (messages.length === 0) return { ok: true, ids: [] };
  if (!emailConfigured()) return { ok: false, error: "Email is not configured (RESEND_API_KEY / EMAIL_FROM)." };

  const ids: (string | null)[] = [];
  for (let i = 0; i < messages.length; i += BATCH_MAX) {
    const chunk = messages.slice(i, i + BATCH_MAX);
    try {
      let res = await post("/emails/batch", chunk.map((m) => payload(m, true)));

      // Older accounts and some batch endpoints reject per-message headers. The
      // unsubscribe link is in the footer of every email regardless, so losing
      // the header is worth a delivered email: retry once without it.
      if (res.status === 400 || res.status === 422) {
        res = await post("/emails/batch", chunk.map((m) => payload(m, false)));
      }

      if (!res.ok) {
        const detail = (await res.text().catch(() => "")).slice(0, 300);
        return { ok: false, error: `Resend ${res.status}: ${detail}` };
      }
      const json = (await res.json().catch(() => null)) as { data?: { id?: string }[] } | null;
      const returned = json?.data ?? [];
      chunk.forEach((_, n) => ids.push(returned[n]?.id ?? null));
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Email request failed" };
    }
  }
  return { ok: true, ids };
}
