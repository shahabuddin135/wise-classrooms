import {
  Circle,
  Send,
  Clock,
  PencilLine,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Lock,
  type AppIcon,
} from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * Submission/assignment status shown with icon + text + color together — never
 * color alone (accessibility requirement §12, §6.4).
 */
export type SubmissionDisplayStatus =
  | "not_started"
  | "submitted"
  | "under_review"
  | "needs_changes"
  | "approved"
  | "rejected"
  | "late"
  | "closed";

const MAP: Record<SubmissionDisplayStatus, { label: string; Icon: AppIcon; className: string }> = {
  not_started: { label: "To do", Icon: Circle, className: "bg-primary-soft text-primary" },
  submitted: { label: "Submitted", Icon: Send, className: "bg-info/10 text-info" },
  under_review: { label: "Under review", Icon: Clock, className: "bg-warning/10 text-warning" },
  needs_changes: { label: "Needs changes", Icon: PencilLine, className: "bg-warning/10 text-warning" },
  approved: { label: "Approved", Icon: CheckCircle2, className: "bg-success/10 text-success" },
  rejected: { label: "Rejected", Icon: XCircle, className: "bg-danger/10 text-danger" },
  late: { label: "Late", Icon: AlertTriangle, className: "bg-danger/10 text-danger" },
  closed: { label: "Closed", Icon: Lock, className: "bg-muted text-muted-foreground" },
};

const pillClass = (extra: string) =>
  cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", extra);

export function StatusPill({ status }: { status: SubmissionDisplayStatus }) {
  const s = MAP[status];
  return (
    <span className={pillClass(s.className)}>
      <s.Icon className="h-3.5 w-3.5" aria-hidden />
      {s.label}
    </span>
  );
}

/**
 * Assignment lifecycle status (what the teacher set), not a student's progress.
 * Shown to admins so a published assignment reads "Published" — never "To do".
 */
const LIFECYCLE: Record<string, { label: string; Icon: AppIcon; className: string }> = {
  draft: { label: "Draft", Icon: PencilLine, className: "bg-warning/10 text-warning" },
  published: { label: "Published", Icon: CheckCircle2, className: "bg-success/10 text-success" },
  closed: { label: "Closed", Icon: Lock, className: "bg-muted text-muted-foreground" },
  archived: { label: "Archived", Icon: Circle, className: "bg-muted text-muted-foreground" },
};

export function AssignmentStatusPill({ status }: { status: string }) {
  const s = LIFECYCLE[status] ?? LIFECYCLE.draft!;
  return (
    <span className={pillClass(s.className)}>
      <s.Icon className="h-3.5 w-3.5" aria-hidden />
      {s.label}
    </span>
  );
}
