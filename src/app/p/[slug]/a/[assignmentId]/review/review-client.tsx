"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle, PencilLine, Pencil } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Textarea, Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Chip } from "@/components/ui/chip";
import { Card, CardContent } from "@/components/ui/card";
import { SafeExternalLink } from "@/components/ui/safe-external-link";
import { FileLink } from "@/components/ui/file-link";
import { reviewSubmissionAction } from "@/lib/actions/submissions";
import type { ReviewItem } from "@/lib/data/assignments";
import type { SubmissionStatus } from "@/lib/supabase/database.types";

type Decision = "approve" | "request_changes" | "reject";

const DECIDED_META: Record<string, { label: string; Icon: typeof CheckCircle2; className: string }> = {
  approved: { label: "Approved", Icon: CheckCircle2, className: "border-success/30 bg-success/5 text-success" },
  needs_changes: { label: "Changes requested", Icon: PencilLine, className: "border-warning/30 bg-warning/5 text-warning" },
  rejected: { label: "Not accepted", Icon: XCircle, className: "border-danger/30 bg-danger/5 text-danger" },
};

function statusFromDecision(d: Decision): SubmissionStatus {
  return d === "approve" ? "approved" : d === "request_changes" ? "needs_changes" : "rejected";
}

export function ReviewClient({ portalId, items }: { portalId: string; items: ReviewItem[] }) {
  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
        No submissions yet.
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {items.map((item) => (
        <ReviewCard key={item.submission.id} portalId={portalId} item={item} />
      ))}
    </div>
  );
}

function ReviewCard({ portalId, item }: { portalId: string; item: ReviewItem }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [showBonus, setShowBonus] = useState(false);
  const [localStatus, setLocalStatus] = useState<SubmissionStatus>(item.submission.status);
  const [editing, setEditing] = useState(false);
  const busy = useRef(false);
  const { submission, studentName, latestVersion, files, feedback } = item;

  const decided = localStatus === "approved" || localStatus === "needs_changes" || localStatus === "rejected";
  const latestFeedback = feedback[0] ?? null;

  function review(decision: Decision, fd: FormData) {
    if (busy.current || pending) return; // guard against double responses
    busy.current = true;
    setError(null);
    const bonusRaw = String(fd.get("bonus_xp") ?? "");
    start(async () => {
      const res = await reviewSubmissionAction(portalId, {
        submission_id: submission.id,
        decision,
        message: String(fd.get("message") ?? "").trim() || "(no note)",
        bonus_xp: bonusRaw ? Number(bonusRaw) : undefined,
        bonus_reason: String(fd.get("bonus_reason") ?? "") || undefined,
      });
      busy.current = false;
      if (res.ok) {
        setLocalStatus(statusFromDecision(decision));
        setEditing(false);
        setShowBonus(false);
        router.refresh();
      } else {
        setError(res.message);
      }
    });
  }

  const chipTone =
    localStatus === "approved" ? "success"
    : localStatus === "rejected" ? "danger"
    : localStatus === "needs_changes" ? "warning" : "info";

  return (
    <Card>
      <CardContent className="p-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="font-semibold">{studentName}</p>
          <Chip tone={chipTone as "success" | "danger" | "warning" | "info"} className="capitalize">
            {localStatus.replace("_", " ")}
          </Chip>
        </div>

        {latestVersion ? (
          <div className="mb-3 rounded-lg bg-muted/60 p-3 text-sm">
            <p className="text-xs text-muted-foreground">Version {latestVersion.version_number}</p>
            {latestVersion.text_response ? <p className="mt-1 whitespace-pre-wrap">{latestVersion.text_response}</p> : null}
            {latestVersion.url_response ? (
              <p className="mt-1"><SafeExternalLink href={latestVersion.url_response}>{latestVersion.url_response}</SafeExternalLink></p>
            ) : null}
            {files.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {files.map((f) => <FileLink key={f.id} fileId={f.id} name={f.original_name} />)}
              </div>
            ) : null}
          </div>
        ) : null}

        {decided && !editing ? (
          // ---- Completion state ----
          <ReviewedBanner status={localStatus} message={latestFeedback?.message ?? null} onEdit={() => setEditing(true)} />
        ) : (
          // ---- Review form (pending, or deliberately editing) ----
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              const decision = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("data-decision") as Decision | null;
              if (decision) review(decision, fd);
            }}
          >
            {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}

            {feedback.length > 0 ? (
              <ul className="space-y-1 text-xs text-muted-foreground">
                {feedback.slice(0, 3).map((f) => (
                  <li key={f.id}><span className="font-medium capitalize">{f.decision.replace("_", " ")}:</span> {f.message}</li>
                ))}
              </ul>
            ) : null}

            <div>
              <Label htmlFor={`msg-${submission.id}`}>Feedback</Label>
              <Textarea id={`msg-${submission.id}`} name="message" rows={2} placeholder="Nice work! / Please add…" />
            </div>

            <button type="button" onClick={() => setShowBonus((v) => !v)} className="text-xs text-primary hover:underline">
              {showBonus ? "Remove bonus XP" : "+ Add bonus XP"}
            </button>
            {showBonus ? (
              <div className="grid grid-cols-[6rem_1fr] gap-2">
                <div><Label htmlFor={`bx-${submission.id}`}>XP</Label><Input id={`bx-${submission.id}`} name="bonus_xp" type="number" min={1} max={25} /></div>
                <div><Label htmlFor={`br-${submission.id}`}>Reason (required)</Label><Input id={`br-${submission.id}`} name="bonus_reason" /></div>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <Button type="submit" data-decision="approve" size="sm" disabled={pending}>
                {pending ? "Saving…" : "Approve"}
              </Button>
              <Button type="submit" data-decision="request_changes" size="sm" variant="outline" disabled={pending}>Request changes</Button>
              <Button type="submit" data-decision="reject" size="sm" variant="ghost" className="text-danger hover:bg-danger/10" disabled={pending}>Reject</Button>
              {editing ? (
                <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => setEditing(false)}>Cancel</Button>
              ) : null}
            </div>
          </form>
        )}
      </CardContent>
    </Card>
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
    <div className="space-y-3">
      <div className={`flex items-start gap-3 rounded-lg border p-3 ${meta.className}`}>
        <meta.Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{meta.label}</p>
          {message && message !== "(no note)" ? (
            <p className="mt-0.5 whitespace-pre-wrap text-sm text-foreground/80">{message}</p>
          ) : null}
        </div>
      </div>
      <Button type="button" size="sm" variant="outline" onClick={onEdit}>
        <Pencil className="h-4 w-4" /> Change decision
      </Button>
    </div>
  );
}
