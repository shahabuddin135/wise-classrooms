/**
 * The one place a user-supplied "where to go next" becomes a redirect target.
 *
 * The checks this replaces were `startsWith("/") && !startsWith("//")`, repeated
 * in seven files. That filter is bypassable: the WHATWG URL parser treats a
 * backslash as a slash for http(s), so `/\evil.com` passes the filter and
 * `new URL("/\\evil.com", origin)` resolves to `https://evil.com/`. Sent as
 * `/login?next=/\evil.com`, a real sign-in would hand the user to an attacker's
 * look-alike page — the classic post-login phishing redirect.
 *
 * So instead of pattern-matching the string, we resolve it the same way the
 * browser and Next.js will, and accept it only if it is still on our origin.
 */

/** Stand-in origin: only whether the result stays on it matters, not its name. */
const PROBE_ORIGIN = "https://wise-portals.invalid";

/**
 * Return `next` if it is a same-origin path, otherwise `fallback`.
 * The returned value is always a path ("/p/x?y#z"), never an absolute URL.
 */
export function safeInternalPath(next: string | null | undefined, fallback = "/"): string {
  if (typeof next !== "string" || next.length === 0 || next.length > 2048) return fallback;

  // Must be written as an absolute path. Rejecting backslashes and control
  // characters outright means we never rely on parser normalisation at all.
  if (!next.startsWith("/")) return fallback;
  // eslint-disable-next-line no-control-regex
  if (/[\\\u0000-\u001f\u007f]/.test(next)) return fallback;

  let resolved: URL;
  try {
    resolved = new URL(next, PROBE_ORIGIN);
  } catch {
    return fallback;
  }
  // "//evil.com", "/%2F%2Fevil.com"-style tricks and anything else that escapes
  // the origin all fail here, whatever the string looked like.
  if (resolved.origin !== PROBE_ORIGIN) return fallback;

  return `${resolved.pathname}${resolved.search}${resolved.hash}`;
}
