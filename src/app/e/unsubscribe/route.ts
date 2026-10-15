import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { NOTIFICATION_CATALOG, notificationDef } from "@/lib/notifications/catalog";
import { escapeHtml } from "@/lib/email/template";
import type { NotificationType } from "@/lib/supabase/database.types";
import { BRAND } from "@/lib/brand";

/**
 * Turning emails off, from the link in the footer of every one of them.
 *
 * A route handler rather than a page, because this URL has to answer two very
 * different callers:
 *   GET   a person who clicked the link. Never unsubscribes on its own: mail
 *         scanners and link previewers fetch every URL in a message, and an
 *         unsubscribe that a scanner can trigger is a bug people only notice
 *         when they stop getting their assignments. So GET asks first.
 *   POST  either that person pressing the button, or their mail client doing
 *         one-click unsubscribe (RFC 8058), which POSTs to this same URL.
 *
 * The token in the link is the only credential, and it can do exactly one
 * thing: switch this person's emails off. It cannot read a name, an address, a
 * classroom or anything in one, so a leaked link costs the holder nothing more
 * than a missed email, and the page never shows whose account it belongs to.
 *
 * Plain HTML, no app shell. Whoever opens this is coming from their inbox and
 * is probably not signed in.
 */

export const dynamic = "force-dynamic";

function isType(value: string | null): value is NotificationType {
  return Boolean(value && value in NOTIFICATION_CATALOG);
}

function page(title: string, body: string, action?: { token: string; type: NotificationType | null }): string {
  const e = escapeHtml;
  const buttons = action
    ? `<form method="post" action="/e/unsubscribe?t=${encodeURIComponent(action.token)}${action.type ? `&k=${encodeURIComponent(action.type)}` : ""}">
         <button type="submit" class="btn">${action.type ? "Turn these off" : "Turn all emails off"}</button>
       </form>
       ${
         action.type
           ? `<form method="post" action="/e/unsubscribe?t=${encodeURIComponent(action.token)}">
                <button type="submit" class="link">Turn off every email instead</button>
              </form>`
           : ""
       }`
    : "";
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${e(title)} · ${BRAND.name}</title>
    <style>
      :root { color-scheme: light; }
      body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center;
             background:#f6f7f9; color:#111827; padding:24px;
             font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif; }
      .card { background:#fff; border:1px solid #e5e7eb; border-top:4px solid #1a73e8; border-radius:12px;
              padding:28px; max-width:440px; width:100%; }
      .brand { font-size:14px; font-weight:700; color:#1a73e8; }
      h1 { font-size:20px; line-height:28px; margin:12px 0 0; }
      p { font-size:15px; line-height:23px; color:#374151; margin:10px 0 0; }
      .btn { margin-top:20px; width:100%; padding:12px 18px; font-size:15px; font-weight:600;
             color:#fff; background:#1a73e8; border:0; border-radius:8px; cursor:pointer; }
      .link { margin-top:12px; width:100%; padding:4px; font-size:13px; color:#6b7280; background:none;
              border:0; text-decoration:underline; cursor:pointer; }
      .foot { font-size:12px; color:#6b7280; margin-top:18px; }
      a { color:#1a73e8; }
    </style>
  </head>
  <body>
    <main class="card">
      <div class="brand">${BRAND.name}</div>
      <h1>${e(title)}</h1>
      ${body}
      ${buttons}
      <p class="foot">You can change this any time in Settings, under Email notifications.</p>
    </main>
  </body>
</html>`;
}

function html(body: string, status = 200): NextResponse {
  return new NextResponse(body, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" },
  });
}

/** Ask before doing anything: a fetch by a scanner must not switch emails off. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const token = params.get("t") ?? "";
  const kind = params.get("k");
  const type = isType(kind) ? kind : null;

  if (!token) {
    return html(page("That link is not complete", "<p>Open Settings in the app to change which emails you get.</p>"), 400);
  }

  const what = type ? `<strong>${escapeHtml(notificationDef(type).label.toLowerCase())}</strong> emails` : "emails";
  return html(
    page(
      "Turn off these emails?",
      `<p>You are about to stop getting ${what} from ${BRAND.name}. You will still see everything in the app, in the bell at the top of the page.</p>`,
      { token, type }
    )
  );
}

/** The button on that page, and one-click unsubscribe from a mail client. */
export async function POST(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const token = params.get("t") ?? "";
  const kind = params.get("k");
  const type = isType(kind) ? kind : null;

  if (!token) return html(page("That link is not complete", "<p>Nothing was changed.</p>"), 400);

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("email_unsubscribe", { p_token: token, p_type: type });
    if (error) throw error;
    if (data !== true) {
      return html(
        page(
          "That link has expired",
          "<p>We could not match this link to an account. Open Settings in the app to change which emails you get.</p>"
        ),
        404
      );
    }
  } catch {
    return html(page("Something went wrong", "<p>Nothing was changed. Please try again, or change it in Settings.</p>"), 500);
  }

  const what = type ? `${escapeHtml(notificationDef(type).label.toLowerCase())} emails` : "emails";
  return html(
    page("Done", `<p>You will not get ${what} from ${BRAND.name} any more. Everything still shows up in the app.</p>`)
  );
}
