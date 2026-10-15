"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Clock, User, UserMinus, XCircle } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ToneBadge, ToneIcon } from "@/components/ui/tone";
import { FormError } from "@/components/auth/auth-shell";
import { LocalTime } from "@/components/ui/local-time";
import { TONE } from "@/lib/ui/tones";
import { cn } from "@/lib/utils";
import { checkInAction, markAttendanceAction } from "@/lib/actions/attendance";
import type { ClassRegister } from "@/lib/data/attendance";
import type { AttendanceStatus } from "@/lib/supabase/database.types";
import type { CheckInWindow } from "@/lib/attendance-window";

const STATUS: Record<AttendanceStatus, { label: string; short: string; tone: string }> = {
  present: { label: "Here", short: "P", tone: TONE.success },
  late: { label: "Late", short: "L", tone: TONE.warning },
  absent: { label: "Away", short: "A", tone: TONE.danger },
  excused: { label: "Excused", short: "E", tone: TONE.neutral },
};
const ORDER: AttendanceStatus[] = ["present", "late", "absent", "excused"];

/**
 * The student's half: one button while the class is on.
 *
 * Tapping in is the student's own claim, and the teacher can overrule it. The
 * card says which it is, because "the teacher marked you absent" and "you never
 * tapped in" are different things to a student.
 */
export function CheckInCard({
  portalId,
  classId,
  window: win,
  mark,
}: {
  portalId: string;
  classId: string;
  window: CheckInWindow;
  mark: { status: AttendanceStatus; source: "self" | "teacher"; markedAt: string } | null;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<AttendanceStatus | null>(null);

  const status = done ?? mark?.status ?? null;

  if (status) {
    const s = STATUS[status];
    const byTeacher = !done && mark?.source === "teacher";
    return (
      <div className={cn(s.tone, "flex items-start gap-3 rounded-md border border-tone-line bg-tone-soft/50 p-3 text-[14px]")}>
        <ToneIcon icon={status === "absent" ? UserMinus : User} tone={s.tone} size="md" solid />
        <div className="min-w-0">
          <p className="font-medium text-tone">
            {status === "present"
              ? "You're marked here"
              : status === "late"
                ? "You're marked late"
                : status === "excused"
                  ? "You're excused for this class"
                  : "You're marked away"}
          </p>
          <p className="text-[13px] text-muted-foreground">
            {byTeacher ? "Your teacher took the register." : "You tapped in"}
            {!byTeacher && mark ? (
              <>
                {" at "}
                <LocalTime iso={mark.markedAt} style="time" />
              </>
            ) : null}
            {status === "late" && !byTeacher ? " · more than 10 minutes in, so it counts as late" : ""}
          </p>
        </div>
      </div>
    );
  }

  if (win.state === "cancelled") return null;

  if (win.state === "early") {
    return (
      <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
        <Clock className="size-4 shrink-0" aria-hidden />
        Check in from <LocalTime iso={new Date(win.opensAt).toISOString()} style="time" />, 15 minutes before the class.
      </p>
    );
  }

  if (win.state === "closed") {
    return (
      <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
        <Clock className="size-4 shrink-0" aria-hidden />
        Check-in has closed. Your teacher can still mark you.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <FormError message={error} />
      <Button
        className="min-h-11 w-full sm:w-auto"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const res = await checkInAction(portalId, classId);
            if (res.ok) setDone(res.data.status);
            else setError(res.message);
          })
        }
      >
        <CheckCircle2 aria-hidden /> {pending ? "Checking you in…" : "I'm here"}
      </Button>
      <p className="text-[12px] text-muted-foreground">
        {win.late ? "The class has started, so this counts as late." : "Tap this when you join the class."}
      </p>
    </div>
  );
}

/**
 * The teacher's half: the whole register on one screen.
 *
 * Who tapped in is already filled in, so the usual job is marking the few who
 * didn't. Nothing is written until Save, and one save covers the class.
 */
