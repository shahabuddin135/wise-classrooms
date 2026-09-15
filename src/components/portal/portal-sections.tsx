import Image from "next/image";
import Link from "next/link";
import { Pin, ArrowRight, PenLine, Eye, ClipboardList } from "@/components/icons";
import { listAnnouncements, listResources, listMedia } from "@/lib/data/content";
import { listAssignments } from "@/lib/data/assignments";
import { getLeaderboard } from "@/lib/data/gamification";
import { getUser } from "@/lib/auth/permissions";
import { publicAssetUrl } from "@/lib/storage-url";
import { cn } from "@/lib/utils";
import { SafeExternalLink } from "@/components/ui/safe-external-link";
import { CollapsibleList } from "@/components/ui/collapsible-list";
import { StatusPill, AssignmentStatusPill, type SubmissionDisplayStatus } from "@/components/ui/status-pill";
import { LeaderboardSection } from "@/components/portal/leaderboard-section";
import { MediaEmbed, MediaSourceLink } from "@/components/ui/media-embed";
import { DueCountdown } from "@/components/ui/due-countdown";

const IMPORTANCE: Record<string, { label: string; className: string }> = {
  normal: { label: "Update", className: "bg-muted text-muted-foreground" },
  important: { label: "Important", className: "bg-info/10 text-info" },
  urgent: { label: "Urgent", className: "bg-warning/10 text-warning" },
};

// Section artwork (Cloudinary). Transparent "removebg" versions are used so they
// sit cleanly on the gradient headers.
const CLOUD = "https://res.cloudinary.com/dqkt0g0he/image/upload";
const SECTION_ART = {
  announcement: `${CLOUD}/v1784578545/announcement_lxp8qo.png`,
  assignment: `${CLOUD}/v1784578541/assignment-removebg-preview_pyejmc.png`,
  resources: `${CLOUD}/v1784578541/resources-removebg-preview_zklopo.png`,
  media: `${CLOUD}/v1784578541/media-removebg-preview_elmro0.png`,
  leaderboard: `${CLOUD}/v1784578541/leaderboard-removebg-preview_zpiqgb.png`,
} as const;

/**
 * Section identity. Colour comes from tokens rather than fixed pastels so both
 * themes work — a hardcoded #fff7f3 header is invisible text on a dark surface.
 * Each accent is a Tailwind class pair, not a hex string.
 */
const SECTION_THEMES = {
  announcements: {
    art: SECTION_ART.announcement,
    eyebrow: "Class updates",
    description: "News, reminders, and important notices",
    accent: "text-g-red",
    tint: "bg-g-red/10",
    rail: "bg-g-red",
  },
  assignments: {
    art: SECTION_ART.assignment,
    eyebrow: "Your work",
    description: "Tasks, due dates, submissions, and XP",
    accent: "text-g-blue",
    tint: "bg-g-blue/10",
    rail: "bg-g-blue",
  },
  resources: {
    art: SECTION_ART.resources,
    eyebrow: "Learning library",
    description: "Useful links, files, references, and tools",
    accent: "text-g-green",
    tint: "bg-g-green/10",
    rail: "bg-g-green",
  },
  media: {
    art: SECTION_ART.media,
    eyebrow: "Watch and explore",
    description: "Videos, images, and class highlights",
    accent: "text-g-blue",
    tint: "bg-g-blue/10",
    rail: "bg-g-blue",
  },
  leaderboard: {
    art: SECTION_ART.leaderboard,
    eyebrow: "Class ranking",
    description: "See how everyone is progressing",
    accent: "text-g-yellow",
    tint: "bg-g-yellow/10",
    rail: "bg-g-yellow",
  },
} as const;

