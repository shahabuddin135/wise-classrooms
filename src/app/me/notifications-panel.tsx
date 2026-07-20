"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Bell, ClipboardList, Clock, CheckCircle2, PencilLine, Award, TrendingUp, Mail, UserCog,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { markNotificationsReadAction } from "@/lib/actions/account";
import type { Notification } from "@/lib/data/notifications";

const META: Record<string, { label: string; Icon: LucideIcon }> = {
  new_assignment: { label: "New assignment posted", Icon: ClipboardList },
  due_soon: { label: "An assignment is due soon", Icon: Clock },
  submission_approved: { label: "Your submission was approved", Icon: CheckCircle2 },
  changes_requested: { label: "Changes were requested on your submission", Icon: PencilLine },
  badge_unlocked: { label: "You unlocked a badge", Icon: Award },
  level_gained: { label: "You leveled up!", Icon: TrendingUp },
  invited: { label: "You were invited to a portal", Icon: Mail },
  role_changed: { label: "Your role changed", Icon: UserCog },
};

export function NotificationsPanel({
  notifications,
  unreadCount,
}: {
  notifications: Notification[];
  unreadCount: number;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-4 w-4" />
          Notifications{unreadCount > 0 ? ` (${unreadCount})` : ""}
        </CardTitle>
        {unreadCount > 0 ? (
          <Button variant="ghost" size="sm" disabled={pending}
            onClick={() => start(async () => { await markNotificationsReadAction({ all: true }); router.refresh(); })}>
            Mark all read
          </Button>
        ) : null}
      </CardHeader>
      <CardContent>
        {notifications.length === 0 ? (
          <p className="text-sm text-muted-foreground">You&apos;re all caught up.</p>
        ) : (
          <ul className="divide-y">
            {notifications.map((n) => {
              const meta = META[n.type] ?? { label: "Notification", Icon: Bell };
              return (
                <li key={n.id} className={`flex items-center gap-3 py-2.5 text-sm ${n.read_at ? "text-muted-foreground" : "font-medium"}`}>
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${n.read_at ? "bg-muted text-muted-foreground" : "bg-primary-soft text-primary"}`}>
                    <meta.Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">{meta.label}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {new Date(n.created_at).toLocaleDateString()}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
