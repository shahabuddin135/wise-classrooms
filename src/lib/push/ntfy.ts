import "server-only";
import { randomBytes } from "node:crypto";
import { publicEnv } from "@/lib/env";

/**
 * Push delivery over ntfy (https://ntfy.sh — open source, self-hostable).
 *
 * Why ntfy instead of Web Push: Wise Classrooms installs as a PWA, and a PWA
 * that the student has closed cannot raise a notification without a push server
 * holding VAPID keys and per-device subscriptions. ntfy gives us the same reach
 * over ordinary HTTPS — we POST a message to a topic URL, and the person's ntfy
 * app (Android/iOS/desktop/web) rings. No keys to rotate, no device registry,
 * and it works on the cheap Androids this app is built for.
 *
 * SECURITY MODEL — the topic *is* the credential:
 *   * topics are CSPRNG-generated server-side, never user-chosen
 *   * a topic is only ever revealed to the person it belongs to
 *   * message bodies are title-level only — "Submission approved", never the
 *     feedback text, a grade, an email address, or another student's name
 *   * publishing is best-effort and must never break the action that caused it
 *
 * Configure with (all optional — push silently no-ops when unset):
 *   NTFY_BASE_URL     default https://ntfy.sh; set this to your own server
 *   NTFY_TOKEN        access token, if your server requires auth to publish
 *   NTFY_TOPIC_PREFIX default "wisecls"; keeps topics recognisable in the app
 */

const DEFAULT_BASE = "https://ntfy.sh";
const DEFAULT_PREFIX = "wisecls";
/** Don't let a slow/unreachable push server hold a server action open. */
const PUBLISH_TIMEOUT_MS = 4000;

export type NtfyPriority = "min" | "low" | "default" | "high" | "urgent";

export type PushMessage = {
  title: string;
  body: string;
  /** Absolute URL opened when the notification is tapped. */
  url?: string;
  priority?: NtfyPriority;
  /** ntfy tags — emoji shortcodes render as the notification icon. */
  tags?: string[];
  /** Extra tap-through buttons, e.g. "Join class". */
  actions?: { label: string; url: string }[];
};

export function ntfyBaseUrl(): string {
  const raw = process.env.NTFY_BASE_URL?.trim() || DEFAULT_BASE;
  return raw.replace(/\/+$/, "");
}

export function ntfyTopicPrefix(): string {
  const raw = process.env.NTFY_TOPIC_PREFIX?.trim() || DEFAULT_PREFIX;
  return raw.replace(/[^A-Za-z0-9_-]/g, "") || DEFAULT_PREFIX;
}

/** Push is available whenever a base URL resolves — ntfy.sh needs no account. */
export function isPushConfigured(): boolean {
  return ntfyBaseUrl().length > 0;
}

/**
 * A fresh, unguessable topic for one person. 160 bits of entropy in the
 * base32-ish alphabet ntfy allows, prefixed so it's identifiable in their app.
 */
export function generateTopic(): string {
  const raw = randomBytes(20).toString("base64url").replace(/[^A-Za-z0-9_-]/g, "");
  return `${ntfyTopicPrefix()}-${raw.slice(0, 27)}`;
}

/** The page a person opens (or scans) to subscribe in the ntfy app / web app. */
export function subscribeUrl(topic: string): string {
  return `${ntfyBaseUrl()}/${topic}`;
}

/**
 * Deep link that opens the installed ntfy app straight onto this topic. The
 * https URL above is the reliable fallback, so treat this as a convenience.
 */
export function subscribeDeepLink(topic: string): string {
  const host = ntfyBaseUrl().replace(/^https?:\/\//, "");
  return `ntfy://${host}/${topic}`;
}

/**
 * ASCII-safe header value. ntfy reads titles from HTTP headers, and a header
 * containing a newline is header injection — so we strip control characters and
 * fall back to the JSON body encoding for anything non-Latin-1.
 */
function headerSafe(value: string, max = 200): string {
  return value
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[^\x20-\x7E]/g, "")
    .trim()
    .slice(0, max);
}

/**
 * Publish one message to one topic. Never throws: a push failure must not fail
 * the submission, approval, or announcement that triggered it.
 *
 * Returns true when ntfy accepted the message, so callers can record that a
 * person's channel is verified and working.
 */
export async function publishToTopic(topic: string, message: PushMessage): Promise<boolean> {
  if (!isPushConfigured()) return false;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(topic)) return false;

  const token = process.env.NTFY_TOKEN?.trim();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PUBLISH_TIMEOUT_MS);

  try {
    // The JSON body form keeps every field UTF-8 clean — no header encoding
    // games for titles with emoji or non-Latin scripts.
    const payload: Record<string, unknown> = {
      topic,
      title: message.title.slice(0, 200),
      message: message.body.slice(0, 1000),
      priority: PRIORITY_NUMBER[message.priority ?? "default"],
    };
    if (message.tags?.length) payload.tags = message.tags.slice(0, 5);
    if (message.url) {
      payload.click = message.url;
      payload.actions = [
        { action: "view", label: "Open", url: message.url, clear: true },
        ...(message.actions ?? []).slice(0, 2).map((a) => ({
          action: "view" as const,
          label: headerSafe(a.label, 30),
          url: a.url,
          clear: true,
        })),
      ];
    }

    const res = await fetch(ntfyBaseUrl(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: "no-store",
    });
    return res.ok;
  } catch {
    // Offline, DNS failure, timeout, rate limit — all non-fatal by design.
    return false;
  } finally {
    clearTimeout(timer);
  }
}

const PRIORITY_NUMBER: Record<NtfyPriority, number> = {
  min: 1,
  low: 2,
  default: 3,
  high: 4,
  urgent: 5,
};

/** Turn an in-app route ("/p/algebra#classes") into the absolute URL ntfy needs. */
export function absoluteUrl(route: string): string {
  if (/^https?:\/\//i.test(route)) return route;
  return `${publicEnv.siteUrl}${route.startsWith("/") ? route : `/${route}`}`;
}