export function RegisterPanel({
  portalId,
  classId,
  register,
  startsAt,
}: {
  portalId: string;
  classId: string;
  register: ClassRegister;
  startsAt: string;
}) {
  const [draft, setDraft] = useState<Record<string, AttendanceStatus>>({});
  const [saved, setSaved] = useState<Record<string, AttendanceStatus>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const statusOf = (userId: string): AttendanceStatus | null =>
    draft[userId] ?? saved[userId] ?? register.rows.find((r) => r.userId === userId)?.mark?.status ?? null;

  const unsaved = Object.keys(draft).length;
  const counts = { present: 0, late: 0, absent: 0, excused: 0, unmarked: 0 };
  for (const row of register.rows) counts[statusOf(row.userId) ?? "unmarked"] += 1;

  const setAll = (status: AttendanceStatus) => {
    const next: Record<string, AttendanceStatus> = { ...draft };
    for (const row of register.rows) if (!statusOf(row.userId)) next[row.userId] = status;
    setDraft(next);
  };

  const save = () =>
    startTransition(async () => {
      setError(null);
      const marks = Object.entries(draft).map(([user_id, status]) => ({ user_id, status }));
      if (marks.length === 0) return;
      const res = await markAttendanceAction(portalId, classId, marks);
      if (res.ok) {
        setSaved((prev) => ({ ...prev, ...draft }));
        setDraft({});
      } else {
        setError(res.message);
      }
    });

  if (register.rows.length === 0) {
    return <p className="text-[14px] text-muted-foreground">No students in this classroom yet.</p>;
  }

  return (
    <div className="space-y-3">
      <FormError message={error} />

      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <ToneBadge tone={TONE.success} icon={CheckCircle2}>
          {counts.present + counts.late} here
        </ToneBadge>
        {counts.late > 0 ? <ToneBadge tone={TONE.warning}>{counts.late} late</ToneBadge> : null}
        {counts.absent > 0 ? <ToneBadge tone={TONE.danger}>{counts.absent} away</ToneBadge> : null}
        {counts.unmarked > 0 ? <ToneBadge tone={TONE.neutral}>{counts.unmarked} not marked</ToneBadge> : null}
        <span className="ml-auto flex items-center gap-2">
          {counts.unmarked > 0 ? (
            <Button type="button" variant="outline" size="sm" onClick={() => setAll("present")} disabled={pending}>
              Mark the rest here
            </Button>
          ) : null}
          <Button type="button" size="sm" onClick={save} disabled={pending || unsaved === 0}>
            {pending ? "Saving…" : unsaved > 0 ? `Save ${unsaved}` : "Saved"}
          </Button>
        </span>
      </div>

      <ul className="divide-y rounded-md border">
        {register.rows.map((row) => {
          const status = statusOf(row.userId);
          const tappedIn = row.mark?.source === "self";
          return (
            <li key={row.userId} className="flex flex-wrap items-center gap-2 px-3 py-2">
              <span className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-[11px] font-semibold">
                {row.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={row.avatarUrl} alt="" className="size-full object-cover" />
                ) : (
                  row.name.slice(0, 1).toUpperCase()
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium">{row.name}</span>
                {tappedIn && row.mark ? (
                  <span className="text-[12px] text-muted-foreground">
                    Tapped in at <LocalTime iso={row.mark.markedAt} style="time" />
                  </span>
                ) : null}
              </span>
              <span className="inline-flex rounded-md bg-muted p-0.5" role="group" aria-label={`Attendance for ${row.name}`}>
                {ORDER.map((option) => {
                  const active = status === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={active}
                      disabled={pending}
                      onClick={() => setDraft((d) => ({ ...d, [row.userId]: option }))}
                      className={cn(
                        STATUS[option].tone,
                        "min-h-9 rounded px-2.5 text-[12px] font-semibold transition-colors sm:min-h-8",
                        active ? "bg-tone-fill text-tone-on-fill" : "text-muted-foreground hover:text-tone"
                      )}
                    >
                      <span className="sm:hidden">{STATUS[option].short}</span>
                      <span className="hidden sm:inline">{STATUS[option].label}</span>
                    </button>
                  );
                })}
              </span>
            </li>
          );
        })}
      </ul>

      <p className="text-[12px] text-muted-foreground">
        Students can tap in themselves from 15 minutes before the class (
        <LocalTime iso={startsAt} style="time" />
        ). Anything you set here wins.
      </p>
    </div>
  );
}

export function AttendanceEmpty() {
  return (
    <p className="flex items-start gap-2 text-[13px] text-muted-foreground">
      <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      Attendance needs database migration 0029.
    </p>
  );
}
