import type { NotificationType } from "@/lib/supabase/database.types";
import type { NtfyPriority } from "@/lib/push/ntfy";

/**
 * One definition per notification kind, shared by the in-app bell, the push
 * sender, and the notification settings screen.
 *
 * Every kind must answer three questions:
 *   1. What does a person call this? (`label`)
 *   2. Where does tapping it take them? (`route`) — no notification may be a
 *      dead end that dumps you on the class home page to hunt for what changed.
 *   3. Is it worth waking a phone for? (`priority`)
 *
 * Deliberately React-free so the server can import it without pulling in icons.
 */

export type NotificationGroup = "classes" | "work" | "library" | "progress" | "people";

export type NotificationPayload = Record<string, unknown>;

export type NotificationDef = {
  label: string;
  group: NotificationGroup;
  priority: NtfyPriority;
  /** ntfy emoji shortcodes — these become the icon on the phone. */
  tags: string[];
  /** Who normally receives it; drives the grouping in notification settings. */
  audience: "student" | "teacher" | "everyone";
  /** In-app route for this event. `slug` is the portal, `payload` the extras. */
  route: (slug: string, payload: NotificationPayload) => string;
};

function str(payload: NotificationPayload, key: string): string | null {
  const value = payload[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** Route to a specific assignment, falling back to the assignments section. */
function assignmentRoute(slug: string, payload: NotificationPayload): string {
  const id = str(payload, "assignment_id");
  return id ? `/p/${slug}/a/${id}` : `/p/${slug}#assignments`;
}

function reviewRoute(slug: string, payload: NotificationPayload): string {
  const id = str(payload, "assignment_id");
  return id ? `/p/${slug}/a/${id}/review` : `/p/${slug}#assignments`;
}

function section(anchor: string) {
  return (slug: string) => `/p/${slug}#${anchor}`;
}

export const NOTIFICATION_CATALOG: Record<NotificationType, NotificationDef> = {
  // ---- Classes -----------------------------------------------------------
  class_scheduled: {
    label: "New class scheduled",
    group: "classes",
    priority: "default",
    tags: ["calendar"],
    audience: "student",
    route: section("classes"),
  },
  class_reminder: {
    label: "Class starting soon",
    group: "classes",
    priority: "high",
    tags: ["bell"],
    audience: "everyone",
    route: section("classes"),
  },
  class_started: {
    label: "Class is live now",
    group: "classes",
    priority: "urgent",
    tags: ["red_circle"],
    audience: "everyone",
    route: section("classes"),
  },
  class_cancelled: {
    label: "Class cancelled",
    group: "classes",
    priority: "high",
    tags: ["x"],
    audience: "everyone",
    route: section("classes"),
  },
  class_rescheduled: {
    label: "Class moved",
    group: "classes",
    priority: "high",
    tags: ["calendar"],
    audience: "everyone",
    route: section("classes"),
  },

  // ---- Work --------------------------------------------------------------
  new_assignment: {
    label: "New assignment",
    group: "work",
    priority: "high",
    tags: ["memo"],
    audience: "student",
    route: assignmentRoute,
  },
  assignment_updated: {
    label: "Assignment updated",
    group: "work",
    priority: "default",
    tags: ["pencil2"],
    audience: "student",
    route: assignmentRoute,
  },
  due_soon: {
    label: "Assignment due soon",
    group: "work",
    priority: "high",
    tags: ["hourglass"],
    audience: "student",
    route: assignmentRoute,
  },
  new_submission: {
    label: "New submission to review",
    group: "work",
    priority: "default",
    tags: ["inbox_tray"],
    audience: "teacher",
    route: reviewRoute,
  },
  submission_approved: {
    label: "Submission approved",
    group: "work",
    priority: "high",
    tags: ["white_check_mark"],
    audience: "student",
    route: assignmentRoute,
  },
  submission_rejected: {
    label: "Submission not accepted",
    group: "work",
    priority: "high",
    tags: ["no_entry"],
    audience: "student",
    route: assignmentRoute,
  },
  changes_requested: {
    label: "Changes requested",
    group: "work",
    priority: "high",
    tags: ["pencil2"],
    audience: "student",
    route: assignmentRoute,
  },
  feedback_received: {
    label: "New feedback on your work",
    group: "work",
    priority: "default",
    tags: ["speech_balloon"],
    audience: "student",
    route: assignmentRoute,
  },

  // ---- Library -----------------------------------------------------------
  new_announcement: {
    label: "New announcement",
    group: "library",
    priority: "high",
    tags: ["loudspeaker"],
    audience: "everyone",
    route: section("announcements"),
  },
  announcement_updated: {
    label: "Announcement updated",
    group: "library",
    priority: "default",
    tags: ["loudspeaker"],
    audience: "everyone",
    route: section("announcements"),
  },
  new_resource: {
    label: "New resource added",
    group: "library",
    priority: "low",
    tags: ["books"],
    audience: "student",
    route: section("resources"),
  },
  new_media: {
    label: "New media added",
    group: "library",
    priority: "low",
    tags: ["film_frames"],
    audience: "student",
    route: section("media"),
  },

  // ---- Progress ----------------------------------------------------------
  badge_unlocked: {
    label: "Badge unlocked",
    group: "progress",
    priority: "default",
    tags: ["medal"],
    audience: "student",
    route: section("home"),
  },
  level_gained: {
    label: "You levelled up",
    group: "progress",
    priority: "default",
    tags: ["star"],
    audience: "student",
    route: section("home"),
  },
  xp_awarded: {
    label: "XP awarded",
    group: "progress",
    priority: "default",
    tags: ["sparkles"],
    audience: "student",
    route: section("home"),
  },

  // ---- People ------------------------------------------------------------
  invited: {
    label: "You were invited",
    group: "people",
    priority: "high",
    tags: ["envelope"],
    audience: "everyone",
    route: (slug) => `/p/${slug}`,
  },
  role_changed: {
    label: "Your role changed",
    group: "people",
    priority: "high",
    tags: ["key"],
    audience: "everyone",
    route: (slug) => `/p/${slug}`,
  },
  member_joined: {
    label: "Someone joined the class",
    group: "people",
    priority: "low",
    tags: ["wave"],
    audience: "teacher",
    route: (slug) => `/p/${slug}/manage`,
  },
  poked: {
    label: "A student poked you",
    group: "people",
    priority: "low",
    tags: ["point_right"],
    audience: "teacher",
    route: (slug) => `/p/${slug}`,
  },
};

export const NOTIFICATION_GROUPS: { id: NotificationGroup; label: string; description: string }[] = [
  { id: "classes", label: "Classes", description: "Reminders, live classes, cancellations and moves" },
  { id: "work", label: "Assignments", description: "New work, due dates, reviews and feedback" },
  { id: "library", label: "Announcements & library", description: "Notices, resources and media" },
  { id: "progress", label: "Progress", description: "XP, levels and badges" },
  { id: "people", label: "People", description: "Invitations, roles and roster changes" },
];

export function notificationDef(type: NotificationType): NotificationDef {
  return (
    NOTIFICATION_CATALOG[type] ?? {
      label: "Notification",
      group: "library",
      priority: "default",
      tags: ["bell"],
      audience: "everyone",
      route: (slug: string) => `/p/${slug}`,
    }
  );
}

/**
 * Where this notification should land. An explicit `url` in the payload always
 * wins so a sender can point at something the catalog can't know about.
 */
export function notificationRoute(
  type: NotificationType,
  slug: string,
  payload: NotificationPayload = {}
): string {
  const explicit = str(payload, "url");
  if (explicit && explicit.startsWith("/")) return explicit;
  if (!slug) return "/me";
  return notificationDef(type).route(slug, payload);
}

/**
 * The one-line body shown on the phone. Title-level only — never feedback text,
 * scores, or anyone else's name (see the push security note in push/ntfy.ts).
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
