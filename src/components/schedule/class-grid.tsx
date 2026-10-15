import Link from "next/link";
import type { CSSProperties } from "react";
import {
  ArrowRight,
  CalendarClock,
  CalendarX2,
  CheckCircle2,
  ClipboardList,
  EyeOff,
  Film,
  FolderOpen,
  Play,
  Radio,
  type AppIcon,
} from "@/components/icons";
import { LocalTime } from "@/components/ui/local-time";
import { KIND_TONE, TONE } from "@/lib/ui/tones";
import { cn } from "@/lib/utils";
import { wasMoved, type AnnotatedSession, type ClassSessionView, type SessionPhase } from "@/lib/class-schedule";
import type { ClassContentItem, ClassContents } from "@/lib/data/schedule";

/**
 * A class's phase, as a word, an icon and a colour. Shared by the list on the
 * Classes page and the cards here, so the two can never disagree about what
 * "Up next" looks like.
 */
export const CLASS_PHASE: Record<SessionPhase, { label: string; tone: string; solid: boolean; Icon: AppIcon }> = {
  live: { label: "Live now", tone: "tone-danger", solid: true, Icon: Radio },
  next: { label: "Up next", tone: TONE.brand, solid: true, Icon: CalendarClock },
  upcoming: { label: "Upcoming", tone: KIND_TONE.class, solid: false, Icon: CalendarClock },
  done: { label: "Held", tone: "tone-neutral", solid: false, Icon: CheckCircle2 },
  cancelled: { label: "Cancelled", tone: "tone-neutral", solid: false, Icon: CalendarX2 },
};

export type ClassContentMap = Map<string, ClassContents>;
type Session = AnnotatedSession<ClassSessionView>;

const KIND: Record<ClassContentItem["kind"], { Icon: AppIcon; one: string; many: string }> = {
  assignment: { Icon: ClipboardList, one: "assignment", many: "assignments" },
  media: { Icon: Film, one: "recording", many: "recordings" },
  resource: { Icon: FolderOpen, one: "resource", many: "resources" },
};

/**
 * Banner patterns, drawn in the banner's text colour so they hold in both
 * themes. Each class takes the next one in turn, so a row of cards in the one
 * brand blue still reads as different classes.
 */
const PATTERNS: CSSProperties[] = [
  { backgroundImage: "radial-gradient(currentColor 1.2px, transparent 1.4px)", backgroundSize: "14px 14px" },
  { backgroundImage: "repeating-linear-gradient(135deg, currentColor 0 1px, transparent 1px 11px)" },
  {
    backgroundImage:
      "radial-gradient(circle at 100% 0, transparent 0 34px, currentColor 35px 36px, transparent 37px 56px, currentColor 57px 58px, transparent 59px 78px, currentColor 79px 80px, transparent 81px)",
  },
  {
    backgroundImage: "linear-gradient(currentColor 1px, transparent 1px), linear-gradient(90deg, currentColor 1px, transparent 1px)",
    backgroundSize: "18px 18px",
  },
];

const FADE_LEFT: CSSProperties = {
  maskImage: "linear-gradient(to left, black 15%, transparent 85%)",
  WebkitMaskImage: "linear-gradient(to left, black 15%, transparent 85%)",
};

/** A recording's frame comes in from the right and fades out under the title. */
const FADE_IN: CSSProperties = {
  maskImage: "linear-gradient(to right, transparent 0%, rgb(0 0 0 / 0.12) 28%, black 62%)",
  WebkitMaskImage: "linear-gradient(to right, transparent 0%, rgb(0 0 0 / 0.12) 28%, black 62%)",
};

/**
 * The classes as cards, each one a class you can open: its title on a banner,
 * what is inside it (the first few assignments, recordings and resources), and
 * how much there is. Where a class has a recording, a frame of it fills the
 * right of the banner.
 */
export function ClassGrid({
  sessions,
  base,
  timeZone,
  contents,
  className,
}: {
  sessions: Session[];
  /** /p/{slug}/classes — each card links to `${base}/${id}`. */
  base: string;
  timeZone: string | null;
  contents?: ClassContentMap;
  className?: string;
}) {
  return (
    <ul className={cn("grid gap-4 sm:grid-cols-2 xl:grid-cols-3", className)}>
      {sessions.map((s) => (
        <ClassCard key={s.id} session={s} href={`${base}/${s.id}`} timeZone={timeZone} contents={contents?.get(s.id)} />
      ))}
    </ul>
  );
}

