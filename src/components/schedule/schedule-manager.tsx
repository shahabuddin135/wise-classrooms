"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  CalendarPlus,
  CalendarX2,
  ChevronDown,
  Pencil,
  RefreshCw,
  Settings2,
  Trash2,
  Undo,
  Eye,
  EyeOff,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { FieldError, FormError } from "@/components/auth/auth-shell";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ContentSheet, RowMenu } from "@/components/content/content-sheet";
import { toast } from "@/components/ui/toast";
import {
  cancelClassAction,
  createClassAction,
  createSeriesAction,
  deleteClassAction,
  deleteSeriesAction,
  restoreClassAction,
  updateClassAction,
  updateScheduleSettingsAction,
  updateSeriesAction,
} from "@/lib/actions/schedule";
import {
  WEEKDAYS,
  describeRule,
  expandSeries,
  utcToZonedParts,
  zonedTimeToUtc,
  type Rule,
  type Weekday,
} from "@/lib/schedule/recurrence";
import { planZoneRetime, type RetimeSession } from "@/lib/schedule/retime";
import { formatInZone, isValidTimeZone, sameWallClock, viewerTimeZone, zoneLabel } from "@/lib/datetime";
import type { ClassSessionView } from "@/lib/class-schedule";
import type { ActionResult } from "@/lib/errors";
import { cn } from "@/lib/utils";

export type ScheduleSettingsView = { timezone: string | null; joinLeadMinutes: number; defaultMeetUrl: string | null };
export type SeriesView = {
  id: string;
  title_prefix: string;
  rrule: string;
  start_date: string;
  start_time: string;
  duration_minutes: number;
  timezone: string;
  meet_url: string | null;
  summary: string;
  classCount: number;
};

const DURATIONS = [30, 45, 60, 75, 90, 120, 150, 180];
const DAY_LABEL: Record<Weekday, string> = { MO: "Mon", TU: "Tue", WE: "Wed", TH: "Thu", FR: "Fri", SA: "Sat", SU: "Sun" };

/** The zone class times are entered in: the classroom's, else the teacher's own. */
function entryZone(settings: ScheduleSettingsView): string {
  return isValidTimeZone(settings.timezone) ? settings.timezone : viewerTimeZone();
}

function useAction() {
  const [pending, start] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const run = <T,>(fn: () => Promise<ActionResult<T>>, onOk: (data: T) => void) => {
    setFormError(null);
    setFieldErrors({});
    start(async () => {
      const res = await fn();
      if (res.ok) onOk(res.data);
      else {
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        setFormError(res.message);
      }
    });
  };
  return { pending, formError, fieldErrors, run };
}

function Field({ id, label, hint, errors, children }: { id?: string; label: string; hint?: string; errors?: string[]; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {id ? <FieldError id={`${id}-error`} messages={errors} /> : null}
    </div>
  );
}

function Submit({ pending, label }: { pending: boolean; label: string }) {
  return (
    <div className="sticky bottom-0 -mx-4 mt-4 border-t bg-popover px-4 py-3">
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Saving…" : label}
      </Button>
    </div>
  );
}

