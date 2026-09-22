"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { CheckCircle2, XCircle, PencilLine, Pencil, Inbox, Plus, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Textarea, Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SafeExternalLink } from "@/components/ui/safe-external-link";
import { FileLink } from "@/components/ui/file-link";
import { LocalTime } from "@/components/ui/local-time";
import { EmptyState } from "@/components/shell/page-header";
import { toast } from "@/components/ui/toast";
import { reviewSubmissionAction } from "@/lib/actions/submissions";
import type { ReviewItem } from "@/lib/data/assignments";
import type { SubmissionStatus } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";
import { ToneBadge } from "@/components/ui/tone";
import { personTone } from "@/lib/ui/tones";

type Decision = "approve" | "request_changes" | "reject";
type Filter = "pending" | "reviewed" | "all";

/**
 * A submission's state as a colour on the card's edge and badge: orange waits
 * for you, green is done, amber is back with the student, red was declined.
 * Work waiting for review is the loudest, since it is what this page is for.
 */
const STATUS_META: Record<SubmissionStatus, { label: string; tone: string; solid: boolean }> = {
  draft: { label: "Draft", tone: "tone-neutral", solid: false },
  submitted: { label: "To review", tone: "tone-brand", solid: true },
  under_review: { label: "In review", tone: "tone-brand", solid: false },
  needs_changes: { label: "Changes requested", tone: "tone-warning", solid: false },
  approved: { label: "Approved", tone: "tone-success", solid: false },
  rejected: { label: "Not accepted", tone: "tone-danger", solid: false },
};

const DECIDED_META: Record<string, { label: string; Icon: typeof CheckCircle2; className: string }> = {
  approved: { label: "Approved", Icon: CheckCircle2, className: "border-success/30 bg-success/5 text-success" },
  needs_changes: { label: "Changes requested", Icon: PencilLine, className: "border-warning/30 bg-warning/5 text-warning" },
  rejected: { label: "Not accepted", Icon: XCircle, className: "border-danger/30 bg-danger/5 text-danger" },
};

const DECISION_LABEL: Record<string, string> = {
  comment: "Comment",
  approve: "Approved",
  request_changes: "Changes requested",
  reject: "Not accepted",
};

const isDecided = (s: SubmissionStatus) => s === "approved" || s === "needs_changes" || s === "rejected";

function statusFromDecision(d: Decision): SubmissionStatus {
  return d === "approve" ? "approved" : d === "request_changes" ? "needs_changes" : "rejected";
}

