import type { NotificationType } from "@/lib/supabase/database.types";
import { notificationDef } from "@/lib/notifications/catalog";
import { BRAND } from "@/lib/brand";

/**
 * The classroom's email.
 *
 * Email clients are twenty years behind browsers: no flexbox, no grid, most of
 * them strip <style> blocks, and Outlook renders through Word. So this is
 * tables and inline styles, one column, 560px wide, with a media query for
 * phones that the clients supporting it will use and the rest can ignore
 * safely. It reads well from about 320px up, and the button becomes full width
 * on a phone so it is easy to hit with a thumb.
 *
 * Two rules carried over from the in-app bell:
 *   1. Title level only. An email is a copy of a classroom event sitting in an
 *      inbox, possibly forever, so it never carries feedback text, marks, other
 *      students' names, or anything the reader could not already see in the app.
 *   2. Everything interpolated is escaped, because an announcement title is
 *      something a teacher typed and this is HTML.
 */

export type EmailKind =
  | "assignment"
  | "announcement"
  | "class"
  | "feedback"
  | "approved"
  | "changes"
  | "rejected"
  | "people"
  | "neutral";

/**
 * The app's colour roles written as hex. `oklch()` is not safe in email and
 * neither is `currentColor`, so these are fixed values picked to match what the
 * same thing looks like inside the app: brand blue, with green, amber and red
 * only for an approval, a request for changes and a rejection.
 */
const KIND_STYLE: Record<EmailKind, { accent: string; soft: string }> = {
  assignment: { accent: "#1a3bf1", soft: "#eef1ff" },
  announcement: { accent: "#1a3bf1", soft: "#eef1ff" },
  class: { accent: "#1a3bf1", soft: "#eef1ff" },
  feedback: { accent: "#1a3bf1", soft: "#eef1ff" },
  approved: { accent: "#15803d", soft: "#f0fdf4" },
  changes: { accent: "#b45309", soft: "#fffbeb" },
  rejected: { accent: "#b91c1c", soft: "#fef2f2" },
  people: { accent: "#1a3bf1", soft: "#eef1ff" },
  neutral: { accent: "#1a3bf1", soft: "#eef1ff" },
};

const KIND_OF: Partial<Record<NotificationType, EmailKind>> = {
  new_assignment: "assignment",
  assignment_updated: "assignment",
  due_soon: "assignment",
  new_announcement: "announcement",
  announcement_updated: "announcement",
  class_cancelled: "class",
  class_rescheduled: "class",
  class_scheduled: "class",
  feedback_received: "feedback",
  changes_requested: "changes",
  submission_rejected: "rejected",
  submission_approved: "approved",
  new_submission: "people",
  member_joined: "people",
  invited: "people",
  role_changed: "people",
};

/**
 * The types worth an email, and only those.
 *
 * The test is simple: would finding this out three days late be a problem? New
 * work, a moved deadline, a cancelled class and a teacher asking for changes
 * all pass. XP, badges, levels, pokes, new resources and class reminders do
 * not, and they stay in the bell where they belong. An inbox people learn to
 * ignore delivers nothing at all.
 */
export const EMAILABLE: NotificationType[] = [
  "new_assignment",
  "assignment_updated",
  "due_soon",
  "new_announcement",
  "announcement_updated",
  "class_scheduled",
  "class_rescheduled",
  "class_cancelled",
  "submission_approved",
  "submission_rejected",
  "changes_requested",
  "feedback_received",
  "new_submission",
  "member_joined",
  "invited",
  "role_changed",
];

export function isEmailable(type: NotificationType): boolean {
  return EMAILABLE.includes(type);
}

/** What happened, in one sentence, written to the person reading it. */
const LINE: Partial<Record<NotificationType, string>> = {
  new_assignment: "Your teacher has set new work in this classroom.",
  assignment_updated: "An assignment you were set has changed. Please check what is different before you hand it in.",
  due_soon: "This work is due soon.",
  new_announcement: "There is a new announcement in your classroom.",
  announcement_updated: "An announcement was updated.",
  class_scheduled: "A new class has been added to your schedule.",
  class_rescheduled: "A class has moved to a new time. Open the classroom to see the new one.",
  class_cancelled: "A class has been cancelled.",
  submission_approved: "Your work has been approved.",
  submission_rejected: "Your teacher has asked for changes before this can be approved.",
  changes_requested: "Your teacher has asked for changes before this can be approved.",
  feedback_received: "Your teacher has left feedback on your work.",
  new_submission: "A student has handed work in for review.",
  member_joined: "Someone new has joined your classroom.",
  invited: "You have been invited to a classroom.",
  role_changed: "Your role in this classroom has changed.",
};

export function emailKind(type: NotificationType): EmailKind {
  return KIND_OF[type] ?? "neutral";
}

/** Everything user-written goes through here before it goes into the HTML. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type NotificationEmail = {
  type: NotificationType;
  /** The thing's own title: an assignment name, a class name. Never a body. */
  title: string | null;
  portalName: string;
  /** Absolute link to the page in the app this is about. */
  url: string;
  unsubscribeUrl: string;
  /** How the reader is greeted: their own name, never anyone else's. */
  recipientName?: string | null;
};