function ClassCard({
  session: s,
  href,
  timeZone,
  contents: c,
}: {
  session: Session;
  href: string;
  timeZone: string | null;
  contents: ClassContents | undefined;
}) {
  const phase = CLASS_PHASE[s.phase];
  const cancelled = s.phase === "cancelled";
  const current = s.phase === "live" || s.phase === "next";
  const cover = cancelled ? null : (c?.cover ?? null);
  const items = c?.items ?? [];
  const total = (c?.assignments ?? 0) + (c?.media ?? 0) + (c?.resources ?? 0);
  const counts = (
    [
      { kind: "assignment", n: c?.assignments ?? 0 },
      { kind: "media", n: c?.media ?? 0 },
      { kind: "resource", n: c?.resources ?? 0 },
    ] as const
  ).filter((x) => x.n > 0);
  const moved = wasMoved(s);

  return (
    <li
      className={cn(
        cancelled ? TONE.neutral : TONE.brand,
        "group relative flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card shadow-xs transition-[box-shadow,border-color,translate] duration-200",
        "hover:border-tone-line hover:shadow-md motion-safe:hover:-translate-y-0.5 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring",
        current && "border-tone-line ring-1 ring-tone-line"
      )}
    >
      {/* The whole card opens the class. */}
      <Link href={href} aria-label={s.title} className="absolute inset-0 z-10 rounded-xl outline-none" />

      <div className="relative h-32 overflow-hidden bg-tone-fill text-tone-on-fill">
        <span aria-hidden className="absolute inset-0 bg-linear-to-br from-white/20 via-transparent to-black/25" />
        <span aria-hidden className="absolute inset-0 opacity-[0.16]" style={{ ...PATTERNS[(s.index - 1) % PATTERNS.length], ...FADE_LEFT }} />
        {cover ? (
          // A frame of the recording fills the right of the banner and fades
          // into the blue, so the class title always sits on the blue side and
          // never over the poster's own text.
          <span aria-hidden className="absolute inset-y-0 right-0 w-[60%] overflow-hidden" style={FADE_IN}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={cover}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              className="size-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
            />
            <span className="absolute inset-0 bg-black/10" />
            <span className="absolute top-1/2 left-[66%] flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white shadow-lg ring-2 ring-white/75 backdrop-blur-xs transition-transform duration-200 motion-safe:group-hover:scale-110">
              <Play className="ml-0.5 size-4 fill-current" />
            </span>
          </span>
        ) : (
          <span
            aria-hidden
            className="tabular absolute -right-2 -bottom-7 text-[112px] leading-none font-black tracking-tighter opacity-[0.14] transition-transform duration-500 motion-safe:group-hover:-translate-x-1"
          >
            {s.index}
          </span>
        )}

        <div className="relative flex h-full flex-col justify-between p-3.5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12px] font-medium opacity-90">
              <LocalTime iso={s.starts_at} sourceTz={timeZone} />
            </span>
            <span
              className={cn(
                phase.tone,
                "inline-flex shrink-0 items-center gap-1 rounded-full bg-card px-2 py-0.5 text-[11px] font-semibold text-tone shadow-sm"
              )}
            >
              {s.phase === "live" ? (
                <span aria-hidden className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-tone-fill opacity-75" />
                  <span className="relative inline-flex size-2 rounded-full bg-tone-fill" />
                </span>
              ) : (
                <phase.Icon className="size-3" aria-hidden />
              )}
              {phase.label}
            </span>
          </div>
          <div className={cn("min-w-0", cover ? "pr-[48%]" : "pr-10")}>
            <h3 className={cn("line-clamp-2 text-[17px] leading-snug font-bold", cancelled && "line-through opacity-80")}>{s.title}</h3>
            {s.topic ? <p className="mt-0.5 truncate text-[13px] opacity-85">{s.topic}</p> : null}
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col px-3.5 pt-3 pb-3">
        {moved && s.moved_from ? (
          <p className="mb-2 text-[12px] text-warning">
            Moved from <LocalTime iso={s.moved_from} sourceTz={timeZone} style="date" />
          </p>
        ) : null}

        {cancelled ? (
          <p className="text-[13px] text-muted-foreground">{s.status_reason || "This class was cancelled."}</p>
        ) : items.length > 0 ? (
          <ul className="space-y-1.5" aria-label="In this class">
            {items.map((item, i) => {
              const k = KIND[item.kind];
              return (
                <li key={i} className="flex min-w-0 items-center gap-2 text-[13px]">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-tone-soft text-tone">
                    <k.Icon className="size-3.5" aria-hidden />
                  </span>
                  <span className="truncate">{item.title}</span>
                </li>
              );
            })}
            {total > items.length ? (
              <li className="pl-8 text-[12px] text-muted-foreground">and {total - items.length} more</li>
            ) : null}
          </ul>
        ) : (
          <p className="text-[13px] text-muted-foreground">
            {s.phase === "done" ? "Nothing was added to this class." : "Work and materials for this class will show up here."}
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-[12px] text-muted-foreground">
          <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            {counts.map(({ kind, n }) => {
              const k = KIND[kind];
              return (
                <span key={kind} className="inline-flex items-center gap-1">
                  <k.Icon className="size-3.5" aria-hidden />
                  {n} {n === 1 ? k.one : k.many}
                </span>
              );
            })}
            {!s.is_published ? (
              <span className="inline-flex items-center gap-1">
                <EyeOff className="size-3.5" aria-hidden />
                Hidden
              </span>
            ) : null}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-tone">
            Open
            <ArrowRight className="size-3.5 transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden />
          </span>
        </div>
      </div>
    </li>
  );
}
