import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPortalBySlug } from "@/lib/data/portals";
import { getAssignmentDetail } from "@/lib/data/assignments";
import { Paperclip, ChevronLeft, ClipboardList } from "@/components/icons";
import { publicAssetUrl } from "@/lib/storage-url";
import { Button } from "@/components/ui/button";
import { TopBar } from "@/components/ui/top-bar";
import { SafeExternalLink } from "@/components/ui/safe-external-link";
import { StatusPill, AssignmentStatusPill, type SubmissionDisplayStatus } from "@/components/ui/status-pill";
import { DueCountdown } from "@/components/ui/due-countdown";
import { SubmitForm } from "./submit-form";

type Props = { params: Promise<{ slug: string; assignmentId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, assignmentId } = await params;
  const view = await getPortalBySlug(slug);
  if (!view) return { title: "Not found" };
  const detail = await getAssignmentDetail(view.portal.id, assignmentId);
  return { title: detail?.assignment.title ?? "Assignment" };
}

export default async function AssignmentPage({ params }: Props) {
  const { slug, assignmentId } = await params;
  const view = await getPortalBySlug(slug);
  if (!view) notFound();
  const detail = await getAssignmentDetail(view.portal.id, assignmentId);
  if (!detail) notFound();

  const { assignment, attachments, mySubmission } = detail;
  const isActiveMember =
    view.membership.kind === "member" && view.membership.status === "active";
  const canSubmit = isActiveMember && assignment.status === "published";
  const isAdmin = view.isAdmin;

  const displayStatus: SubmissionDisplayStatus =
    assignment.status === "closed"
      ? "closed"
      : !mySubmission || mySubmission.submission.status === "draft"
        ? "not_started"
        : (mySubmission.submission.status as SubmissionDisplayStatus);

  return (
    <>
    <TopBar brandHref={`/p/${slug}`} />
    <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <Link href={`/p/${slug}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline">
        <ChevronLeft className="h-4 w-4" /> {view.portal.name}
      </Link>

      <header className="mt-3">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight">{assignment.title}</h1>
          {isAdmin ? (
            <AssignmentStatusPill status={assignment.status} />
          ) : (
            <StatusPill status={displayStatus} />
          )}
        </div>
        {assignment.summary ? (
          <p className="mt-1 text-muted-foreground">{assignment.summary}</p>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          {assignment.due_at ? (
            <DueCountdown
              dueAt={assignment.due_at}
              settled={displayStatus !== "not_started" && displayStatus !== "closed"}
            />
          ) : null}
          {assignment.xp_reward > 0 ? (
            <span className="font-medium text-primary">+{assignment.xp_reward} XP</span>
          ) : null}
        </div>
      </header>

      {isAdmin ? (
        <div className="mt-4">
          <Button asChild size="sm" variant="tonal">
            <Link href={`/p/${slug}/a/${assignmentId}/review`}>
              <ClipboardList className="h-4 w-4" /> Review submissions
            </Link>
          </Button>
        </div>
      ) : null}

      {assignment.instructions ? (
        <section className="mt-6 rounded-lg border bg-card p-4">
          <h2 className="mb-2 font-semibold">Instructions</h2>
          <p className="whitespace-pre-wrap text-sm text-foreground/90">{assignment.instructions}</p>
        </section>
      ) : null}

      {attachments.length > 0 ? (
        <section className="mt-4">
          <h2 className="mb-2 text-sm font-semibold text-muted-foreground">Attachments</h2>
          <ul className="flex flex-wrap gap-2">
            {attachments.map((att) => {
              const href =
                att.type === "link" ? att.url_or_storage_path : publicAssetUrl(att.url_or_storage_path);
              const label = att.title ?? (att.type === "link" ? "Open link" : "Download file");
              return (
                <li key={att.id}>
                  {href ? (
                    <SafeExternalLink
                      href={href}
                      className="rounded-full border border-input bg-card px-3 py-1.5 text-sm font-medium text-foreground no-underline hover:no-underline hover:bg-muted"
                    >
                      <Paperclip className="h-4 w-4 text-muted-foreground" aria-hidden />
                      {label}
                    </SafeExternalLink>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-input bg-card px-3 py-1.5 text-sm text-muted-foreground">
                      <Paperclip className="h-4 w-4" aria-hidden />
                      {label}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {/* Submission area — hidden for admins, who review instead of submit. */}
      {!isAdmin ? (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-semibold">
            {mySubmission ? "Your submission" : "Submit your work"}
          </h2>
          {canSubmit ? (
            <SubmitForm
              assignmentId={assignment.id}
              types={assignment.submission_config.types}
              hasSubmission={!!mySubmission}
            />
          ) : !isActiveMember ? (
            <div className="rounded-lg border bg-card p-4 text-sm">
              <p className="text-muted-foreground">Join this class to submit your work.</p>
              <Button asChild size="sm" className="mt-3">
                <Link href={`/p/${slug}#home`}>Join this class</Link>
              </Button>
            </div>
          ) : (
            <p className="rounded-md border bg-card p-4 text-sm text-muted-foreground">
              {assignment.status === "draft"
                ? "This assignment isn't published yet."
                : "This assignment is closed for submissions."}
            </p>
          )}
        </section>
      ) : null}

      {/* History + feedback */}
      {mySubmission ? (
        <section className="mt-8 space-y-4">
          <h2 className="text-lg font-semibold">History</h2>
          {mySubmission.feedback.length > 0 ? (
            <div className="space-y-2">
              {mySubmission.feedback.map((f) => (
                <div key={f.id} className="rounded-md border bg-card p-3 text-sm">
                  <p className="font-medium capitalize">{f.decision.replace("_", " ")}</p>
                  <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{f.message}</p>
                </div>
              ))}
            </div>
          ) : null}
          <ol className="space-y-2">
            {mySubmission.versions.map((v) => (
              <li key={v.id} className="rounded-md border bg-card p-3 text-sm">
                <p className="font-medium">Version {v.version_number}</p>
                <p className="text-xs text-muted-foreground">
                  {new Date(v.submitted_at).toLocaleString()}
                </p>
                {v.text_response ? (
                  <p className="mt-1 whitespace-pre-wrap">{v.text_response}</p>
                ) : null}
                {v.url_response ? (
                  <p className="mt-1 break-all text-primary">{v.url_response}</p>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </main>
    </>
  );
}