export function ReviewClient({ portalId, items }: { portalId: string; items: ReviewItem[] }) {
  // Drafts are a student's unsent work; they aren't the teacher's to see yet.
  const sent = useMemo(() => items.filter((i) => i.submission.status !== "draft"), [items]);
  const pendingCount = sent.filter((i) => !isDecided(i.submission.status)).length;
  const [filter, setFilter] = useState<Filter>(pendingCount > 0 ? "pending" : "all");

  if (sent.length === 0) {
    return (
      <div className="rounded-lg border bg-card">
        <EmptyState icon={<Inbox />} title="No submissions yet" description="Work will appear here as students send it in." />
      </div>
    );
  }

  const tabs: { id: Filter; label: string; count: number }[] = [
    { id: "pending", label: "To review", count: pendingCount },
    { id: "reviewed", label: "Reviewed", count: sent.length - pendingCount },
    { id: "all", label: "All", count: sent.length },
  ];
  // Filtering is by the status the page loaded with, so a card doesn't vanish
  // from "To review" the instant it is decided — the teacher sees the result.
  const shown = sent.filter((i) =>
    filter === "all" ? true : filter === "pending" ? !isDecided(i.submission.status) : isDecided(i.submission.status)
  );

  return (
    <div className="space-y-3">
      <div role="tablist" aria-label="Filter submissions" className="inline-flex rounded-md bg-muted p-0.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={filter === t.id}
            onClick={() => setFilter(t.id)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[13px] font-medium transition-colors",
              filter === t.id ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {t.label}
            <span className="tabular text-[11px] text-muted-foreground">{t.count}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="rounded-lg border bg-card">
          <EmptyState
            icon={<CheckCircle2 />}
            title={filter === "pending" ? "All caught up" : "Nothing reviewed yet"}
            description={filter === "pending" ? "Every submission has a decision." : undefined}
          />
        </div>
      ) : (
        <ul className="space-y-3">
          {shown.map((item) => (
            <li key={item.submission.id}>
              <ReviewCard portalId={portalId} item={item} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ReviewCard({ portalId, item }: { portalId: string; item: ReviewItem }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [showBonus, setShowBonus] = useState(false);
  const [localStatus, setLocalStatus] = useState<SubmissionStatus>(item.submission.status);
  const [editing, setEditing] = useState(false);
  // Controlled, so a refused decision rolls back without losing the note.
  const [message, setMessage] = useState("");
  const busy = useRef(false);
  const { submission, studentName, latestVersion, files, feedback } = item;

  const decided = isDecided(localStatus);
  const latestFeedback = feedback[0] ?? null;
  const meta = STATUS_META[localStatus];

  function review(decision: Decision, fd: FormData) {
    if (busy.current || pending) return; // guard against double responses
    busy.current = true;
    setError(null);
    const bonusRaw = String(fd.get("bonus_xp") ?? "");
    const previous = localStatus;
    // Take the note now, not when the server answers: clearing it on success
    // would wipe anything typed while this decision was still saving.
    const note = message;
    setMessage("");
    // Show the decision immediately; roll back if the server refuses it.
    setLocalStatus(statusFromDecision(decision));
    setEditing(false);
    start(async () => {
      const res = await reviewSubmissionAction(portalId, {
        submission_id: submission.id,
        decision,
        message: note.trim() || "(no note)",
        bonus_xp: bonusRaw ? Number(bonusRaw) : undefined,
        bonus_reason: String(fd.get("bonus_reason") ?? "") || undefined,
      });
      busy.current = false;
      if (res.ok) {
        setShowBonus(false);
      } else {
        setLocalStatus(previous);
        setEditing(isDecided(previous));
        setMessage((current) => current || note);
        setError(res.message);
        toast(res.message, "error");
      }
    });
  }

  return (
    <article className={cn(meta.tone, "overflow-hidden rounded-lg border border-l-4 border-l-tone-fill bg-card")} aria-busy={pending}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b bg-tone-soft/40 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden
            className={cn(
              personTone(studentName),
              "flex size-8 shrink-0 items-center justify-center rounded-full bg-tone-soft text-[12px] font-bold text-tone ring-1 ring-tone-line"
            )}
          >
            {studentName.trim().charAt(0).toUpperCase() || "?"}
          </span>
          <div className="min-w-0">
          <p className="truncate font-semibold">{studentName}</p>
          {latestVersion ? (
            <p className="text-[12px] text-muted-foreground">
              Version {latestVersion.version_number} · <LocalTime iso={latestVersion.submitted_at} />
            </p>
          ) : null}
          </div>
        </div>
        <ToneBadge tone={meta.tone} solid={meta.solid}>
          {meta.label}
        </ToneBadge>
      </header>

      <div className="space-y-3 p-4">
        {latestVersion ? (
          <div className="space-y-2 text-[14px]">
            {latestVersion.text_response ? (
              <p className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-md bg-muted/50 p-3 scroll-slim">
                {latestVersion.text_response}
              </p>
            ) : null}
            {latestVersion.url_response ? (
              <SafeExternalLink href={latestVersion.url_response} className="inline-flex break-all text-[13px]">
                {latestVersion.url_response}
              </SafeExternalLink>
            ) : null}
            {files.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {files.map((f) => (
                  <FileLink key={f.id} fileId={f.id} name={f.original_name} sizeBytes={f.size_bytes} />
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {decided && !editing ? (
          <ReviewedBanner status={localStatus} message={latestFeedback?.message ?? null} onEdit={() => setEditing(true)} />
        ) : (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              const decision = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("data-decision") as Decision | null;
              if (decision) review(decision, fd);
            }}
          >
            {error ? (
              <p className="text-[13px] text-danger" role="alert">
                {error}
              </p>
            ) : null}

            {feedback.length > 0 ? (
              <ul className="space-y-1 text-[12px] text-muted-foreground">
                {feedback.slice(0, 3).map((f) => (
                  <li key={f.id}>
                    <span className="font-medium">{DECISION_LABEL[f.decision] ?? "Comment"}</span>
                    {f.message && f.message !== "(no note)" ? `: ${f.message}` : null}
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor={`msg-${submission.id}`}>Feedback</Label>
              <Textarea id={`msg-${submission.id}`} name="message" rows={2} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="What worked, and what to improve" />
            </div>

            {showBonus ? (
              <div className="grid grid-cols-[5.5rem_1fr_auto] items-end gap-2">
                <div className="space-y-1.5">
                  <Label htmlFor={`bx-${submission.id}`}>Bonus XP</Label>
                  <Input id={`bx-${submission.id}`} name="bonus_xp" type="number" min={1} max={25} required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`br-${submission.id}`}>Reason</Label>
                  <Input id={`br-${submission.id}`} name="bonus_reason" required />
                </div>
                <Button type="button" size="icon-sm" variant="ghost" aria-label="Remove bonus XP" onClick={() => setShowBonus(false)}>
                  <X aria-hidden />
                </Button>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" data-decision="approve" size="sm" disabled={pending}>
                <CheckCircle2 aria-hidden /> Approve
              </Button>
              <Button type="submit" data-decision="request_changes" size="sm" variant="outline" disabled={pending}>
                Request changes
              </Button>
              <Button type="submit" data-decision="reject" size="sm" variant="ghost" className="text-danger hover:bg-danger/10" disabled={pending}>
                Reject
              </Button>
              {!showBonus ? (
                <Button type="button" size="sm" variant="ghost" className="ml-auto text-muted-foreground" onClick={() => setShowBonus(true)}>
                  <Plus aria-hidden /> Bonus XP
                </Button>
              ) : null}
              {editing ? (
                <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => setEditing(false)}>
                  Cancel
                </Button>
              ) : null}
            </div>
          </form>
        )}
      </div>
    </article>
  );
}

function ReviewedBanner({
  status,
  message,
  onEdit,
}: {
  status: SubmissionStatus;
  message: string | null;
  onEdit: () => void;
}) {
  const meta = DECIDED_META[status] ?? DECIDED_META.approved!;
  return (
    <div className={cn("flex items-start gap-3 rounded-md border p-3", meta.className)}>
      <meta.Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-medium">{meta.label}</p>
        {message && message !== "(no note)" ? (
          <p className="mt-0.5 whitespace-pre-wrap text-[13px] text-foreground/80">{message}</p>
        ) : null}
      </div>
      <Button type="button" size="xs" variant="ghost" className="text-foreground" onClick={onEdit}>
        <Pencil aria-hidden /> Change
      </Button>
    </div>
  );
}