function SectionFrame({
  id,
  title,
  children,
}: {
  id: keyof typeof SECTION_THEMES;
  title: string;
  children: React.ReactNode;
}) {
  const theme = SECTION_THEMES[id];
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="scroll-mt-24 overflow-hidden rounded-lg border bg-card"
    >
      <header className="relative flex items-center overflow-hidden border-b bg-muted/40 px-4 py-3 sm:px-5">
        <div className="relative z-10 min-w-0 pr-16 sm:pr-24">
          <span
            className={cn(
              "inline-flex rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
              theme.tint,
              theme.accent
            )}
          >
            {theme.eyebrow}
          </span>
          <h2 id={`${id}-heading`} className="mt-1 text-base font-semibold tracking-tight sm:text-lg">
            {title}
          </h2>
          <p className="text-[12px] text-muted-foreground">{theme.description}</p>
        </div>
        <div
          className="pointer-events-none absolute bottom-1 right-2 h-12 w-12 opacity-90 sm:right-4 sm:h-16 sm:w-16"
          aria-hidden
        >
          <Image
            src={theme.art}
            alt=""
            width={140}
            height={140}
            sizes="(max-width: 640px) 48px, 64px"
            className="h-full w-full object-contain"
          />
        </div>
      </header>
      <div className="p-3 sm:p-4">{children}</div>
    </section>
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
  ghost = false,
}: {
  portalId: string;
  slug: string;
  isAdmin?: boolean;
  ghost?: boolean;
}) {
  const [announcements, assignments, resources, media, allTime, weekly, user] =
    await Promise.all([
      listAnnouncements(portalId, ghost),
      listAssignments(portalId, ghost),
      listResources(portalId, ghost),
      listMedia(portalId, ghost),
      getLeaderboard(portalId, "all_time", ghost),
      getLeaderboard(portalId, "weekly", ghost),
      getUser(),
    ]);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Announcements */}
      <SectionFrame id="announcements" title="Announcements">
        {announcements.length === 0 ? (
          <EmptyState>No announcements yet.</EmptyState>
        ) : (
          <CollapsibleList className="space-y-3" initial={4} step={5}>
            {announcements.map((a) => {
              const imp = IMPORTANCE[a.importance] ?? IMPORTANCE.normal!;
              return (
                <li
                  key={a.id}
                  className="relative overflow-hidden rounded-2xl border bg-card p-4 pl-5"
                >
                  <span className="absolute inset-y-0 left-0 w-0.5 bg-g-red" aria-hidden />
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
                    <SafeExternalLink
                      href={a.related_link}
                      className="mt-3 rounded-full border border-input bg-card px-3 py-1.5 text-sm font-medium text-primary no-underline hover:no-underline hover:bg-muted"
                    >
                      Related link
                    </SafeExternalLink>
                  ) : null}
                </li>
              );
            })}
          </CollapsibleList>
        )}
      </SectionFrame>

      {/* Assignments */}
      <SectionFrame id="assignments" title="Assignments">
        {assignments.length === 0 ? (
          <EmptyState>No assignments yet.</EmptyState>
        ) : (
          <CollapsibleList className="space-y-3" initial={5} step={5}>
            {assignments.map(({ assignment: a, mySubmissionStatus }) => {
              const submitted = !!mySubmissionStatus && mySubmissionStatus !== "draft";
              const cta = isAdmin
                ? { label: "View & review", Icon: ClipboardList }
                : submitted
                  ? { label: "View submission", Icon: Eye }
                  : { label: "Open & submit", Icon: PenLine };
              return (
                <li key={a.id}>
                  <Link
                    href={`/p/${slug}/a/${a.id}`}
                    aria-label={`${cta.label} — ${a.title}`}
                    className="group flex flex-col gap-3 rounded-2xl border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-elev2 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-foreground transition-colors group-hover:text-primary">
                          {a.title}
                        </h3>
                        {a.summary ? (
                          <p className="mt-0.5 text-sm text-muted-foreground">{a.summary}</p>
                        ) : null}
                        {a.due_at ? (
                          <DueCountdown
                            dueAt={a.due_at}
                            settled={submitted}
                            className="mt-1.5"
                          />
                        ) : null}
                      </div>
                      {isAdmin ? (
                        <AssignmentStatusPill status={a.status} />
                      ) : (
                        <StatusPill status={submissionDisplayStatus(a.status, mySubmissionStatus)} />
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      {a.xp_reward > 0 ? (
                        <span className="text-xs font-semibold text-primary">+{a.xp_reward} XP</span>
                      ) : (
                        <span />
                      )}
                      {/* Visual button — the whole card is the link, so this is a
                          decorative pill that inverts to filled primary on hover. */}
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3.5 py-1.5 text-sm font-semibold text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                        <cta.Icon className="h-4 w-4" aria-hidden />
                        {cta.label}
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </CollapsibleList>
        )}
      </SectionFrame>

      {/* Resources */}
      <SectionFrame id="resources" title="Resources">
        {resources.length === 0 ? (
          <EmptyState>No resources yet.</EmptyState>
        ) : (
          <CollapsibleList
            className={resources.length > 1 ? "grid gap-3 sm:grid-cols-2" : "max-w-xl"}
            initial={6}
            step={6}
          >
            {resources.map((r) => {
              const href = r.url ?? publicAssetUrl(r.storage_path) ?? "#";
              return (
                <li key={r.id} className="rounded-2xl border bg-card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold">{r.title}</h3>
                    {r.is_featured ? (
                      <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary">
                        Featured
                      </span>
                    ) : null}
                  </div>
                  {r.description ? (
                    <p className="mt-1 text-sm text-muted-foreground">{r.description}</p>
                  ) : null}
                  <SafeExternalLink
                    href={href}
                    className="mt-3 rounded-md bg-primary-soft px-3 py-1.5 font-medium text-primary no-underline hover:no-underline hover:brightness-95"
                  >
                    Open resource
                  </SafeExternalLink>
                </li>
              );
            })}
          </CollapsibleList>
        )}
      </SectionFrame>

      {/* Media */}
      <SectionFrame id="media" title="Media">
        {media.length === 0 ? (
          <EmptyState>No media yet.</EmptyState>
        ) : (
          // A card grid reads better than full-width rows: two per row on a
          // laptop, one on a phone, each a self-contained preview + caption.
          <CollapsibleList
            className={media.length > 1 ? "grid gap-3 sm:gap-4 lg:grid-cols-2" : "max-w-2xl"}
            initial={4}
            step={4}
          >
            {media.map((m) => {
              // Uploaded files and pasted links both end up as a single URL the
              // embed renderer can inspect and present appropriately.
              const src = m.source_url ?? publicAssetUrl(m.storage_path);
              const poster = m.thumbnail_path ? publicAssetUrl(m.thumbnail_path) : null;
              return (
                <li key={m.id} className="overflow-hidden rounded-2xl border bg-card">
                  <div className="bg-muted">
                    <MediaEmbed url={src} title={m.title} poster={poster} />
                  </div>
                  <div className="min-w-0 p-3 sm:p-4">
                    <h3 className="font-semibold leading-snug">{m.title}</h3>
                    {m.caption ? (
                      <p className="mt-0.5 text-sm text-muted-foreground">{m.caption}</p>
                    ) : null}
                    {src ? <MediaSourceLink url={src} className="mt-2" /> : null}
                  </div>
                </li>
              );
            })}
          </CollapsibleList>
        )}
      </SectionFrame>

      {/* Leaderboard */}
      {allTime.visible ? (
        <SectionFrame id="leaderboard" title="Leaderboard">
          <LeaderboardSection weekly={weekly} allTime={allTime} currentUserId={user?.id} />
        </SectionFrame>
      ) : null}
    </div>
  );
}
