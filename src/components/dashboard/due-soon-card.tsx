import Link from "next/link";
import { ClipboardList } from "@/components/icons";
import { LocalTime } from "@/components/ui/local-time";
import { CardLink, DashCard, Pill } from "@/components/dashboard/dash-card";
import { DateTile } from "@/components/dashboard/date-tile";
import { duePill, type SubmissionTally } from "@/lib/dashboard";
import type { AssignmentListItem } from "@/lib/data/assignments";

/**
 * The next few deadlines. A teacher sees how many have handed in and what is
 * waiting for review; a student sees where their own work stands.
 */
export function DueSoonCard({
  items,
  tallies,
  students,
  isAdmin,
  assignmentsHref,
  base,
  sourceTimeZone,
  serverNow,
}: {
  items: AssignmentListItem[];
  tallies: Map<string, SubmissionTally>;
  students: number;
  isAdmin: boolean;
  /** /p/{slug}/assignments */
  assignmentsHref: string;
  /** /p/{slug} — assignments live at base/a/{id}. */
  base: string;
  sourceTimeZone: string | null;
  serverNow: number;
}) {
  return (
    <DashCard title="Due soon" icon={ClipboardList} action={<CardLink href={assignmentsHref} />} data-tour="due-soon" bodyClassName="py-1">
      {items.length === 0 ? (
        <p className="py-6 text-center text-[13px] text-muted-foreground">
          {isAdmin ? "No assignments yet. Use + New to set the first one." : "Nothing due right now."}
        </p>
      ) : (
        <ul className="divide-y">
          {items.map(({ assignment: a, mySubmissionStatus }) => {
            const tally = tallies.get(a.id);
            const pill = duePill({ isAdmin, dueAt: a.due_at, now: serverNow, tally, mine: mySubmissionStatus });
            return (
              <li key={a.id} className="group relative flex items-center gap-4 py-3">
                <DateTile iso={a.due_at} sourceTz={sourceTimeZone} month={false} className="h-[3.25rem] w-12" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href={isAdmin ? `${base}/a/${a.id}/review` : `${base}/a/${a.id}`}
                      className="min-w-0 truncate text-[15px] font-semibold outline-none after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4 focus-visible:underline"
                    >
                      {a.title}
                    </Link>
                    <Pill tone={pill.tone}>{pill.label}</Pill>
                  </div>
                  <p className="mt-1 truncate text-[13px] text-muted-foreground">
                    {a.due_at ? (
                      <>
                        Due <LocalTime iso={a.due_at} sourceTz={sourceTimeZone} style="time" />
                      </>
                    ) : (
                      "No due date"
                    )}
                    {" · "}
                    {isAdmin
                      ? `${tally?.submitted ?? 0} / ${students} submitted`
                      : a.xp_reward > 0
                        ? `${a.xp_reward} XP`
                        : a.status === "closed"
                          ? "Closed"
                          : "Open"}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </DashCard>
  );
}
