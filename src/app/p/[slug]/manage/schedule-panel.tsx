"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  CalendarPlus,
  Settings2,
  CircleSlash,
  CalendarClock,
  CheckCircle2,
  RotateCcw,
  Trash2,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { FieldError, FormError } from "@/components/auth/auth-shell";
import { ClassViews } from "@/components/portal/class-views";
import { formatSessionTime, type ClassSessionView } from "@/lib/class-schedule";
import {
  createClassSessionAction,
  updateClassSessionAction,
  setClassSessionStatusAction,
  deleteClassSessionAction,
  bulkCreateClassSessionsAction,
  updateClassSettingsAction,
} from "@/lib/actions/schedule";
import type { ActionResult } from "@/lib/errors";
import { cn } from "@/lib/utils";

/**
 * The teacher's control room for the class schedule.
 *
 * It reuses the very same calendar and roadmap students see (in `manageMode`),
 * so what you edit is literally what they get — no separate admin rendering that
 * can drift out of sync. Tapping a day adds a class there; tapping a class opens
 * it for editing, cancelling, or moving.
 */

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** ISO instant → the "YYYY-MM-DDTHH:mm" a datetime-local input expects, in local time. */
function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** A Date at 18:00 local → the same input format, used when adding from a day cell. */
function dateToLocalInput(date: Date, hour = 18): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(hour)}:00`;
}

function useRun() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<ActionResult<unknown>>, onOk?: () => void) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        router.refresh();
        onOk?.();
      } else {
        toast(res.message, "error");
      }
    });
  return { pending, run };
}

export function SchedulePanel({
  portalId,
  sessions,
  settings,
}: {
  portalId: string;
  sessions: ClassSessionView[];
  settings: { defaultMeetUrl: string | null; joinLeadMinutes: number; timezone: string | null };
}) {
  const [addAt, setAddAt] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const editing = useMemo(
    () => sessions.find((s) => s.id === editingId) ?? null,
    [sessions, editingId]
  );

  return (
    <div>
      {/* ---- Actions ---- */}
      <div className="mb-4 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => setAddAt(dateToLocalInput(new Date()))}>
          <Plus className="h-4 w-4" /> Add class
        </Button>
        <Button size="sm" variant="tonal" onClick={() => setBulkOpen(true)}>
          <Sparkles className="h-4 w-4" /> Add weekly classes
        </Button>
        <Button size="sm" variant="outline" onClick={() => setSettingsOpen(true)}>
          <Settings2 className="h-4 w-4" /> Class settings
        </Button>
      </div>

      {settings.defaultMeetUrl ? null : (
        <p className="mb-4 rounded-xl border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-sm font-medium text-warning">
          No meeting link set yet — students won&apos;t see a Join button. Add one in Class settings.
        </p>
      )}

      {/* ---- The same views students get ---- */}
      <ClassViews
        sessions={sessions}
        joinLeadMinutes={settings.joinLeadMinutes}
        manageMode
        onAddOnDate={(date) => setAddAt(dateToLocalInput(date))}
        onEditSession={(id) => setEditingId(id)}
      />

      {/* ---- Dialogs ---- */}
      <Dialog open={addAt !== null} onClose={() => setAddAt(null)} title="Add a class">
        {addAt !== null ? (
          <SessionForm
            portalId={portalId}
            initialStartsAt={addAt}
            defaultMeetUrl={settings.defaultMeetUrl}
            onDone={() => setAddAt(null)}
          />
        ) : null}
      </Dialog>

      <Dialog open={!!editing} onClose={() => setEditingId(null)} title="Edit class">
        {editing ? (
          <EditSession
            portalId={portalId}
            session={editing}
            defaultMeetUrl={settings.defaultMeetUrl}
            onDone={() => setEditingId(null)}
          />
        ) : null}
      </Dialog>

      <Dialog open={bulkOpen} onClose={() => setBulkOpen(false)} title="Add weekly classes">
        {bulkOpen ? (
          <BulkForm
            portalId={portalId}
            defaultMeetUrl={settings.defaultMeetUrl}
            onDone={() => setBulkOpen(false)}
          />
        ) : null}
      </Dialog>

      <Dialog open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Class settings">
        {settingsOpen ? (
          <SettingsForm portalId={portalId} settings={settings} onDone={() => setSettingsOpen(false)} />
        ) : null}
      </Dialog>
    </div>
  );
}

// ===========================================================================
// Create / edit the core fields
// ===========================================================================
function SessionForm({
  portalId,
  sessionId,
  initialStartsAt,
  initial,
  defaultMeetUrl,
  onDone,
}: {
  portalId: string;
  sessionId?: string;
  initialStartsAt?: string;
  initial?: ClassSessionView;
  defaultMeetUrl: string | null;
  onDone: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const [title, setTitle] = useState(initial?.title ?? "");
  const [topic, setTopic] = useState(initial?.topic ?? "");
  const [startsAt, setStartsAt] = useState(
    initial ? toLocalInput(initial.starts_at) : (initialStartsAt ?? "")
  );
  const [duration, setDuration] = useState(String(initial?.duration_minutes ?? 60));
  const [meetUrl, setMeetUrl] = useState(initial?.meet_url ?? "");
  const [published, setPublished] = useState(initial?.is_published ?? true);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    const payload = {
      title,
      topic: topic || undefined,
      starts_at: startsAt,
      duration_minutes: Number(duration),
      meet_url: meetUrl || undefined,
      is_published: published,
    };
    start(async () => {
      const res = sessionId
        ? await updateClassSessionAction(portalId, sessionId, payload)
        : await createClassSessionAction(portalId, payload);
      if (res.ok) {
        toast(sessionId ? "Class updated." : "Class added to the schedule.", "success");
        router.refresh();
        onDone();
      } else {
        setError(res.message);
        setFieldErrors(res.fieldErrors ?? {});
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormError message={error} />

      <div>
        <Label htmlFor="cs-title">Class name</Label>
        <Input
          id="cs-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Class 5 — Quadratic equations"
          required
          aria-invalid={!!fieldErrors.title}
          className="mt-1.5"
        />
        <FieldError id="cs-title" messages={fieldErrors.title} />
      </div>

      <div>
        <Label htmlFor="cs-topic">What&apos;s it about? (optional)</Label>
        <Textarea
          id="cs-topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="Factorising, the quadratic formula, and two practice problems."
          className="mt-1.5 min-h-[72px]"
        />
        <FieldError id="cs-topic" messages={fieldErrors.topic} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="cs-start">Starts</Label>
          <Input
            id="cs-start"
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            required
            aria-invalid={!!fieldErrors.starts_at}
            className="mt-1.5"
          />
          <p className="mt-1 text-xs text-muted-foreground">
            In your device&apos;s timezone. Everyone sees it in theirs.
          </p>
          <FieldError id="cs-start" messages={fieldErrors.starts_at} />
        </div>

        <div>
          <Label htmlFor="cs-duration">Length</Label>
          <Select
            id="cs-duration"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            className="mt-1.5"
          >
            {[30, 45, 60, 75, 90, 120, 180].map((m) => (
              <option key={m} value={m}>
                {m >= 60 ? `${m / 60} hour${m > 60 ? "s" : ""}` : `${m} minutes`}
              </option>
            ))}
          </Select>
          <FieldError id="cs-duration" messages={fieldErrors.duration_minutes} />
        </div>
      </div>

      <div>
        <Label htmlFor="cs-meet">Meeting link (optional)</Label>
        <Input
          id="cs-meet"
          type="url"
          inputMode="url"
          value={meetUrl}
          onChange={(e) => setMeetUrl(e.target.value)}
          placeholder="https://meet.google.com/abc-defg-hij"
          aria-invalid={!!fieldErrors.meet_url}
          className="mt-1.5"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          {defaultMeetUrl
            ? "Leave empty to use the class's usual link."
            : "Google Meet, Zoom, Teams — any https link."}
        </p>
        <FieldError id="cs-meet" messages={fieldErrors.meet_url} />
      </div>

      <label className="flex items-center gap-2.5 rounded-xl border p-3 text-sm">
        <input
          type="checkbox"
          checked={published}
          onChange={(e) => setPublished(e.target.checked)}
          className="h-4 w-4 rounded"
        />
        <span>
          <span className="font-medium">Visible to the class</span>
          <span className="block text-xs text-muted-foreground">
            Uncheck to keep it as a draft only you can see.
          </span>
        </span>
      </label>

      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : sessionId ? "Save changes" : "Add class"}
        </Button>
      </div>
    </form>
  );
}

// ===========================================================================
// Edit + the class tracker (held / cancelled / moved)
// ===========================================================================
function EditSession({
  portalId,
  session,
  defaultMeetUrl,
  onDone,
}: {
  portalId: string;
  session: ClassSessionView;
  defaultMeetUrl: string | null;
  onDone: () => void;
}) {
  const [mode, setMode] = useState<"edit" | "cancel" | "move">("edit");
  const { pending, run } = useRun();
  const [reason, setReason] = useState("");
  const [newStart, setNewStart] = useState(toLocalInput(session.starts_at));

  if (mode === "edit") {
    return (
      <div className="space-y-5">
        <SessionForm
          portalId={portalId}
          sessionId={session.id}
          initial={session}
          defaultMeetUrl={defaultMeetUrl}
          onDone={onDone}
        />

        <div className="border-t pt-4">
          <p className="mb-2 text-sm font-semibold">Something change?</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setMode("move")}>
              <CalendarClock className="h-4 w-4" /> Reschedule
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="text-danger"
              onClick={() => setMode("cancel")}
            >
              <CircleSlash className="h-4 w-4" /> Cancel class
            </Button>
            {session.status === "cancelled" ? (
              <Button
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() =>
                  run(
                    () => setClassSessionStatusAction(portalId, session.id, { status: "scheduled" }),
                    onDone
                  )
                }
              >
                <RotateCcw className="h-4 w-4" /> Un-cancel
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() =>
                  run(
                    () => setClassSessionStatusAction(portalId, session.id, { status: "completed" }),
                    onDone
                  )
                }
              >
                <CheckCircle2 className="h-4 w-4" /> Mark as held
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              className="text-danger"
              disabled={pending}
              onClick={() => {
                if (!confirm(`Remove "${session.title}" from the schedule?`)) return;
                run(() => deleteClassSessionAction(portalId, session.id), onDone);
              }}
            >
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const cancelling = mode === "cancel";

  return (
    <div className="space-y-4">
      <div
        className={cn(
          "rounded-xl px-3.5 py-3 text-sm",
          cancelling ? "bg-danger/10 text-danger" : "bg-info/10 text-info"
        )}
      >
        <p className="font-semibold">
          {cancelling ? "Cancel this class" : "Move this class"}
        </p>
        <p className="mt-0.5">
          {session.title} · {formatSessionTime(session.starts_at)}
        </p>
      </div>

      {!cancelling ? (
        <div>
          <Label htmlFor="cs-newstart">New date and time</Label>
          <Input
            id="cs-newstart"
            type="datetime-local"
            value={newStart}
            onChange={(e) => setNewStart(e.target.value)}
            className="mt-1.5"
            required
          />
        </div>
      ) : null}

      <div>
        <Label htmlFor="cs-reason">
          Why? <span className="text-muted-foreground">(the class will see this)</span>
        </Label>
        <Textarea
          id="cs-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={
            cancelling
              ? "Public holiday — we'll cover this topic next week."
              : "Moved so it doesn't clash with the school assembly."
          }
          className="mt-1.5 min-h-[72px]"
          required
        />
        <p className="mt-1 text-xs text-muted-foreground">
          Everyone gets a notification with this reason.
        </p>
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={() => setMode("edit")}>
          Back
        </Button>
        <Button
          type="button"
          variant={cancelling ? "danger" : "default"}
          disabled={pending || !reason.trim() || (!cancelling && !newStart)}
          onClick={() =>
            run(
              () =>
                setClassSessionStatusAction(portalId, session.id, {
                  status: cancelling ? "cancelled" : "rescheduled",
                  reason: reason.trim(),
                  ...(cancelling ? {} : { new_starts_at: newStart }),
                }),
              onDone
            )
          }
        >
          {pending ? "Saving…" : cancelling ? "Cancel the class" : "Move the class"}
        </Button>
      </div>
    </div>
  );
}

// ===========================================================================
// Weekly generator — build a term in one go
// ===========================================================================
function BulkForm({
  portalId,
  defaultMeetUrl,
  onDone,
}: {
  portalId: string;
  defaultMeetUrl: string | null;
  onDone: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [prefix, setPrefix] = useState("Class");
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  });
  const [time, setTime] = useState("18:00");
  const [weekdays, setWeekdays] = useState<number[]>([new Date().getDay()]);
  const [count, setCount] = useState("12");
  const [duration, setDuration] = useState("60");
  const [meetUrl, setMeetUrl] = useState("");
  const [startNumber, setStartNumber] = useState("1");

  /**
   * Expand the pattern into concrete local datetimes here, in the browser, so a
   * class at 6pm stays at 6pm across a daylight-saving change — adding 7×24h in
   * UTC would silently drift it by an hour.
   */
  const preview = useMemo(() => {
    const total = Math.min(60, Math.max(1, Number(count) || 0));
    const [hh, mm] = time.split(":").map(Number);
    const [y, m, d] = fromDate.split("-").map(Number);
    if (!y || !m || !d || weekdays.length === 0 || Number.isNaN(hh!)) return [];

    const out: { title: string; starts_at: string }[] = [];
    const cursor = new Date(y, m - 1, d);
    let n = Math.max(1, Number(startNumber) || 1);
    // 400 days is a hard ceiling so a bad weekday set can't spin forever.
    for (let step = 0; step < 400 && out.length < total; step++) {
      if (weekdays.includes(cursor.getDay())) {
        const when = new Date(
          cursor.getFullYear(),
          cursor.getMonth(),
          cursor.getDate(),
          hh!,
          mm ?? 0
        );
        out.push({ title: `${prefix.trim() || "Class"} ${n}`, starts_at: toLocalInput(when.toISOString()) });
        n += 1;
      }
      cursor.setDate(cursor.getDate() + 1);
    }
    return out;
  }, [count, time, fromDate, weekdays, prefix, startNumber]);

  function toggleDay(day: number) {
    setWeekdays((current) =>
      current.includes(day) ? current.filter((d) => d !== day) : [...current, day].sort()
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (preview.length === 0) {
      setError("Pick at least one weekday.");
      return;
    }
    start(async () => {
      const res = await bulkCreateClassSessionsAction(portalId, {
        sessions: preview.map((p) => ({
          title: p.title,
          starts_at: p.starts_at,
          duration_minutes: Number(duration),
          meet_url: meetUrl || undefined,
        })),
      });
      if (res.ok) {
        toast(`${res.data.created} classes added.`, "success");
        router.refresh();
        onDone();
      } else {
        setError(res.message);
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormError message={error} />
      <p className="rounded-xl bg-primary-soft px-3.5 py-2.5 text-sm text-primary">
        Set the pattern once and the whole term lands on the calendar. You can edit,
        move, or cancel any single class afterwards.
      </p>

      <div>
        <Label>Which days?</Label>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {WEEKDAY_LABELS.map((label, day) => {
            const on = weekdays.includes(day);
            return (
              <button
                key={label}
                type="button"
                onClick={() => toggleDay(day)}
                aria-pressed={on}
                className={cn(
                  "h-11 min-w-[3rem] flex-1 rounded-xl border text-sm font-semibold transition-colors",
                  on
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input bg-card text-muted-foreground hover:bg-muted"
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="bulk-from">Starting from</Label>
          <Input
            id="bulk-from"
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="mt-1.5"
            required
          />
        </div>
        <div>
          <Label htmlFor="bulk-time">At</Label>
          <Input
            id="bulk-time"
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="mt-1.5"
            required
          />
        </div>
        <div>
          <Label htmlFor="bulk-count">How many classes</Label>
          <Input
            id="bulk-count"
            type="number"
            min={1}
            max={60}
            value={count}
            onChange={(e) => setCount(e.target.value)}
            className="mt-1.5"
          />
        </div>
        <div>
          <Label htmlFor="bulk-duration">Length</Label>
          <Select
            id="bulk-duration"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            className="mt-1.5"
          >
            {[30, 45, 60, 75, 90, 120, 180].map((m) => (
              <option key={m} value={m}>
                {m >= 60 ? `${m / 60} hour${m > 60 ? "s" : ""}` : `${m} minutes`}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="bulk-prefix">Name them</Label>
          <Input
            id="bulk-prefix"
            value={prefix}
            onChange={(e) => setPrefix(e.target.value)}
            placeholder="Class"
            className="mt-1.5"
          />
        </div>
        <div>
          <Label htmlFor="bulk-start-n">Numbering starts at</Label>
          <Input
            id="bulk-start-n"
            type="number"
            min={1}
            value={startNumber}
            onChange={(e) => setStartNumber(e.target.value)}
            className="mt-1.5"
          />
        </div>
      </div>

      <div>
        <Label htmlFor="bulk-meet">Meeting link (optional)</Label>
        <Input
          id="bulk-meet"
          type="url"
          value={meetUrl}
          onChange={(e) => setMeetUrl(e.target.value)}
          placeholder={defaultMeetUrl ?? "https://meet.google.com/abc-defg-hij"}
          className="mt-1.5"
        />
      </div>

      {/* Preview: never create 24 rows from a pattern nobody has seen. */}
      {preview.length > 0 ? (
        <div className="rounded-xl border bg-muted/40 p-3">
          <p className="text-sm font-semibold">
            {preview.length} classes will be added
          </p>
          <ul className="mt-1.5 max-h-40 space-y-0.5 overflow-y-auto text-xs text-muted-foreground">
            {preview.slice(0, 8).map((p) => (
              <li key={p.starts_at}>
                {p.title} — {formatSessionTime(new Date(p.starts_at).toISOString())}
              </li>
            ))}
            {preview.length > 8 ? <li>…and {preview.length - 8} more</li> : null}
          </ul>
        </div>
      ) : null}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending || preview.length === 0}>
          <CalendarPlus className="h-4 w-4" />
          {pending ? "Adding…" : `Add ${preview.length} classes`}
        </Button>
      </div>
    </form>
  );
}

// ===========================================================================
// Portal-level class settings
// ===========================================================================
function SettingsForm({
  portalId,
  settings,
  onDone,
}: {
  portalId: string;
  settings: { defaultMeetUrl: string | null; joinLeadMinutes: number; timezone: string | null };
  onDone: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [meetUrl, setMeetUrl] = useState(settings.defaultMeetUrl ?? "");
  const [lead, setLead] = useState(String(settings.joinLeadMinutes));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    start(async () => {
      const res = await updateClassSettingsAction(portalId, {
        default_meet_url: meetUrl,
        class_join_lead_minutes: Number(lead),
      });
      if (res.ok) {
        toast("Class settings saved.", "success");
        router.refresh();
        onDone();
      } else {
        setError(res.message);
        setFieldErrors(res.fieldErrors ?? {});
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormError message={error} />

      <div>
        <Label htmlFor="set-meet">The class&apos;s usual meeting link</Label>
        <Input
          id="set-meet"
          type="url"
          inputMode="url"
          value={meetUrl}
          onChange={(e) => setMeetUrl(e.target.value)}
          placeholder="https://meet.google.com/abc-defg-hij"
          className="mt-1.5"
          aria-invalid={!!fieldErrors.default_meet_url}
        />
        <p className="mt-1 text-xs text-muted-foreground">
          Used for every class that doesn&apos;t have its own link.
        </p>
        <FieldError id="set-meet" messages={fieldErrors.default_meet_url} />
      </div>

      <div>
        <Label htmlFor="set-lead">Open the Join button</Label>
        <Select
          id="set-lead"
          value={lead}
          onChange={(e) => setLead(e.target.value)}
          className="mt-1.5"
        >
          {[0, 2, 5, 10, 15, 30].map((m) => (
            <option key={m} value={m}>
              {m === 0 ? "Exactly at start time" : `${m} minutes before class`}
            </option>
          ))}
        </Select>
        <FieldError id="set-lead" messages={fieldErrors.class_join_lead_minutes} />
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save settings"}
        </Button>
      </div>
    </form>
  );
}
