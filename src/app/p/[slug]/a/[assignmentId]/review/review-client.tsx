"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea, Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Chip } from "@/components/ui/chip";
import { Card, CardContent } from "@/components/ui/card";
import { SafeExternalLink } from "@/components/ui/safe-external-link";
import { FileLink } from "@/components/ui/file-link";
import { reviewSubmissionAction } from "@/lib/actions/submissions";
import type { ReviewItem } from "@/lib/data/assignments";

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
  const { submission, studentName, latestVersion, files, feedback } = item;

  function review(decision: "approve" | "request_changes" | "reject", fd: FormData) {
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
      if (res.ok) router.refresh();
      else setError(res.message);
    });
  }

  const tone =
    submission.status === "approved" ? "success"
    : submission.status === "rejected" ? "danger"
    : submission.status === "needs_changes" ? "warning" : "info";

  return (
    <Card>
      <CardContent className="p-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="font-semibold">{studentName}</p>
          <Chip tone={tone as "success" | "danger" | "warning" | "info"} className="capitalize">
            {submission.status.replace("_", " ")}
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

        {feedback.length > 0 ? (
          <ul className="mb-3 space-y-1 text-xs text-muted-foreground">
            {feedback.slice(0, 3).map((f) => (
              <li key={f.id}><span className="font-medium capitalize">{f.decision.replace("_", " ")}:</span> {f.message}</li>
            ))}
          </ul>
        ) : null}

        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const decision = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("data-decision") as
              | "approve" | "request_changes" | "reject" | null;
            if (decision) review(decision, fd);
          }}
        >
          {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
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
            <Button type="submit" data-decision="approve" size="sm" disabled={pending}>Approve</Button>
            <Button type="submit" data-decision="request_changes" size="sm" variant="outline" disabled={pending}>Request changes</Button>
            <Button type="submit" data-decision="reject" size="sm" variant="ghost" className="text-danger hover:bg-danger/10" disabled={pending}>Reject</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
