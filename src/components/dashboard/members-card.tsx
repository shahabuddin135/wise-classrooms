import { Users } from "@/components/icons";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { CardLink, DashCard } from "@/components/dashboard/dash-card";
import type { MemberSummary } from "@/lib/data/dashboard";
import { cn } from "@/lib/utils";

/** "Maya Chen" -> "MC". (The account menu has one too, but it is a client module.) */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

/**
 * Who is in the class: a row of faces (a green dot on whoever is here right
 * now), then the headcount by role and how many are online. Visitors, who may
 * not see the member list, get the bare count.
 */
export function MembersCard({
  summary,
  total,
  membersHref,
}: {
  summary: MemberSummary | null;
  /** Active members, for when the list itself is hidden from the viewer. */
  total: number;
  /** Where "View all" goes; null when the viewer has no member page. */
  membersHref: string | null;
}) {
  const shown = summary?.faces ?? [];
  const everyone = summary ? summary.students + summary.teachers : total;
  const more = Math.max(0, everyone - shown.length);
  const stats = summary
    ? [
        { n: summary.students, label: summary.students === 1 ? "Student" : "Students" },
        { n: summary.teachers, label: summary.teachers === 1 ? "Teacher" : "Teachers" },
        { n: summary.online, label: "Online now" },
      ]
    : [{ n: total, label: total === 1 ? "Member" : "Members" }];

  return (
    <DashCard title="Class members" icon={Users} action={membersHref ? <CardLink href={membersHref} /> : null} bodyClassName="py-4">
      {shown.length > 0 ? (
        <ul className="flex items-center -space-x-2.5 2xl:space-x-2" aria-label="Some of the class">
          {shown.map((p) => (
            <li key={p.userId} className="relative shrink-0" title={p.online ? `${p.name} (online)` : p.name}>
              <Avatar className="size-11 ring-2 ring-card">
                {p.avatarUrl ? <AvatarImage src={p.avatarUrl} alt="" /> : null}
                <AvatarFallback className={cn("text-[13px] font-semibold", p.isTeacher ? "bg-primary text-primary-foreground" : "bg-muted text-foreground/80")}>
                  {initials(p.name)}
                </AvatarFallback>
              </Avatar>
              {p.online ? (
                <span className="absolute right-0 bottom-0 z-10 size-3 rounded-full bg-success ring-2 ring-card">
                  <span className="sr-only">online</span>
                </span>
              ) : null}
              <span className="sr-only">{p.name}</span>
            </li>
          ))}
          {more > 0 ? (
            <li className="relative flex size-11 shrink-0 items-center justify-center rounded-full border bg-card text-[13px] font-semibold text-primary ring-2 ring-card">
              +{more}
            </li>
          ) : null}
        </ul>
      ) : null}

      <dl className={cn("grid divide-x", shown.length > 0 && "mt-4", stats.length === 3 ? "grid-cols-3" : "grid-cols-1")}>
        {stats.map((s, i) => (
          <div key={s.label} className={cn("flex min-w-0 flex-col", i > 0 && "pl-4", i < stats.length - 1 && "pr-2")}>
            <dt className="order-2 mt-1.5 text-[13px] leading-tight text-muted-foreground">{s.label}</dt>
            <dd className="tabular order-1 font-display text-[32px] leading-none font-normal">{s.n}</dd>
          </div>
        ))}
      </dl>
    </DashCard>
  );
}