export type RenderedEmail = { subject: string; html: string; text: string };

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export function renderNotificationEmail(input: NotificationEmail): RenderedEmail {
  const def = notificationDef(input.type);
  const kind = KIND_STYLE[emailKind(input.type)];
  const line = LINE[input.type] ?? `${def.label} in ${input.portalName}.`;
  const title = (input.title ?? def.label).trim().slice(0, 160);
  const subject = `${def.label}: ${title}`.slice(0, 120);
  const first = input.recipientName?.trim().split(/\s+/)[0];
  const greeting = first ? `Hello ${first},` : "Hello,";

  const e = escapeHtml;
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="x-apple-disable-message-reformatting" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
    <title>${e(subject)}</title>
    <style>
      /* Clients that support media queries get the phone layout. The rest keep
         the 560px table, which still fits a phone screen at a readable size. */
      @media only screen and (max-width: 600px) {
        .wrap { width: 100% !important; }
        .pad { padding-left: 20px !important; padding-right: 20px !important; }
        /* The button's wrapper table is shrink-to-fit by default, so widening
           only the link makes it overflow its own coloured cell. Widen both. */
        .btnwrap { width: 100% !important; }
        .btn { display: block !important; width: 100% !important; text-align: center !important; }
        .h1 { font-size: 20px !important; line-height: 28px !important; }
      }
    </style>
  </head>
  <body style="margin:0; padding:0; background-color:#f6f7f9; -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%;">
    <div style="display:none; font-size:1px; color:#f6f7f9; line-height:1px; max-height:0; max-width:0; opacity:0; overflow:hidden;">${e(line)} ${e(title)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f6f7f9;">
      <tr>
        <td align="center" style="padding:24px 12px;">
          <table role="presentation" class="wrap" width="560" cellpadding="0" cellspacing="0" border="0" style="width:560px; max-width:560px; background-color:#ffffff; border:1px solid #e5e7eb; border-radius:12px;">
            <tr>
              <td style="height:4px; background-color:${kind.accent}; font-size:0; line-height:0; border-radius:12px 12px 0 0;">&nbsp;</td>
            </tr>
            <tr>
              <td class="pad" style="padding:20px 28px 0 28px; font-family:${FONT};">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="font-size:14px; font-weight:700; color:#1a3bf1; letter-spacing:-0.01em;">${BRAND.name}</td>
                    <td align="right" style="font-size:12px; color:#6b7280;">${e(input.portalName)}</td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td class="pad" style="padding:18px 28px 0 28px; font-family:${FONT};">
                <span style="display:inline-block; padding:4px 10px; border-radius:999px; background-color:${kind.soft}; color:${kind.accent}; font-size:12px; font-weight:700;">${e(def.label)}</span>
                <h1 class="h1" style="margin:12px 0 0 0; font-size:22px; line-height:30px; color:#111827; font-weight:700;">${e(title)}</h1>
                <p style="margin:12px 0 0 0; font-size:15px; line-height:23px; color:#374151;">${e(greeting)}</p>
                <p style="margin:6px 0 0 0; font-size:15px; line-height:23px; color:#374151;">${e(line)}</p>
              </td>
            </tr>
            <tr>
              <td class="pad" style="padding:22px 28px 4px 28px; font-family:${FONT};">
                <table role="presentation" class="btnwrap" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td align="center" style="border-radius:8px; background-color:#1a3bf1;">
                      <a class="btn" href="${e(input.url)}" style="box-sizing:border-box; display:inline-block; padding:12px 22px; font-size:15px; font-weight:600; color:#ffffff; text-decoration:none; border-radius:8px;">Open in ${BRAND.name}</a>
                    </td>
                  </tr>
                </table>
                <p style="margin:14px 0 0 0; font-size:12px; line-height:18px; color:#6b7280;">
                  If the button does not work, copy this link into your browser:<br />
                  <a href="${e(input.url)}" style="color:#1a3bf1; word-break:break-all;">${e(input.url)}</a>
                </p>
              </td>
            </tr>
            <tr>
              <td class="pad" style="padding:20px 28px 24px 28px;">
                <div style="height:1px; background-color:#e5e7eb; font-size:0; line-height:0;">&nbsp;</div>
                <p style="margin:14px 0 0 0; font-family:${FONT}; font-size:12px; line-height:18px; color:#6b7280;">
                  You are getting this because you are a member of <strong style="color:#374151;">${e(input.portalName)}</strong> on ${BRAND.name}.<br />
                  <a href="${e(input.unsubscribeUrl)}" style="color:#6b7280; text-decoration:underline;">Turn off emails like this</a>
                </p>
              </td>
            </tr>
          </table>
          <p style="margin:14px 0 0 0; font-family:${FONT}; font-size:11px; color:#9ca3af;">${BRAND.name}</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `${def.label}: ${title}`,
    "",
    greeting,
    line,
    "",
    `Open it here: ${input.url}`,
    "",
    `You are getting this because you are a member of ${input.portalName} on ${BRAND.name}.`,
    `Turn off emails like this: ${input.unsubscribeUrl}`,
  ].join("\n");

  return { subject, html, text };
}
