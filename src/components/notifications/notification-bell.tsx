"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  Bell,
  ClipboardList,
  Megaphone,
  Inbox,
  Clock,
  CheckCircle2,
  XCircle,
  PencilLine,
  Award,
  TrendingUp,
  Mail,
  UserCog,
  CalendarPlus,
  CalendarClock,
  CalendarX2,
  Radio,
  FolderPlus,
  Film,
  MessageSquare,
  Sparkles,
  UserPlus,
  Hand,
  type AppIcon,
} from "@/components/icons";
import { toast } from "@/components/ui/toast";
import { markNotificationsReadAction } from "@/lib/actions/account";
import type { NotificationFeedItem } from "@/lib/data/notifications";
import type { NotificationType } from "@/lib/supabase/database.types";
import { notificationDef } from "@/lib/notifications/catalog";

/** Labels live in the shared catalog; only the icon choice is a UI concern. */
const ICONS: Record<NotificationType, AppIcon> = {
  new_assignment: ClipboardList,
  assignment_updated: ClipboardList,
  new_announcement: Megaphone,
  announcement_updated: Megaphone,
  new_submission: Inbox,
  due_soon: Clock,
  submission_approved: CheckCircle2,
  submission_rejected: XCircle,
  changes_requested: PencilLine,
  feedback_received: MessageSquare,
  badge_unlocked: Award,
  level_gained: TrendingUp,
  xp_awarded: Sparkles,
  invited: Mail,
  role_changed: UserCog,
  member_joined: UserPlus,
  poked: Hand,
  class_scheduled: CalendarPlus,
  class_reminder: CalendarClock,
  class_started: Radio,
  class_cancelled: CalendarX2,
  class_rescheduled: CalendarClock,
  new_resource: FolderPlus,
  new_media: Film,
};

/** Kinds urgent enough to earn a coloured accent in the list. */
const URGENT: ReadonlySet<NotificationType> = new Set<NotificationType>([
  "class_started",
  "class_cancelled",
  "class_rescheduled",
  "class_reminder",
  "due_soon",
]);

const CURSOR_KEY = "wp-notif-cursor";

function setBadge(count: number) {
  try {
    const nav = navigator as Navigator & {
      setAppBadge?: (n?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    if (count > 0) nav.setAppBadge?.(count);
    else nav.clearAppBadge?.();
  } catch {
    /* unsupported */
  }
}

function timeAgo(iso: string): string {
  const s = Math.max(1, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return "now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

/** The single home for notifications: a header bell with an unread badge and a
 *  dropdown feed. Also sets the installed-app icon badge and nudges (toast) when
 *  new notifications have arrived since this browser last looked. */
export function NotificationBell({
  items,
  unreadCount,
}: {
  items: NotificationFeedItem[];
  unreadCount: number;
}) {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(unreadCount);
  const [, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);

  // Badge + toast nudge on load, once per new batch (per browser).
  useEffect(() => {
    setBadge(unreadCount);
    if (items.length === 0) return;
    let cursor = 0;
    try {
      cursor = Number(localStorage.getItem(CURSOR_KEY) ?? 0);
    } catch {
      cursor = 0;
    }
    const fresh = items.filter((i) => !i.readAt && Date.parse(i.createdAt) > cursor);
    const newest = Date.parse(items[0]!.createdAt);
    try {
      if (Number.isFinite(newest)) localStorage.setItem(CURSOR_KEY, String(newest));
    } catch {
      /* ignore */
    }
    if (fresh.length > 0) {
      const n = fresh.length;
      toast(`You have ${n} new notification${n > 1 ? "s" : ""} — open the bell`, "info");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle() {
    const next = !open;
    setOpen(next);
    // Opening clears the unread state (badge + server read_at).
    if (next && unread > 0) {
      setUnread(0);
      setBadge(0);
      start(async () => {
        await markNotificationsReadAction({ all: true });
      });
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-haspopup="menu"
        aria-expanded={open}
        className="relative flex h-9 w-9 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Bell className="h-5 w-5" aria-hidden />
        {unread > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold leading-none text-danger-foreground ring-2 ring-background">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-1.5rem)] origin-top-right animate-pop-in overflow-hidden rounded-2xl border bg-card shadow-elev2"
        >
          <div className="border-b px-4 py-3">
            <p className="text-sm font-semibold">Notifications</p>
          </div>
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">You&apos;re all caught up.</p>
          ) : (
            <ul className="max-h-[70vh] divide-y overflow-y-auto sm:max-h-96">
              {items.map((n) => {
                const Icon = ICONS[n.type] ?? Bell;
                const label = notificationDef(n.type).label;
                const urgent = URGENT.has(n.type);
                return (
                  <li key={n.id}>
                    <Link
                      href={n.href || "/me"}
                      onClick={() => setOpen(false)}
                      className={`flex items-start gap-3 px-4 py-3 transition-colors hover:bg-muted ${n.readAt ? "" : "bg-primary-soft/30"}`}
                    >
                      <span
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                          n.readAt
                            ? "bg-muted text-muted-foreground"
                            : urgent
                              ? "bg-warning/15 text-warning"
                              : "bg-primary-soft text-primary"
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-foreground">{label}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {n.title ? n.title : n.portalName}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(n.createdAt)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
