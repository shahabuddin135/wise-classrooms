import type { NotificationType } from "@/lib/supabase/database.types";
import { safeInternalPath } from "@/lib/safe-redirect";

/** How loudly a notification presents in the bell. */
export type NotificationPriority = "low" | "default" | "high" | "urgent";

/**
 * One definition per notification kind, shared by the in-app bell and anything
 * else that has to name or route a notification.
 *
 * Every kind must answer three questions:
 *   1. What does a person call this? (`label`)
 *   2. Where does tapping it take them? (`route`) — no notification may be a
 *      dead end that dumps you on the class home page to hunt for what changed.
 *   3. Is it worth waking a phone for? (`priority`)
 *
 * Deliberately React-free so the server can import it without pulling in icons.
 */

export type NotificationGroup = "classes" | "work" | "library" | "progress" | "people" | "fees";

export type NotificationPayload = Record<string, unknown>;

export type NotificationDef = {
  label: string;
  group: NotificationGroup;
  priority: NotificationPriority;

  /** Who normally receives it; drives the grouping in notification settings. */
  audience: "student" | "teacher" | "everyone";
  /** In-app route for this event. `slug` is the portal, `payload` the extras. */
  route: (slug: string, payload: NotificationPayload) => string;
};

function str(payload: NotificationPayload, key: string): string | null {
  const value = payload[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** An id from a payload, only if it really is one (it becomes part of a path). */
function id(payload: NotificationPayload, key: string): string | null {
  const value = str(payload, key);
  return value && UUID.test(value) ? value : null;
}

/** Route to a specific assignment, falling back to the assignments page. */
function assignmentRoute(slug: string, payload: NotificationPayload): string {
  const a = id(payload, "assignment_id");
  return a ? `/p/${slug}/a/${a}` : `/p/${slug}/assignments`;
}

function reviewRoute(slug: string, payload: NotificationPayload): string {
  const a = id(payload, "assignment_id");
  return a ? `/p/${slug}/a/${a}/review` : `/p/${slug}/assignments`;
}

/** Route to the class a notification is about, or the class list. */
function classRoute(slug: string, payload: NotificationPayload): string {
  const c = id(payload, "class_session_id") ?? id(payload, "session_id");
  return c ? `/p/${slug}/classes/${c}` : `/p/${slug}/classes`;
}

/** One of the portal's section pages (see portal-nav). */
function section(segment: string) {
  return (slug: string) => `/p/${slug}/${segment}`;
}

export const NOTIFICATION_CATALOG: Record<NotificationType, NotificationDef> = {
  // ---- Classes -----------------------------------------------------------
  class_scheduled: {
    label: "New class scheduled",
    group: "classes",
    priority: "default",
    audience: "student",
    route: classRoute,
  },
  class_reminder: {
    label: "Class starting soon",
    group: "classes",
    priority: "high",
    audience: "everyone",
    route: classRoute,
  },
  class_started: {
    label: "Class is live now",
    group: "classes",
    priority: "urgent",
    audience: "everyone",
    route: classRoute,
  },
  class_cancelled: {
    label: "Class cancelled",
    group: "classes",
    priority: "high",
    audience: "everyone",
    route: classRoute,
  },
  class_rescheduled: {
    label: "Class moved",
    group: "classes",
    priority: "high",
    audience: "everyone",
    route: classRoute,
  },

  // ---- Work --------------------------------------------------------------
  new_assignment: {
    label: "New assignment",
    group: "work",
    priority: "high",
    audience: "student",
    route: assignmentRoute,
  },
  assignment_updated: {
    label: "Assignment updated",
    group: "work",
    priority: "default",
    audience: "student",
    route: assignmentRoute,
  },
  due_soon: {
    label: "Assignment due soon",
    group: "work",
    priority: "high",
    audience: "student",
    route: assignmentRoute,
  },
  new_submission: {
    label: "New submission to review",
    group: "work",
    priority: "default",
    audience: "teacher",
    route: reviewRoute,
  },
  submission_approved: {
    label: "Submission approved",
    group: "work",
    priority: "high",
    audience: "student",
    route: assignmentRoute,
  },
  submission_rejected: {
    label: "Submission not accepted",
    group: "work",
    priority: "high",
    audience: "student",
    route: assignmentRoute,
  },
  changes_requested: {
    label: "Changes requested",
    group: "work",
    priority: "high",
    audience: "student",
    route: assignmentRoute,
  },
  feedback_received: {
    label: "New feedback on your work",
    group: "work",
    priority: "default",
    audience: "student",
    route: assignmentRoute,
  },

  // ---- Library -----------------------------------------------------------
  new_announcement: {
    label: "New announcement",
    group: "library",
    priority: "high",
    audience: "everyone",
    route: section("announcements"),
  },
  announcement_updated: {
    label: "Announcement updated",
    group: "library",
    priority: "default",
    audience: "everyone",
    route: section("announcements"),
  },
  new_resource: {
    label: "New resource added",
    group: "library",
    priority: "low",
    audience: "student",
    route: section("resources"),
  },
  new_media: {
    label: "New media added",
    group: "library",
    priority: "low",
    audience: "student",
    route: section("media"),
  },

  // ---- Progress ----------------------------------------------------------
  badge_unlocked: {
    label: "Badge unlocked",
    group: "progress",
    priority: "default",
    audience: "student",
    route: section("leaderboard"),
  },
  level_gained: {
    label: "You levelled up",
    group: "progress",
    priority: "default",
    audience: "student",
    route: section("leaderboard"),
  },
  xp_awarded: {
    label: "XP awarded",
    group: "progress",
    priority: "default",
    audience: "student",
    route: section("leaderboard"),
  },

  // ---- People ------------------------------------------------------------
  invited: {
    label: "You were invited",
    group: "people",
    priority: "high",
    audience: "everyone",
    route: (slug) => `/p/${slug}`,
  },
  role_changed: {
    label: "Your role changed",
    group: "people",
    priority: "high",
    audience: "everyone",
    route: (slug) => `/p/${slug}`,
  },
  member_joined: {
    label: "Someone joined the class",
    group: "people",
    priority: "low",
    audience: "teacher",
    route: section("members"),
  },
  // Nothing creates these any more (see pokes.ts). The definition stays so the
  // ones already sitting in teachers' bells keep their label and still open the
  // leaderboard, instead of degrading to a generic "Notification" that goes
  // nowhere useful.
  poked: {
    label: "A student poked you",
    group: "people",
    priority: "low",
    audience: "teacher",
    route: section("leaderboard"),
  },

  // ---- Fees (0031) -------------------------------------------------------
  // In-app only: none of these is in the email list.
  fee_due: {
    label: "Fee due",
    group: "fees",
    priority: "default",
    audience: "student",
    route: section("fees"),
  },
  fee_claimed: {
    label: "A payment to check",
    group: "fees",
    priority: "default",
    audience: "teacher",
    route: section("fees"),
  },
  fee_confirmed: {
    label: "Payment confirmed",
    group: "fees",
    priority: "default",
    audience: "student",
    route: section("fees"),
  },
  fee_rejected: {
    label: "Payment not confirmed",
    group: "fees",
    priority: "high",
    audience: "student",
    route: section("fees"),
  },

  // ---- The weekly round (0032) -------------------------------------------
  // The student is told a note went home, and can read it on the overview.
  weekly_note: {
    label: "A note from your teacher",
    group: "progress",
    priority: "default",
    audience: "student",
    route: (slug) => `/p/${slug}`,
  },
};

export const NOTIFICATION_GROUPS: { id: NotificationGroup; label: string; description: string }[] = [
  { id: "classes", label: "Classes", description: "Reminders, live classes, cancellations and moves" },
  { id: "work", label: "Assignments", description: "New work, due dates, reviews and feedback" },
  { id: "library", label: "Announcements & library", description: "Notices, resources and media" },
  { id: "progress", label: "Progress", description: "XP, levels and badges" },
  { id: "people", label: "People", description: "Invitations, roles and roster changes" },
  { id: "fees", label: "Fees", description: "Fees due, payments to check and receipts" },
];

export function notificationDef(type: NotificationType): NotificationDef {
  return (
    NOTIFICATION_CATALOG[type] ?? {
      label: "Notification",
      group: "library",
      priority: "default",
      audience: "everyone",
      route: (slug: string) => `/p/${slug}`,
    }
  );
}

/**
 * Links stored by the old sender, which baked the route into every payload
 * before the portal's sections were real pages: `/p/x#announcements`,
 * `/p/x/manage`. The catalog knows the current home for those.
 */
const LEGACY_STORED_URL = /^\/p\/[^/#?]+(\/manage)?\/?(#.*)?$/;

/**
 * Where this notification should land. An explicit `url` in the payload wins so
 * a sender can point at something the catalog can't know about — unless it is a
 * legacy stored link, which the catalog routes afresh.
 */
export function notificationRoute(
  type: NotificationType,
  slug: string,
  payload: NotificationPayload = {}
): string {
  // Same-origin paths only: "//host" and "/\host" are other sites to a browser.
  const explicit = str(payload, "url");
  if (explicit && !LEGACY_STORED_URL.test(explicit)) {
    const safe = safeInternalPath(explicit, "");
    if (safe) return safe;
  }
  if (!slug) return "/me";
  return notificationDef(type).route(slug, payload);
}

/**
 * The one-line body shown on the phone. Title-level only — never feedback text,
 * scores, or anyone else's name.
 */
export function pushBody(
  type: NotificationType,
  payload: NotificationPayload = {},
  portalName = ""
): string {
  const subject = str(payload, "title");
  const def = notificationDef(type);
  if (subject) return portalName ? `${subject} · ${portalName}` : subject;
  return portalName ? `${def.label} in ${portalName}` : def.label;
}
