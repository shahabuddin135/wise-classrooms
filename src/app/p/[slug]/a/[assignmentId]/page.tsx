import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAssignmentDetail } from "@/lib/data/assignments";
import { getClassWithContent } from "@/lib/data/schedule";
import { CalendarClock, CheckCircle2, ClipboardList, Clock, FileText, MessageSquare, Paperclip, PencilLine, Send, Sparkles, XCircle } from "@/components/icons";
import { ToneBadge } from "@/components/ui/tone";
import { KIND_TONE } from "@/lib/ui/tones";
import { cn } from "@/lib/utils";
import { publicAssetUrl } from "@/lib/storage-url";
import { portalHref } from "@/lib/portal-nav";
import { Button } from "@/components/ui/button";
import { SafeExternalLink } from "@/components/ui/safe-external-link";
import { StatusPill, AssignmentStatusPill, type SubmissionDisplayStatus } from "@/components/ui/status-pill";
import { DueCountdown } from "@/components/ui/due-countdown";
import { LocalTime } from "@/components/ui/local-time";
import { RecordVisit } from "@/components/portal/recent-visits";
import { PageHeader, Panel } from "@/components/shell/page-header";
import { SubmitForm } from "./submit-form";
import { portalContext } from "../../portal-context";
import { submitGate } from "@/lib/submission-rules";
import { effectiveExts } from "@/lib/files/kinds";
import { FileLink } from "@/components/ui/file-link";
import { SafeMarkdown } from "@/components/ui/safe-markdown";

