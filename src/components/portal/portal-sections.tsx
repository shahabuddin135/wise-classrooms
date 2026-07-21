import Image from "next/image";
import Link from "next/link";
import { Pin, ArrowRight, PenLine, Eye, ClipboardList } from "lucide-react";
import { listAnnouncements, listResources, listMedia } from "@/lib/data/content";
import { listAssignments } from "@/lib/data/assignments";
import { getLeaderboard } from "@/lib/data/gamification";
import { getUser } from "@/lib/auth/permissions";
import { publicAssetUrl } from "@/lib/storage-url";
import { SafeExternalLink } from "@/components/ui/safe-external-link";
import { CollapsibleList } from "@/components/ui/collapsible-list";
import { StatusPill, AssignmentStatusPill, type SubmissionDisplayStatus } from "@/components/ui/status-pill";
import { LeaderboardSection } from "@/components/portal/leaderboard-section";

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

const SECTION_THEMES = {
  announcements: {
    art: SECTION_ART.announcement,
    eyebrow: "Class updates",
    description: "News, reminders, and important notices",
    bg: "#fff7f3",
    border: "#f5d5dc",
    accent: "#df5f87",
  },
  assignments: {
    art: SECTION_ART.assignment,
    eyebrow: "Your work",
    description: "Tasks, due dates, submissions, and XP",
    bg: "#f4f7ff",
    border: "#cad9ff",
    accent: "#3974e8",
  },
  resources: {
    art: SECTION_ART.resources,
    eyebrow: "Learning library",
    description: "Useful links, files, references, and tools",
    bg: "#f0fcfa",
    border: "#b9eee5",
    accent: "#1fa995",
  },
  media: {
    art: SECTION_ART.media,
    eyebrow: "Watch and explore",
    description: "Videos, images, and class highlights",
    bg: "#faf4ff",
    border: "#e4d0fb",
    accent: "#8755ce",
  },
  leaderboard: {
    art: SECTION_ART.leaderboard,
    eyebrow: "Class ranking",
    description: "See how everyone is progressing",
    bg: "#fff9e9",
    border: "#f1dc9b",
    accent: "#c99217",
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
      className="scroll-mt-28 overflow-hidden rounded-[20px] border bg-card shadow-elev1"
      style={{ borderColor: theme.border }}
    >
      <header
        className="relative flex min-h-[104px] items-center overflow-hidden px-5 py-4 sm:px-6 sm:py-5"
        style={{ backgroundColor: theme.bg }}
      >
        <div className="relative z-10 min-w-0 pr-[76px] sm:pr-28">
          <span
            className="inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em]"
            style={{ color: theme.accent, backgroundColor: `${theme.accent}22` }}
          >
            {theme.eyebrow}
          </span>
          <h2 id={`${id}-heading`} className="mt-1.5 text-xl font-bold tracking-tight sm:text-2xl">
            {title}
          </h2>
          <p className="mt-0.5 text-sm font-medium text-muted-foreground">{theme.description}</p>
        </div>
        <div className="pointer-events-none absolute bottom-2 right-3 h-16 w-16 sm:right-5 sm:h-[88px] sm:w-[88px]" aria-hidden>
          <Image
            src={theme.art}
            alt=""
            width={140}
            height={140}
            sizes="(max-width: 640px) 64px, 88px"
            className="h-full w-full object-contain"
          />
        </div>
      </header>
      <div className="p-4 sm:p-5">{children}</div>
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
                  <span className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: "#df5f87" }} aria-hidden />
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
                    className="group flex flex-col gap-3 rounded-2xl border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-elev2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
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
                    <div className="flex items-center justify-between gap-3">
                      {a.xp_reward > 0 ? (
                        <span className="text-xs font-semibold text-accent">+{a.xp_reward} XP</span>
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
                      <span className="rounded-full bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent">
                        Featured
                      </span>
                    ) : null}
                  </div>
                  {r.description ? (
                    <p className="mt-1 text-sm text-muted-foreground">{r.description}</p>
                  ) : null}
                  <SafeExternalLink
                    href={href}
                    className="mt-3 rounded-full bg-teal-100 px-3.5 py-1.5 text-sm font-semibold text-teal-800 no-underline hover:no-underline hover:bg-teal-200"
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
          <CollapsibleList className="space-y-3" initial={4} step={4}>
            {media.map((m) => {
              const imgHref = m.source_url ?? publicAssetUrl(m.storage_path) ?? "#";
              const isImage = m.media_type === "image" && !!(m.source_url || m.storage_path);
              return (
                <li key={m.id} className="overflow-hidden rounded-2xl border bg-card">
                  <div className="flex flex-col sm:flex-row">
                    {/* Thumbnail — full width on mobile, ~260px beside the text on desktop */}
                    <div className="bg-muted sm:w-[260px] sm:shrink-0">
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
                      ) : isImage ? (
                        <a
                          href={imgHref}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          aria-label={`View ${m.title} full size (opens in a new tab)`}
                          className="group relative block overflow-hidden"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={imgHref}
                            alt={m.caption ?? m.title}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="aspect-video w-full object-cover transition-transform group-hover:scale-[1.02]"
                          />
                        </a>
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1 p-3 sm:p-4">
                      <h3 className="font-semibold">{m.title}</h3>
                      {m.caption ? (
                        <p className="mt-0.5 text-sm text-muted-foreground">{m.caption}</p>
                      ) : null}
                      {isImage ? (
                        <SafeExternalLink href={imgHref} className="mt-2 text-sm font-semibold">
                          Open image
                        </SafeExternalLink>
                      ) : null}
                    </div>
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
