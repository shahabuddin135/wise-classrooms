import Link from "next/link";
import { Pin } from "lucide-react";
import { listAnnouncements, listResources, listMedia } from "@/lib/data/content";
import { listAssignments } from "@/lib/data/assignments";
import { getLeaderboard } from "@/lib/data/gamification";
import { getUser } from "@/lib/auth/permissions";
import { publicAssetUrl } from "@/lib/storage-url";
import { ArrowRight } from "lucide-react";
import { SafeExternalLink } from "@/components/ui/safe-external-link";
import { StatusPill, AssignmentStatusPill, type SubmissionDisplayStatus } from "@/components/ui/status-pill";
import { LeaderboardSection } from "@/components/portal/leaderboard-section";

const IMPORTANCE: Record<string, { label: string; className: string }> = {
  normal: { label: "Update", className: "bg-muted text-muted-foreground" },
  important: { label: "Important", className: "bg-info/10 text-info" },
  urgent: { label: "Urgent", className: "bg-warning/10 text-warning" },
};

function SectionHeading({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="mb-3 scroll-mt-28 text-xl font-semibold tracking-tight">
      {children}
    </h2>
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

function submissionDisplayStatus(
  assignmentStatus: string,
  my: string | null
): SubmissionDisplayStatus {
  if (assignmentStatus === "closed") return "closed";
  if (!my || my === "draft") return "not_started";
  return my as SubmissionDisplayStatus;
}

export async function PortalSections({
  portalId,
  slug,
  isAdmin = false,
}: {
  portalId: string;
  slug: string;
  isAdmin?: boolean;
}) {
  const [announcements, assignments, resources, media, allTime, weekly, user] =
    await Promise.all([
      listAnnouncements(portalId),
      listAssignments(portalId),
      listResources(portalId),
      listMedia(portalId),
      getLeaderboard(portalId, "all_time"),
      getLeaderboard(portalId, "weekly"),
      getUser(),
    ]);

  return (
    <div className="space-y-10">
      {/* Announcements */}
      <section aria-labelledby="announcements">
        <SectionHeading id="announcements">Announcements</SectionHeading>
        {announcements.length === 0 ? (
          <EmptyState>No announcements yet.</EmptyState>
        ) : (
          <ul className="space-y-3">
            {announcements.map((a) => {
              const imp = IMPORTANCE[a.importance] ?? IMPORTANCE.normal!;
              return (
                <li key={a.id} className="rounded-lg border bg-card p-4">
                  <div className="mb-1 flex items-center gap-2">
                    {a.is_pinned ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                        <Pin className="h-3 w-3" aria-hidden /> Pinned
                      </span>
                    ) : null}
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${imp.className}`}>
                      {imp.label}
                    </span>
                  </div>
                  <h3 className="font-semibold">{a.title}</h3>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-foreground/90">{a.body}</p>
                  {a.related_link ? (
                    <p className="mt-2 text-sm">
                      <SafeExternalLink href={a.related_link}>Related link</SafeExternalLink>
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Assignments */}
      <section aria-labelledby="assignments">
        <SectionHeading id="assignments">Assignments</SectionHeading>
        {assignments.length === 0 ? (
          <EmptyState>No assignments yet.</EmptyState>
        ) : (
          <ul className="space-y-3">
            {assignments.map(({ assignment: a, mySubmissionStatus }) => (
              <li key={a.id} className="rounded-lg border bg-card p-4 transition-shadow hover:shadow-elev1">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/p/${slug}/a/${a.id}`} className="font-semibold hover:underline">
                      {a.title}
                    </Link>
                    {a.summary ? (
                      <p className="mt-0.5 text-sm text-muted-foreground">{a.summary}</p>
                    ) : null}
                    {a.due_at ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Due {new Date(a.due_at).toLocaleString()}
                      </p>
                    ) : null}
                  </div>
                  {isAdmin ? (
                    <AssignmentStatusPill status={a.status} />
                  ) : (
                    <StatusPill status={submissionDisplayStatus(a.status, mySubmissionStatus)} />
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  {a.xp_reward > 0 ? (
                    <span className="text-xs font-medium text-accent">+{a.xp_reward} XP</span>
                  ) : (
                    <span />
                  )}
                  <Link
                    href={`/p/${slug}/a/${a.id}`}
                    className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                  >
                    {isAdmin
                      ? "View & review"
                      : mySubmissionStatus && mySubmissionStatus !== "draft"
                        ? "View submission"
                        : "Open & submit"}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Resources */}
      <section aria-labelledby="resources">
        <SectionHeading id="resources">Resources</SectionHeading>
        {resources.length === 0 ? (
          <EmptyState>No resources yet.</EmptyState>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {resources.map((r) => {
              const href = r.url ?? publicAssetUrl(r.storage_path) ?? "#";
              return (
                <li key={r.id} className="rounded-lg border bg-card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold">{r.title}</h3>
                    {r.is_featured ? (
                      <span className="rounded-full bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent">
                        Featured
                      </span>
                    ) : null}
                  </div>
                  {r.description ? (
                    <p className="mt-1 text-sm text-muted-foreground">{r.description}</p>
                  ) : null}
                  <p className="mt-2 text-sm">
                    <SafeExternalLink href={href}>Open resource</SafeExternalLink>
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Media */}
      <section aria-labelledby="media">
        <SectionHeading id="media">Media</SectionHeading>
        {media.length === 0 ? (
          <EmptyState>No media yet.</EmptyState>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {media.map((m) => (
              <li key={m.id} className="overflow-hidden rounded-lg border bg-card">
                {m.media_type === "embed" && m.source_url ? (
                  <iframe
                    src={m.source_url}
                    title={m.title}
                    loading="lazy"
                    allowFullScreen
                    className="aspect-video w-full"
                  />
                ) : m.media_type === "video_file" && m.storage_path ? (
                  <video controls preload="none" className="aspect-video w-full bg-black">
                    <source src={publicAssetUrl(m.storage_path) ?? undefined} />
                  </video>
                ) : m.storage_path ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={publicAssetUrl(m.storage_path) ?? ""}
                    alt={m.caption ?? m.title}
                    loading="lazy"
                    className="aspect-video w-full object-cover"
                  />
                ) : null}
                <div className="p-3">
                  <h3 className="text-sm font-semibold">{m.title}</h3>
                  {m.caption ? (
                    <p className="mt-0.5 text-xs text-muted-foreground">{m.caption}</p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Leaderboard */}
      {allTime.visible ? (
        <section aria-labelledby="leaderboard">
          <SectionHeading id="leaderboard">Leaderboard</SectionHeading>
          <LeaderboardSection weekly={weekly} allTime={allTime} currentUserId={user?.id} />
        </section>
      ) : null}
    </div>
  );
}
