/**
 * The portal's navigation map — one definition for the sidebar, breadcrumbs,
 * and anything else that needs to name or link a section.
 *
 * Pure data (no React, no icons) so server and client code can both import it.
 * Icons are attached in the sidebar component by `key`.
 */

export type PortalSectionKey =
  | "overview"
  | "course"
  | "classes"
  | "assignments"
  | "announcements"
  | "agent"
  | "resources"
  | "media"
  | "leaderboard"
  | "week"
  | "members"
  | "fees"
  | "settings";

export type PortalNavItem = {
  key: PortalSectionKey;
  label: string;
  /** Path relative to /p/{slug}; "" is the overview. */
  segment: string;
  /** Who sees it in navigation. Pages still enforce access themselves. */
  audience: "everyone" | "admin" | "owner";
  /** Short help line, used for tooltips and empty states. */
  hint: string;
};

export type PortalNavGroup = { label: string; items: PortalNavItem[] };

export const PORTAL_NAV: PortalNavGroup[] = [
  {
    label: "Classroom",
    items: [
      { key: "overview", label: "Overview", segment: "", audience: "everyone", hint: "What's next, what's due, and what's new" },
      { key: "course", label: "Course", segment: "course", audience: "everyone", hint: "What the course covers, module by module" },
      { key: "classes", label: "Classes", segment: "classes", audience: "everyone", hint: "Every class, with its own work and materials" },
      { key: "assignments", label: "Assignments", segment: "assignments", audience: "everyone", hint: "Work to submit, due dates and feedback" },
      { key: "announcements", label: "Announcements", segment: "announcements", audience: "everyone", hint: "Notices from your teachers" },
      { key: "agent", label: "AI Agent", segment: "agent", audience: "everyone", hint: "Ask about the course, get hints and drafts" },
    ],
  },
  {
    label: "Library",
    items: [
      { key: "resources", label: "Resources", segment: "resources", audience: "everyone", hint: "Links, files and tools" },
      { key: "media", label: "Media", segment: "media", audience: "everyone", hint: "Class recordings, videos and images" },
      { key: "leaderboard", label: "Leaderboard", segment: "leaderboard", audience: "everyone", hint: "XP rankings for the class" },
    ],
  },
  {
    label: "Manage",
    items: [
      { key: "week", label: "This week", segment: "week", audience: "admin", hint: "Who needs you, and a note home for every family" },
      { key: "members", label: "Members", segment: "members", audience: "admin", hint: "Students, teachers and invitations" },
      { key: "fees", label: "Fees", segment: "fees", audience: "admin", hint: "Who has paid, what is due, and receipts" },
      { key: "settings", label: "Settings", segment: "settings", audience: "admin", hint: "Branding, access, joining and badges" },
    ],
  },
];

export function portalHref(slug: string, segment = ""): string {
  return segment ? `/p/${slug}/${segment}` : `/p/${slug}`;
}

export function navItem(key: PortalSectionKey): PortalNavItem {
  for (const group of PORTAL_NAV) {
    const item = group.items.find((i) => i.key === key);
    if (item) return item;
  }
  throw new Error(`Unknown portal section: ${key}`);
}

/**
 * Which section a pathname belongs to, for highlighting the sidebar.
 *
 * `null` for a classroom page that is deliberately not in the rail, such as
 * the course agent: no item should light up when you are somewhere the rail
 * cannot take you, and pretending it is the overview would just be wrong.
 */
export function activeSection(pathname: string, slug: string): PortalSectionKey | null {
  const base = `/p/${slug}`;
  if (pathname === base || pathname === `${base}/`) return "overview";
  const rest = pathname.slice(base.length + 1);
  const first = rest.split("/")[0];
  // Assignment detail lives at /a/{id} for link compatibility.
  if (first === "a") return "assignments";
  for (const group of PORTAL_NAV) {
    for (const item of group.items) {
      if (item.segment && item.segment === first) return item.key;
    }
  }
  return null;
}

export type PortalAccess = {
  isAdmin: boolean;
  isOwner: boolean;
  leaderboardVisible: boolean;
  /** The course agent: a model key is configured and the viewer is a member or teacher. */
  assistant?: boolean;
};

/** Navigation groups filtered to what this viewer should see. */
export function visibleNav(access: PortalAccess): PortalNavGroup[] {
  return PORTAL_NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      if (item.key === "leaderboard" && !access.leaderboardVisible && !access.isAdmin) return false;
      if (item.key === "agent" && !access.assistant) return false;
      if (item.audience === "admin") return access.isAdmin;
      if (item.audience === "owner") return access.isOwner;
      return true;
    }),
  })).filter((group) => group.items.length > 0);
}
