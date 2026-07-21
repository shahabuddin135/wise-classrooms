"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, X } from "lucide-react";
import { toast } from "@/components/ui/toast";
import type { NotificationAlert } from "@/lib/data/notifications";
import type { NotificationType } from "@/lib/supabase/database.types";

const ANNOUNCEMENT_IMG = "https://res.cloudinary.com/dqkt0g0he/image/upload/v1784578545/announcement_lxp8qo.png";
const ASSIGNMENT_IMG = "https://res.cloudinary.com/dqkt0g0he/image/upload/v1784578541/assignment-removebg-preview_pyejmc.png";

const META: Partial<Record<NotificationType, { img?: string; label: string }>> = {
  new_announcement: { img: ANNOUNCEMENT_IMG, label: "New announcement" },
  announcement_updated: { img: ANNOUNCEMENT_IMG, label: "Announcement updated" },
  new_assignment: { img: ASSIGNMENT_IMG, label: "New assignment" },
  assignment_updated: { img: ASSIGNMENT_IMG, label: "Assignment updated" },
};

const CURSOR_KEY = "wp-alert-cursor";

function setBadge(count: number) {
  try {
    const nav = navigator as Navigator & {
      setAppBadge?: (n?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    if (count > 0) nav.setAppBadge?.(count);
    else nav.clearAppBadge?.();
  } catch {
    /* unsupported — ignore */
  }
}

/**
 * Mounted app-wide for signed-in users. On load it:
 *  - sets the installed-app icon badge to the unread count (where supported),
 *  - shows a dismissable popup + a toast nudge for notifications newer than the
 *    last time this browser saw them (so it fires once per new update).
 */
export function NotificationAlerts({
  items,
  unreadCount,
}: {
  items: NotificationAlert[];
  unreadCount: number;
}) {
  const [visible, setVisible] = useState<NotificationAlert[]>([]);

  useEffect(() => {
    setBadge(unreadCount);
    if (items.length === 0) return;

    let cursor = 0;
    try {
      cursor = Number(localStorage.getItem(CURSOR_KEY) ?? 0);
    } catch {
      cursor = 0;
    }

    const newest = Date.parse(items[0]!.createdAt);
    const fresh = items.filter((i) => Date.parse(i.createdAt) > cursor);

    // Advance the cursor so the same updates don't pop again on the next page.
    try {
      if (Number.isFinite(newest)) localStorage.setItem(CURSOR_KEY, String(newest));
    } catch {
      /* ignore */
    }

    if (fresh.length > 0) {
      setVisible(fresh.slice(0, 3));
      const n = fresh.length;
      toast(`You have ${n} new update${n > 1 ? "s" : ""} — check your notifications`, "info");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function dismiss(id: string) {
    setVisible((cur) => cur.filter((x) => x.id !== id));
  }

  if (visible.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-4 z-[90] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-4">
      {visible.map((item) => {
        const meta = META[item.type] ?? { label: "New notification" };
        const href = item.portalSlug ? `/p/${item.portalSlug}` : "/me";
        return (
          <div
            key={item.id}
            role="status"
            className="pointer-events-auto flex w-full animate-fade-up items-start gap-3 rounded-2xl border bg-card p-3 shadow-elev2 sm:w-96"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary-soft">
              {meta.img ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={meta.img} alt="" className="h-full w-full object-contain" />
              ) : (
                <Bell className="h-5 w-5 text-primary" aria-hidden />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{meta.label}</p>
              <p className="truncate text-sm text-muted-foreground">
                {item.title ? item.title : item.portalName || "Open to see more"}
              </p>
              <Link
                href={href}
                onClick={() => dismiss(item.id)}
                className="mt-1 inline-block text-sm font-semibold text-primary hover:underline"
              >
                View →
              </Link>
            </div>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss"
              className="-mr-1 rounded-full p-1 text-muted-foreground hover:bg-muted"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