type Props = { params: Promise<{ slug: string; assignmentId: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const DECISION_LABEL: Record<string, string> = {
  comment: "Comment",
  approve: "Approved",
  request_changes: "Changes requested",
  reject: "Not accepted",
};

/** Feedback wears the colour of the decision it carries. */
const DECISION_TONE: Record<string, { tone: string; Icon: typeof CheckCircle2 }> = {
  comment: { tone: "tone-brand", Icon: MessageSquare },
  approve: { tone: "tone-success", Icon: CheckCircle2 },
  request_changes: { tone: "tone-warning", Icon: PencilLine },
  reject: { tone: "tone-danger", Icon: XCircle },
};

/** Where the student is with this work, as the colour of the submit block. */
const STAGE_TONE: Record<SubmissionDisplayStatus, string> = {
  not_started: KIND_TONE.assignment,
  submitted: "tone-brand",
  under_review: "tone-brand",
  needs_changes: "tone-warning",
  approved: "tone-success",
  rejected: "tone-danger",
  late: "tone-danger",
  closed: "tone-neutral",
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, assignmentId } = await params;
  if (!UUID.test(assignmentId)) return { title: "Assignment" };
  const ctx = await portalContext(slug);
  const detail = await getAssignmentDetail(ctx.portal.id, assignmentId);
  return { title: detail?.assignment.title ?? "Assignment" };
}

export default async function AssignmentPage({ params }: Props) {
  const { slug, assignmentId } = await params;
  if (!UUID.test(assignmentId)) notFound();
  const ctx = await portalContext(slug);
  const detail = await getAssignmentDetail(ctx.portal.id, assignmentId);
  if (!detail) notFound();

  const { assignment, attachments, mySubmission } = detail;
  const { isAdmin, activeMember } = ctx;
  const serverNow = Date.now();
  const gate = submitGate(assignment, mySubmission?.submission ?? null, serverNow);
  const canSubmit = activeMember && gate.open;
  // Versions come newest first; a new version starts from this one.
  const latestVersion = mySubmission?.versions[0] ?? null;

  const cls = assignment.class_session_id
    ? await getClassWithContent(ctx.portal.id, assignment.class_session_id, ctx.isGhost)
    : null;

  const displayStatus: SubmissionDisplayStatus =
    assignment.status === "closed"
      ? "closed"
      : !mySubmission || mySubmission.submission.status === "draft"
        ? "not_started"
        : (mySubmission.submission.status as SubmissionDisplayStatus);

  return (
    <>
      <RecordVisit portalId={ctx.portal.id} href={`/p/${slug}/a/${assignment.id}`} title={assignment.title} subtitle="Assignment" />
      <PageHeader
        crumbs={ctx.crumbs([{ label: "Assignments", href: portalHref(slug, "assignments") }, { label: assignment.title }])}
        title={assignment.title}
        description={assignment.summary}
        icon={ClipboardList}
        tone={KIND_TONE.assignment}
        eyebrow={assignment.xp_reward > 0 ? `Assignment · ${assignment.xp_reward} XP` : "Assignment"}
        actions={
          isAdmin ? (
            <Button asChild size="sm">
              <Link href={`/p/${slug}/a/${assignmentId}/review`}>
                <ClipboardList aria-hidden /> Review submissions
              </Link>
            </Button>
          ) : null
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          {assignment.instructions ? (
            <Panel title="Instructions" tone={KIND_TONE.assignment} icon={FileText}>
              <SafeMarkdown source={assignment.instructions} breaks className="text-foreground/90" />
            </Panel>
          ) : null}

          {attachments.length > 0 ? (
            <Panel title="Attachments" tone={KIND_TONE.resource} icon={Paperclip}>
              <ul className="flex flex-wrap gap-2">
                {attachments.map((att) => {
                  const href = att.type === "link" ? att.url_or_storage_path : publicAssetUrl(att.url_or_storage_path);
                  const label = att.title ?? (att.type === "link" ? "Open link" : "Download file");
                  return (
                    <li key={att.id}>
                      {href ? (
                        <SafeExternalLink
                          href={href}
                          className="inline-flex items-center gap-1.5 rounded-md border border-tone-line bg-tone-soft px-3 py-1.5 text-[13px] font-medium text-tone no-underline hover:underline"
                        >
                          <Paperclip className="size-4" aria-hidden />
                          {label}
                        </SafeExternalLink>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-md border bg-card px-3 py-1.5 text-[13px] text-muted-foreground">
                          <Paperclip className="size-4" aria-hidden />
                          {label}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Panel>
          ) : null}

          {/* Teachers review instead of submitting. */}
          {!isAdmin ? (
            <Panel title={mySubmission ? "Your submission" : "Submit your work"} tone={STAGE_TONE[displayStatus]} icon={Send}>
              <div data-tour="submit">
                {canSubmit ? (
                  <SubmitForm
                    assignmentId={assignment.id}
                    types={assignment.submission_config.types}
                    hasSubmission={!!mySubmission}
                    allowedExts={effectiveExts(assignment.submission_config.allowed_ext)}
                    maxFiles={assignment.submission_config.max_files}
                    maxBytes={assignment.submission_config.max_bytes}
                    previousFiles={latestVersion ? (mySubmission?.filesByVersion[latestVersion.id] ?? []) : []}
                    previousText={latestVersion?.text_response ?? null}
                    previousUrl={latestVersion?.url_response ?? null}
                  />
                ) : !activeMember ? (
                  <div className="text-[14px]">
                    <p className="text-muted-foreground">Join this class to submit your work.</p>
                    <Button asChild size="sm" className="mt-3">
                      <Link href={portalHref(slug)}>Go to the class</Link>
                    </Button>
                  </div>
                ) : (
                  <p className="text-[14px] text-muted-foreground">{gate.open ? null : gate.reason}</p>
                )}
              </div>
            </Panel>
          ) : null}

          {mySubmission ? (
            <Panel
              title="History"
              description="Every version you've submitted, and your teacher's feedback"
              tone="tone-neutral"
              icon={Clock}
            >
              <div className="space-y-4">
                {mySubmission.feedback.length > 0 ? (
                  <ul className="space-y-2">
                    {mySubmission.feedback.map((f) => {
                      const d = DECISION_TONE[f.decision] ?? DECISION_TONE.comment!;
                      return (
                      <li
                        key={f.id}
                        className={cn(d.tone, "rounded-md border border-l-[3px] border-tone-line border-l-tone-fill bg-tone-soft/60 p-3 text-[14px]")}
                      >
                        <p className="inline-flex items-center gap-1.5 font-semibold text-tone">
                          <d.Icon className="size-4" aria-hidden />
                          {DECISION_LABEL[f.decision] ?? f.decision}
                        </p>
                        {f.message && f.message !== "(no note)" ? (
                          <p className="mt-1 whitespace-pre-wrap text-foreground/85">{f.message}</p>
                        ) : null}
                      </li>
                      );
                    })}
                  </ul>
                ) : null}
                <ol className="space-y-2">
                  {mySubmission.versions.map((v) => (
                    <li key={v.id} className="rounded-md border p-3 text-[14px]">
                      <p className="flex flex-wrap items-baseline justify-between gap-2">
                        <ToneBadge tone="tone-neutral">Version {v.version_number}</ToneBadge>
                        <LocalTime iso={v.submitted_at} className="text-xs text-muted-foreground" />
                      </p>
                      {v.text_response ? <p className="mt-1.5 whitespace-pre-wrap">{v.text_response}</p> : null}
                      {v.url_response ? (
                        <SafeExternalLink href={v.url_response} className="mt-1.5 inline-flex break-all text-[13px]">
                          {v.url_response}
                        </SafeExternalLink>
                      ) : null}
                      {mySubmission.filesByVersion[v.id]?.length ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {mySubmission.filesByVersion[v.id]!.map((f) => (
                            <FileLink key={f.id} fileId={f.id} name={f.original_name} sizeBytes={f.size_bytes} />
                          ))}
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ol>
              </div>
            </Panel>
          ) : null}
        </div>

        <aside className="min-w-0 space-y-4">
          <Panel title="Details" tone={KIND_TONE.assignment} icon={ClipboardList}>
            <dl className="space-y-3 text-[14px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Status</dt>
                <dd>{isAdmin ? <AssignmentStatusPill status={assignment.status} /> : <StatusPill status={displayStatus} />}</dd>
              </div>
              {assignment.due_at ? (
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted-foreground">Due</dt>
                  <dd className="flex flex-col items-end gap-1 text-right">
                    <LocalTime iso={assignment.due_at} showZone />
                    <DueCountdown
                      dueAt={assignment.due_at}
                      serverNow={serverNow}
                      settled={displayStatus !== "not_started" && displayStatus !== "closed"}
                    />
                  </dd>
                </div>
              ) : null}
              {assignment.xp_reward > 0 ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Reward</dt>
                  <dd>
                    <ToneBadge tone={KIND_TONE.xp} icon={Sparkles} solid>
                      +{assignment.xp_reward} XP
                    </ToneBadge>
                  </dd>
                </div>
              ) : null}
              {cls ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Class</dt>
                  <dd className="min-w-0">
                    <Link
                      href={portalHref(slug, `classes/${cls.session.id}`)}
                      className={cn(
                        KIND_TONE.class,
                        "inline-flex max-w-full items-center gap-1 rounded-full bg-tone-soft px-2 py-0.5 text-[13px] font-medium text-tone hover:underline"
                      )}
                    >
                      <CalendarClock className="size-3.5 shrink-0" aria-hidden />
                      <span className="truncate">{cls.session.title}</span>
                    </Link>
                  </dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">You can submit</dt>
                <dd className="text-right">
                  {assignment.submission_config.types
                    .map((t) => (t === "text" ? "Text" : t === "url" ? "Link" : "Files"))
                    .join(", ")}
                  {assignment.submission_config.types.includes("file") ? (
                    <span className="block text-[12px] text-muted-foreground">
                      {effectiveExts(assignment.submission_config.allowed_ext).map((e) => `.${e}`).join(" ")}
                    </span>
                  ) : null}
                </dd>
              </div>
            </dl>
          </Panel>
        </aside>
      </div>
    </>
  );
}