function ZoneSelect({
  id,
  name,
  defaultValue,
  value,
  onChange,
}: {
  id: string;
  name?: string;
  defaultValue?: string;
  value?: string;
  onChange?: (zone: string) => void;
}) {
  const current = value ?? defaultValue ?? "UTC";
  const zones = useMemo(() => {
    let all: string[] = [];
    try {
      all = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? [];
    } catch {
      /* older browsers: the zones on top still work */
    }
    const top = Array.from(new Set([current, viewerTimeZone(), "UTC"]));
    return [...top, ...all.filter((z) => !top.includes(z))];
    // The list only needs rebuilding when the pinned zones change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultValue]);
  return (
    <Select
      id={id}
      name={name}
      {...(value !== undefined ? { value, onChange: (e: React.ChangeEvent<HTMLSelectElement>) => onChange?.(e.target.value) } : { defaultValue })}
    >
      {zones.map((z) => (
        <option key={z} value={z}>
          {z.replace(/_/g, " ")}
        </option>
      ))}
    </Select>
  );
}

// ---------------------------------------------------------------------------
// One class
// ---------------------------------------------------------------------------

function ClassForm({
  portalId,
  settings,
  session,
  defaultDate,
  onDone,
}: {
  portalId: string;
  settings: ScheduleSettingsView;
  session?: ClassSessionView;
  defaultDate?: string;
  onDone: () => void;
}) {
  const classroomZone = entryZone(settings);
  const initial = session ? utcToZonedParts(Date.parse(session.starts_at), classroomZone) : { date: defaultDate ?? "", time: "20:00" };
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  // The zone the typed time is read in. Changing it keeps the clock and moves
  // the class: "20:00" typed against UTC becomes 20:00 in the zone you pick.
  const [zone, setZone] = useState(classroomZone);
  const { pending, formError, fieldErrors, run } = useAction();

  const startsMs = date && time ? zonedTimeToUtc(date, time, zone) : NaN;
  const moving = !!session && Number.isFinite(startsMs) && startsMs !== Date.parse(session.starts_at);
  const viewer = viewerTimeZone();
  const elsewhere = Number.isFinite(startsMs) && !sameWallClock(startsMs, zone, viewer);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        if (!Number.isFinite(startsMs)) {
          return;
        }
        const payload = {
          title: String(fd.get("title") ?? ""),
          topic: String(fd.get("topic") ?? ""),
          starts_at: new Date(startsMs).toISOString(),
          duration_minutes: Number(fd.get("duration") ?? 60),
          meet_url: String(fd.get("meet_url") ?? "").trim() || null,
          is_published: fd.get("is_published") === "on",
          ...(moving ? { reason: String(fd.get("reason") ?? "") } : {}),
        };
        run(
          (): Promise<ActionResult<unknown>> => (session ? updateClassAction(portalId, session.id, payload) : createClassAction(portalId, payload)),
          () => {
            toast(session ? (moving ? "Class moved. Students were told." : "Class saved") : "Class added", "success");
            onDone();
          }
        );
      }}
      className="space-y-4"
    >
      <FormError message={formError} />
      <Field id="title" label="Title" errors={fieldErrors.title}>
        <Input id="title" name="title" defaultValue={session?.title ?? ""} required maxLength={140} placeholder="Class 12 · Agents" />
      </Field>
      <Field id="topic" label="Topic" hint="Optional. Shown under the title.">
        <Input id="topic" name="topic" defaultValue={session?.topic ?? ""} maxLength={300} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="date" label="Date" errors={fieldErrors.starts_at}>
          <Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        <Field id="time" label="Start time">
          <Input id="time" type="time" value={time} onChange={(e) => setTime(e.target.value)} required />
        </Field>
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="zone">Time zone</Label>
          {zone !== viewer ? (
            <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => setZone(viewer)}>
              Use mine ({viewer.replace(/_/g, " ")})
            </button>
          ) : null}
        </div>
        <ZoneSelect id="zone" value={zone} onChange={setZone} />
        {Number.isFinite(startsMs) ? (
          elsewhere ? (
            // Worth a box, not a footnote: this is where "8 pm" quietly turns
            // into 1 am for the person typing it.
            <p className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-[13px]">
              <strong className="font-semibold">{formatInZone(startsMs, zone, "datetime")}</strong> in {zone.replace(/_/g, " ")} is{" "}
              <strong className="font-semibold">{formatInZone(startsMs, viewer, "datetime")}</strong> where you are ({zoneLabel(startsMs, viewer)}).
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Starts {formatInZone(startsMs, zone, "datetime")} · {zoneLabel(startsMs, zone)}. Students see their own local time.
            </p>
          )
        ) : null}
      </div>
      {moving ? (
        <Field id="reason" label="Why is it moving?" hint="Students see this with the new time." errors={fieldErrors.reason}>
          <Input id="reason" name="reason" required maxLength={300} placeholder="Teacher unavailable on Saturday" />
        </Field>
      ) : null}
      <Field id="duration" label="Length">
        <Select id="duration" name="duration" defaultValue={String(session?.duration_minutes ?? 90)}>
          {DURATIONS.map((m) => (
            <option key={m} value={m}>
              {m < 60 ? `${m} minutes` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}`}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="meet_url" label="Meeting link" hint={settings.defaultMeetUrl ? "Leave empty to use the classroom's usual link." : "Google Meet, Zoom or Teams."} errors={fieldErrors.meet_url}>
        <Input id="meet_url" name="meet_url" type="url" defaultValue={session?.meet_url ?? ""} placeholder={settings.defaultMeetUrl ?? "https://meet.google.com/…"} />
      </Field>
      <label className="flex items-center justify-between gap-4 rounded-md border px-3 py-2.5">
        <span>
          <span className="block text-sm font-medium">Visible to students</span>
          <span className="block text-xs text-muted-foreground">Hidden classes are a draft only teachers see.</span>
        </span>
        <Switch name="is_published" defaultChecked={session?.is_published ?? true} />
      </label>
      <Submit pending={pending} label={session ? (moving ? "Move class" : "Save") : "Add class"} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// Series
// ---------------------------------------------------------------------------

function SeriesForm({
  portalId,
  settings,
  series,
  onDone,
}: {
  portalId: string;
  settings: ScheduleSettingsView;
  series?: SeriesView;
  onDone: () => void;
}) {
  const initialRule = useMemo(() => {
    const m = /BYDAY=([A-Z,]+)/.exec(series?.rrule ?? "");
    return (m?.[1]?.split(",") ?? ["SA", "SU"]) as Weekday[];
  }, [series]);
  const initialUntil = /UNTIL=(\d{4})(\d{2})(\d{2})/.exec(series?.rrule ?? "");
  const initialCount = /COUNT=(\d+)/.exec(series?.rrule ?? "");

  const [days, setDays] = useState<Weekday[]>(initialRule);
  const [startDate, setStartDate] = useState(series?.start_date ?? "");
  const [startTime, setStartTime] = useState(series?.start_time ?? "20:00");
  const [endMode, setEndMode] = useState<"until" | "count">(initialCount ? "count" : "until");
  const [until, setUntil] = useState(initialUntil ? `${initialUntil[1]}-${initialUntil[2]}-${initialUntil[3]}` : "");
  const [count, setCount] = useState(initialCount ? Number(initialCount[1]) : 12);
  const [zone, setZone] = useState(series?.timezone ?? entryZone(settings));
  const { pending, formError, fieldErrors, run } = useAction();

  const rule: Rule = { freq: "WEEKLY", interval: 1, byDay: days, until: endMode === "until" ? until || null : null, count: endMode === "count" ? count : null };
  const preview = startDate && days.length && (rule.until || rule.count) ? expandSeries({ rule, startDate, startTime, timeZone: zone }) : null;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const payload = {
          title_prefix: String(fd.get("title_prefix") ?? "Class"),
          freq: "WEEKLY",
          days,
          interval: 1,
          start_date: startDate,
          start_time: startTime,
          until: endMode === "until" ? until : null,
          count: endMode === "count" ? count : null,
          duration_minutes: Number(fd.get("duration") ?? 90),
          timezone: zone,
          meet_url: String(fd.get("meet_url") ?? "").trim() || null,
          is_published: fd.get("is_published") === "on",
        };
        run(
          (): Promise<ActionResult<unknown>> => (series ? updateSeriesAction(portalId, series.id, payload) : createSeriesAction(portalId, payload)),
          (data) => {
            if (data && typeof data === "object" && "created" in data) toast(`${(data as { created: number }).created} classes scheduled`, "success");
            else {
              const d = data as { retimed: number; added: number; removed: number; kept: number };
              toast(`Updated: ${d.retimed} re-timed, ${d.added} added, ${d.removed} removed${d.kept ? `, ${d.kept} kept (they have work attached)` : ""}`, "success");
            }
            onDone();
          }
        );
      }}
    >
      <FormError message={formError} />
      {series ? (
        <p className="rounded-md border bg-muted/40 px-3 py-2 text-[13px] text-muted-foreground">
          Changes apply to future classes only. Classes you&apos;ve moved or edited by hand, cancelled ones, and past
          ones stay as they are. A class with work attached is never deleted.
        </p>
      ) : null}
      <Field id="title_prefix" label="Name" hint="Classes are numbered: Class 1, Class 2…" errors={fieldErrors.title_prefix}>
        <Input id="title_prefix" name="title_prefix" defaultValue={series?.title_prefix ?? "Class"} required maxLength={80} />
      </Field>
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">Repeats on</legend>
        <div className="flex flex-wrap gap-1.5">
          {WEEKDAYS.map((d) => {
            const on = days.includes(d);
            return (
              <button
                key={d}
                type="button"
                aria-pressed={on}
                onClick={() => setDays((prev) => (on ? prev.filter((x) => x !== d) : WEEKDAYS.filter((w) => w === d || prev.includes(w))))}
                className={cn(
                  "h-8 w-11 rounded-md border text-[13px] font-medium transition-colors",
                  on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-accent"
                )}
              >
                {DAY_LABEL[d]}
              </button>
            );
          })}
        </div>
        <FieldError id="days-error" messages={fieldErrors.days} />
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <Field id="start_time" label="Start time">
          <Input id="start_time" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
        </Field>
        <Field id="duration" label="Length">
          <Select id="duration" name="duration" defaultValue={String(series?.duration_minutes ?? 90)}>
            {DURATIONS.map((m) => (
              <option key={m} value={m}>
                {m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}`}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field id="timezone" label="Time zone" hint="Class times stay fixed in this zone, even when clocks change.">
        <ZoneSelect id="timezone" value={zone} onChange={setZone} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="start_date" label="First date" errors={fieldErrors.start_date}>
          <Input id="start_date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
        </Field>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor={endMode === "until" ? "until" : "count"}>{endMode === "until" ? "Last date" : "Number of classes"}</Label>
            <button type="button" className="text-xs text-primary hover:underline" onClick={() => setEndMode(endMode === "until" ? "count" : "until")}>
              {endMode === "until" ? "Use a count" : "Use a date"}
            </button>
          </div>
          {endMode === "until" ? (
            <Input id="until" type="date" value={until} onChange={(e) => setUntil(e.target.value)} required />
          ) : (
            <Input id="count" type="number" min={1} max={200} value={count} onChange={(e) => setCount(Number(e.target.value))} required />
          )}
          <FieldError id="until-error" messages={fieldErrors.until} />
        </div>
      </div>
      <Field id="meet_url" label="Meeting link" hint="Optional. The classroom's usual link is used when empty." errors={fieldErrors.meet_url}>
        <Input id="meet_url" name="meet_url" type="url" defaultValue={series?.meet_url ?? ""} placeholder={settings.defaultMeetUrl ?? "https://meet.google.com/…"} />
      </Field>
      <label className="flex items-center justify-between gap-4 rounded-md border px-3 py-2.5">
        <span className="block text-sm font-medium">Visible to students</span>
        <Switch name="is_published" defaultChecked />
      </label>

      <div className="rounded-md border bg-muted/30 p-3 text-[13px]" aria-live="polite">
        {!preview ? (
          <p className="text-muted-foreground">Pick days, a first date and an end to see the classes.</p>
        ) : !preview.ok ? (
          <p className="text-danger">{preview.error}</p>
        ) : (
          <>
            <p className="font-medium">
              {preview.value.starts.length} classes · {describeRule(rule, startTime)}
            </p>
            <p className="mt-1 text-muted-foreground">
              First {formatInZone(preview.value.starts[0]!, zone, "weekday-time")} {formatInZone(preview.value.starts[0]!, zone, "date")}
              {" · "}last {formatInZone(preview.value.starts.at(-1)!, zone, "date")}
            </p>
            {preview.value.truncated ? <p className="mt-1 text-danger">That&apos;s over 200 classes; pick an earlier end.</p> : null}
          </>
        )}
      </div>
      <Submit pending={pending} label={series ? "Update future classes" : "Create classes"} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

function SettingsForm({
  portalId,
  settings,
  upcoming,
  onDone,
}: {
  portalId: string;
  settings: ScheduleSettingsView;
  /** Classes still to come — what a zone change would move. */
  upcoming: RetimeSession[];
  onDone: () => void;
}) {
  const current = entryZone(settings);
  const [zone, setZone] = useState(current);
  const [retime, setRetime] = useState(false);
  // Times can be wrong without the zone changing: they were typed while the
  // classroom was set to another zone. Then the teacher says which one.
  const [fixing, setFixing] = useState(false);
  const [enteredIn, setEnteredIn] = useState("UTC");
  const viewer = viewerTimeZone();
  const { pending, formError, fieldErrors, run } = useAction();

  const changingZone = zone !== current;
  const fromZone = changingZone ? current : enteredIn;
  // Exactly the plan the server will run, so the example below is the promise.
  const moves = useMemo(
    () => planZoneRetime({ sessions: upcoming, fromZone, toZone: zone, now: Date.now() }),
    [upcoming, fromZone, zone]
  );
  const example = moves[0];
  const wantsMove = changingZone ? retime : fixing;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        run(
          () =>
            updateScheduleSettingsAction(portalId, {
              timezone: zone || null,
              join_lead_minutes: Number(fd.get("lead") ?? 5),
              default_meet_url: String(fd.get("default_meet_url") ?? "").trim() || null,
              retime_existing: wantsMove && moves.length > 0,
              retime_from: fromZone,
            }),
          (d) => {
            toast(
              d.retimed ? `Saved · ${d.retimed} class${d.retimed === 1 ? "" : "es"} moved` : "Schedule settings saved",
              "success"
            );
            onDone();
          }
        );
      }}
    >
      <FormError message={formError} />
      <Field id="tz" label="Classroom time zone" hint="Class times are entered in this zone. Students always see their own local time.">
        <ZoneSelect id="tz" value={zone} onChange={setZone} />
      </Field>

      {changingZone && moves.length > 0 ? (
        <fieldset className="space-y-2 rounded-md border p-3">
          <legend className="px-1 text-sm font-medium">
            {moves.length} class{moves.length === 1 ? " is" : "es are"} already scheduled
          </legend>
          <label className="flex gap-2 text-[13px]">
            <input type="radio" name="retime" checked={!retime} onChange={() => setRetime(false)} className="mt-1 self-start accent-primary" />
            <span>
              <span className="font-medium">Leave them as they are.</span> They happen at the same moment as before; only the
              zone label changes.
            </span>
          </label>
          <label className="flex gap-2 text-[13px]">
            <input type="radio" name="retime" checked={retime} onChange={() => setRetime(true)} className="mt-1 self-start accent-primary" />
            <span>
              <span className="font-medium">Move them to keep their clock time.</span> A class entered as 8:00 pm becomes 8:00 pm
              in {zone.replace(/_/g, " ")}. Past classes stay put; students are told once.
            </span>
          </label>
          {retime && example ? (
            <p className="rounded bg-muted/50 px-2.5 py-2 text-[12px]">
              {example.title}: <span className="line-through opacity-70">{formatInZone(example.from, viewer, "datetime")}</span>{" "}
              → <strong className="font-semibold">{formatInZone(example.to, viewer, "datetime")}</strong> ({zoneLabel(example.to, viewer)}, your time)
            </p>
          ) : null}
        </fieldset>
      ) : upcoming.length > 0 ? (
        <div className="rounded-md border p-3">
          {!fixing ? (
            <button type="button" className="text-[13px] font-medium text-primary hover:underline" onClick={() => setFixing(true)}>
              Existing class times look wrong?
            </button>
          ) : (
            <div className="space-y-2">
              <p className="text-[13px]">
                This happens when the times were typed while the classroom was set to a different zone. Say which zone they
                were typed in and every upcoming class keeps its clock time here.
              </p>
              <div className="space-y-1.5">
                <Label htmlFor="entered">They were typed in</Label>
                <ZoneSelect id="entered" value={enteredIn} onChange={setEnteredIn} />
              </div>
              {example ? (
                <>
                  <p className="rounded bg-muted/50 px-2.5 py-2 text-[12px]">
                    {example.title}: <span className="line-through opacity-70">{formatInZone(example.from, viewer, "datetime")}</span>{" "}
                    → <strong className="font-semibold">{formatInZone(example.to, viewer, "datetime")}</strong> ({zoneLabel(example.to, viewer)}, your time)
                  </p>
                  <p className="text-[12px] text-muted-foreground">
                    {moves.length} upcoming class{moves.length === 1 ? "" : "es"} move when you save. Past classes stay put;
                    students are told once.
                  </p>
                </>
              ) : (
                <p className="text-[12px] text-muted-foreground">
                  Nothing would change: the times already mean the same thing in both zones.
                </p>
              )}
              <button type="button" className="text-[12px] text-muted-foreground hover:underline" onClick={() => setFixing(false)}>
                Leave them alone
              </button>
            </div>
          )}
        </div>
      ) : null}
      <Field id="lead" label="Join button opens" errors={fieldErrors.join_lead_minutes}>
        <Select id="lead" name="lead" defaultValue={String(settings.joinLeadMinutes)}>
          {[0, 2, 5, 10, 15, 30].map((m) => (
            <option key={m} value={m}>
              {m === 0 ? "When class starts" : `${m} minutes before`}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="default_meet_url" label="Usual meeting link" hint="Used by every class that doesn't have its own." errors={fieldErrors.default_meet_url}>
        <Input id="default_meet_url" name="default_meet_url" type="url" defaultValue={settings.defaultMeetUrl ?? ""} placeholder="https://meet.google.com/…" />
      </Field>
      <Submit pending={pending} label="Save settings" />
    </form>
  );
}

// ---------------------------------------------------------------------------
// Page-level controls
// ---------------------------------------------------------------------------

type Sheet = { kind: "class"; date?: string } | { kind: "series"; series?: SeriesView } | { kind: "settings" } | null;

/** "Add class ▾" for the classes page header: one class, a repeating series, or settings. */
export function ScheduleToolbar({
  portalId,
  settings,
  upcoming = [],
}: {
  portalId: string;
  settings: ScheduleSettingsView;
  /** Classes still to come, so a zone change can offer to take them along. */
  upcoming?: RetimeSession[];
}) {
  const [sheet, setSheet] = useState<Sheet>(null);
  const close = () => setSheet(null);
  return (
    <>
      <div className="inline-flex" data-tour="schedule-add">
        <Button size="sm" className="rounded-r-none" onClick={() => setSheet({ kind: "class" })}>
          <CalendarPlus aria-hidden /> Add class
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" className="rounded-l-none border-l border-primary-foreground/20 px-2" aria-label="More scheduling options">
              <ChevronDown aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onSelect={() => setSheet({ kind: "series" })}>
              <RefreshCw aria-hidden /> Repeating classes…
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setSheet({ kind: "settings" })}>
              <Settings2 aria-hidden /> Schedule settings
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <ScheduleSheets portalId={portalId} settings={settings} upcoming={upcoming} sheet={sheet} close={close} />
    </>
  );
}

function ScheduleSheets({
  portalId,
  settings,
  upcoming = [],
  sheet,
  close,
}: {
  portalId: string;
  settings: ScheduleSettingsView;
  upcoming?: RetimeSession[];
  sheet: Sheet;
  close: () => void;
}) {
  return (
    <>
      <ContentSheet open={sheet?.kind === "class"} onOpenChange={(o) => !o && close()} title="Add a class">
        {sheet?.kind === "class" ? <ClassForm portalId={portalId} settings={settings} defaultDate={sheet.date} onDone={close} /> : null}
      </ContentSheet>
      <ContentSheet
        open={sheet?.kind === "series"}
        onOpenChange={(o) => !o && close()}
        title={sheet?.kind === "series" && sheet.series ? "Edit repeating classes" : "Repeating classes"}
        description="Set the timetable once. Every class gets its own page for work and materials."
      >
        {sheet?.kind === "series" ? <SeriesForm portalId={portalId} settings={settings} series={sheet.series} onDone={close} /> : null}
      </ContentSheet>
      <ContentSheet open={sheet?.kind === "settings"} onOpenChange={(o) => !o && close()} title="Schedule settings">
        {sheet?.kind === "settings" ? <SettingsForm portalId={portalId} settings={settings} upcoming={upcoming} onDone={close} /> : null}
      </ContentSheet>
    </>
  );
}

/** The ··· menu on one class: edit or move, cancel or restore, hide, delete. */
export function ClassRowMenu({
  portalId,
  session,
  settings,
  afterDeleteHref,
}: {
  portalId: string;
  session: ClassSessionView;
  settings: ScheduleSettingsView;
  /** On the class's own page: where to go once it's deleted. */
  afterDeleteHref?: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [dialog, setDialog] = useState<"cancel" | "delete" | null>(null);
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const act = (fn: () => Promise<ActionResult<unknown>>, ok: string) =>
    start(async () => {
      const res = await fn();
      if (res.ok) toast(ok, "success");
      else toast(res.message, "error");
    });
  const cancelled = session.status === "cancelled";

  return (
    <>
      <RowMenu label={`Manage ${session.title}`} disabled={pending}>
        <DropdownMenuItem onSelect={() => setEditing(true)}>
          <Pencil aria-hidden /> Edit or move
        </DropdownMenuItem>
        {cancelled ? (
          <DropdownMenuItem onSelect={() => act(() => restoreClassAction(portalId, session.id), "Class restored")}>
            <Undo aria-hidden /> Restore
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => setDialog("cancel")}>
            <CalendarX2 aria-hidden /> Cancel class
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onSelect={() =>
            act(
              () => updateClassAction(portalId, session.id, { is_published: !session.is_published }),
              session.is_published ? "Hidden from students" : "Visible to students"
            )
          }
        >
          {session.is_published ? <EyeOff aria-hidden /> : <Eye aria-hidden />} {session.is_published ? "Hide from students" : "Show to students"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => setDialog("delete")}>
          <Trash2 aria-hidden /> Delete
        </DropdownMenuItem>
      </RowMenu>

      <ContentSheet open={editing} onOpenChange={setEditing} title={`Edit ${session.title}`}>
        {editing ? <ClassForm portalId={portalId} settings={settings} session={session} onDone={() => setEditing(false)} /> : null}
      </ContentSheet>

      <AlertDialog open={dialog !== null} onOpenChange={(o) => !o && setDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{dialog === "cancel" ? `Cancel ${session.title}?` : `Delete ${session.title}?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {dialog === "cancel"
                ? "It stays on the schedule, marked cancelled, with your reason. Students are notified."
                : "The class is removed from the schedule. Its assignments, resources and recordings are kept and move back to the whole classroom."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {dialog === "cancel" ? (
            <div className="space-y-1.5">
              <Label htmlFor={`cancel-${session.id}`}>Reason</Label>
              <Textarea id={`cancel-${session.id}`} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Public holiday" maxLength={300} />
            </div>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="bg-danger text-white hover:bg-danger/90"
              disabled={dialog === "cancel" && !reason.trim()}
              onClick={() => {
                if (dialog === "cancel") act(() => cancelClassAction(portalId, session.id, { reason }), "Class cancelled. Students were told.");
                else {
                  if (afterDeleteHref) router.push(afterDeleteHref);
                  act(() => deleteClassAction(portalId, session.id), "Class deleted");
                }
                setReason("");
              }}
            >
              {dialog === "cancel" ? "Cancel class" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** Repeating series, for teachers: what each one is, edit it, or end it. */
export function SeriesList({ portalId, settings, series }: { portalId: string; settings: ScheduleSettingsView; series: SeriesView[] }) {
  const [sheet, setSheet] = useState<Sheet>(null);
  const [ending, setEnding] = useState<SeriesView | null>(null);
  const [pending, start] = useTransition();
  if (series.length === 0) return null;
  return (
    <>
      <ul className="divide-y">
        {series.map((s) => (
          <li key={s.id} className="flex items-center gap-3 px-4 py-2.5">
            <CalendarClock className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-medium">{s.title_prefix} · {s.summary}</p>
              <p className="truncate text-[12px] text-muted-foreground">
                {s.classCount} classes · {s.timezone.replace(/_/g, " ")}
              </p>
            </div>
            <Button size="xs" variant="ghost" onClick={() => setSheet({ kind: "series", series: s })} disabled={pending}>
              <Pencil aria-hidden /> Edit
            </Button>
            <Button size="xs" variant="ghost" className="text-muted-foreground hover:text-danger" onClick={() => setEnding(s)} disabled={pending}>
              End
            </Button>
          </li>
        ))}
      </ul>
      <ScheduleSheets portalId={portalId} settings={settings} sheet={sheet} close={() => setSheet(null)} />
      <AlertDialog open={ending !== null} onOpenChange={(o) => !o && setEnding(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>End this series?</AlertDialogTitle>
            <AlertDialogDescription>
              Past classes always stay. You can also remove its future classes: only ones with no work attached and that
              you haven&apos;t changed by hand are removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <Button
              variant="outline"
              onClick={() => {
                const s = ending!;
                setEnding(null);
                start(async () => {
                  const res = await deleteSeriesAction(portalId, s.id, { removeFuture: false });
                  toast(res.ok ? "Series ended. Its classes stay." : res.message, res.ok ? "success" : "error");
                });
              }}
            >
              End, keep classes
            </Button>
            <AlertDialogAction
              className="bg-danger text-white hover:bg-danger/90"
              onClick={() => {
                const s = ending!;
                start(async () => {
                  const res = await deleteSeriesAction(portalId, s.id, { removeFuture: true });
                  toast(res.ok ? `Series ended. ${res.data.removed} future classes removed.` : res.message, res.ok ? "success" : "error");
                });
              }}
            >
              End and remove future classes
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** Opens "Add a class" pre-set to a date — used by the calendar's empty days. */
export function useAddClassSheet(portalId: string, settings: ScheduleSettingsView) {
  const [sheet, setSheet] = useState<Sheet>(null);
  const element = <ScheduleSheets portalId={portalId} settings={settings} sheet={sheet} close={() => setSheet(null)} />;
  return { open: (date: string) => setSheet({ kind: "class", date }), element };
}
