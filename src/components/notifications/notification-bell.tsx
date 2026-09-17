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
import { ToneBadge, ToneIcon } from "@/components/ui/tone";
import { KIND_TONE } from "@/lib/ui/tones";

/** Labels come from the shared catalog; only the icon choice is a UI concern. */
/**
 * A notification wears the colour of what it is about, the same colour that
 * thing has everywhere else: an orange row is about work, a teal one about a
 * class. Urgent class changes are red whatever their group.
 */
const TYPE_TONE: Partial<Record<NotificationType, string>> = {
  new_announcement: KIND_TONE.announcement,
  announcement_updated: KIND_TONE.announcement,
  new_resource: KIND_TONE.resource,
  new_media: KIND_TONE.media,
};
const GROUP_TONE: Record<string, string> = {
  classes: KIND_TONE.class,
  work: KIND_TONE.assignment,
  library: KIND_TONE.resource,
  progress: KIND_TONE.xp,
  people: KIND_TONE.member,
};
function toneFor(type: NotificationType, urgent: boolean): string {
  if (urgent) return "tone-29";
  return TYPE_TONE[type] ?? GROUP_TONE[notificationDef(type).group] ?? KIND_TONE.neutral;
}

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
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 animate-pop-in items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold leading-none text-white ring-2 ring-background">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-88 max-w-[calc(100vw-1rem)] p-0">
        <div className="flex items-center justify-between border-b px-4 py-2.5">
          <p className="text-sm font-semibold">Notifications</p>
          {unreadCount > 0 ? (
            <ToneBadge tone="tone-29" solid>
              {unreadCount} new
            </ToneBadge>
          ) : null}
        </div>
        {items.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <span className="tone-150 mx-auto flex size-10 items-center justify-center rounded-full bg-tone-soft text-tone">
              <Bell className="size-5" aria-hidden />
            </span>
            <p className="mt-2 text-sm font-medium">You&apos;re all caught up</p>
            <p className="text-xs text-muted-foreground">New assignments, reviews and class changes show up here.</p>
          </div>
        ) : (
          <ul className="scroll-slim max-h-[min(70vh,26rem)] divide-y overflow-y-auto">
            {items.map((n) => {
              const Icon = ICONS[n.type] ?? Bell;
              const urgent = URGENT.has(n.type);
              const tone = toneFor(n.type, urgent);
              return (
                <li key={n.id} className={tone}>
                  <Link
                    href={n.href || "/me"}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-start gap-3 border-l-[3px] px-4 py-2.5 transition-colors hover:bg-tone-soft/60",
                      n.readAt ? "border-l-transparent" : "border-l-tone-fill bg-tone-soft/40"
                    )}
                  >
                    <ToneIcon icon={Icon} tone={n.readAt ? `${tone} tone-quiet` : tone} size="sm" solid={!n.readAt && urgent} className="mt-0.5" />
                    <span className="min-w-0 flex-1">
                      <span className={cn("block text-[13px]", n.readAt ? "font-medium" : "font-semibold text-tone")}>
                        {notificationDef(n.type).label}
                      </span>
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
