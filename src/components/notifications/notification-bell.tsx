"use client";

import { useEffect, useState, useTransition } from "react";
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
import { markNotificationsReadAction } from "@/lib/actions/account";
import type { NotificationFeedItem } from "@/lib/data/notifications";
import type { NotificationType } from "@/lib/supabase/database.types";
import { notificationDef } from "@/lib/notifications/catalog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RelativeTime } from "@/components/ui/local-time";
import { cn } from "@/lib/utils";

/** Labels come from the shared catalog; only the icon choice is a UI concern. */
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

/** Kinds that change someone's plans, and so earn a warning accent. */
const URGENT: ReadonlySet<NotificationType> = new Set<NotificationType>([
  "class_started",
  "class_cancelled",
  "class_rescheduled",
  "class_reminder",
  "due_soon",
  "changes_requested",
]);

function setAppBadge(count: number) {
  try {
    const nav = navigator as Navigator & {
      setAppBadge?: (n?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    if (count > 0) void nav.setAppBadge?.(count);
    else void nav.clearAppBadge?.();
  } catch {
    /* unsupported */
  }
}

/**
 * The single home for notifications: a bell with an unread count and a feed.
 * Opening it marks everything read (server) and clears the installed app's
 * icon badge. Each item links to the exact thing that changed.
 */
export function NotificationBell({
  items,
  unreadCount,
}: {
  items: NotificationFeedItem[];
  unreadCount: number;
}) {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(unreadCount);
  const [seenProp, setSeenProp] = useState(unreadCount);
  const [, start] = useTransition();

  // The bell lives in the layout, which survives navigation, so fresh server
  // counts arrive as new props rather than a remount. Adopt them when they
  // change (the render-time sync React recommends over an effect).
  if (unreadCount !== seenProp) {
    setSeenProp(unreadCount);
    setUnread(unreadCount);
  }

  useEffect(() => {
    setAppBadge(unreadCount);
  }, [unreadCount]);

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next && unread > 0) {
      setUnread(0);
      setAppBadge(0);
      start(async () => {
        await markNotificationsReadAction({ all: true });
      });
    }
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        data-tour="notifications"
        className="relative flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <Bell className="size-4.5" aria-hidden />
        {unread > 0 ? (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold leading-none text-white ring-2 ring-background">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-88 max-w-[calc(100vw-1rem)] p-0">
        <div className="flex items-center justify-between border-b px-4 py-2.5">
          <p className="text-sm font-semibold">Notifications</p>
          {unreadCount > 0 ? (
            <span className="text-xs text-muted-foreground">{unreadCount} new</span>
          ) : null}
        </div>
        {items.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <Bell className="mx-auto size-5 text-muted-foreground" aria-hidden />
            <p className="mt-2 text-sm font-medium">You&apos;re all caught up</p>
            <p className="text-xs text-muted-foreground">New assignments, reviews and class changes show up here.</p>
          </div>
        ) : (
          <ul className="scroll-slim max-h-[min(70vh,26rem)] divide-y overflow-y-auto">
            {items.map((n) => {
              const Icon = ICONS[n.type] ?? Bell;
              const urgent = URGENT.has(n.type);
              return (
                <li key={n.id}>
                  <Link
                    href={n.href || "/me"}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-start gap-3 px-4 py-2.5 transition-colors hover:bg-accent",
                      !n.readAt && "bg-primary-soft/40"
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md",
                        n.readAt
                          ? "bg-muted text-muted-foreground"
                          : urgent
                            ? "bg-warning/15 text-warning"
                            : "bg-primary-soft text-primary"
                      )}
                    >
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-medium">{notificationDef(n.type).label}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {n.title || n.portalName}
                      </span>
                    </span>
                    <RelativeTime iso={n.createdAt} className="shrink-0 text-[11px] text-muted-foreground" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
