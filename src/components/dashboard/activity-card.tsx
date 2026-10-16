import Link from "next/link";
import { CheckCircle2, ClipboardList, Film, FolderOpen, Megaphone, Send, TrendingUp, UserPlus, type AppIcon } from "@/components/icons";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { RelativeTime } from "@/components/ui/local-time";
import { DashCard } from "@/components/dashboard/dash-card";
import type { ActivityItem, ActivityKind } from "@/lib/dashboard";

const KIND_ICON: Record<ActivityKind, AppIcon> = {
  submission: Send,
  review: CheckCircle2,
  announcement: Megaphone,
  assignment: ClipboardList,
  media: Film,
  resource: FolderOpen,
  member: UserPlus,
};

/** What happened lately in the class, newest first, each line a link to it. */
export function ActivityCard({ items, isAdmin }: { items: ActivityItem[]; isAdmin: boolean }) {
  return (
    <DashCard title="Recent activity" icon={TrendingUp} bodyClassName="py-1.5">
      {items.length === 0 ? (
        <p className="py-6 text-center text-[13px] text-muted-foreground">
          {isAdmin ? "Hand-ins, new members and new posts will show up here." : "New work and posts will show up here."}
        </p>
      ) : (
        <ul>
          {items.map((item) => {
            const Icon = KIND_ICON[item.kind];
            const person = item.kind === "submission" || item.kind === "member";
            const line = (
              <>
                {person ? (
                  <Avatar className="size-8">
                    {item.avatarUrl ? <AvatarImage src={item.avatarUrl} alt="" /> : null}
                    <AvatarFallback className="bg-muted text-[11px] font-semibold text-foreground/80">
                      {(item.actor ?? "?").trim().charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                ) : (
                  <span className="tone-brand flex size-8 shrink-0 items-center justify-center rounded-full bg-tone-soft text-tone">
                    <Icon className="size-4" aria-hidden />
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate text-[13px]">
                  {item.actor ? <span className="font-medium">{item.actor} </span> : null}
                  <span className="text-foreground/80">{item.verb}</span>
                  {item.object ? <span className="font-medium"> {item.object}</span> : null}
                </span>
                <RelativeTime iso={item.at} className="shrink-0 text-[12px] whitespace-nowrap text-muted-foreground" />
              </>
            );
            return (
              <li key={item.id}>
                {item.href ? (
                  <Link href={item.href} className="-mx-2 flex items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-muted/60">
                    {line}
                  </Link>
                ) : (
                  <div className="flex items-center gap-3 py-2">{line}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </DashCard>
  );
}
