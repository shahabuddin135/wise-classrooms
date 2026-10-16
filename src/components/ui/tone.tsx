import {
  BookOpen,
  CalendarClock,
  ClipboardList,
  Film,
  FolderOpen,
  Home,
  ListChecks,
  Megaphone,
  MessageSquare,
  PenLine,
  Settings2,
  Sparkles,
  Star,
  Trophy,
  Users,
  Wallet,
  NotePen,
  type AppIcon,
} from "@/components/icons";
import { KIND_TONE, SECTION_TONE, type ContentKind } from "@/lib/ui/tones";
import type { PortalSectionKey } from "@/lib/portal-nav";
import { cn } from "@/lib/utils";

/** The icon each section of a classroom is known by. */
export const SECTION_ICON: Record<PortalSectionKey, AppIcon> = {
  overview: Home,
  course: BookOpen,
  classes: CalendarClock,
  assignments: ClipboardList,
  announcements: Megaphone,
  agent: Sparkles,
  resources: FolderOpen,
  media: Film,
  leaderboard: Trophy,
  week: NotePen,
  members: Users,
  fees: Wallet,
  settings: Settings2,
};

/** The icon each kind of content is known by. */
export const KIND_ICON: Record<ContentKind, AppIcon> = {
  class: CalendarClock,
  assignment: ClipboardList,
  announcement: Megaphone,
  resource: FolderOpen,
  media: Film,
  module: BookOpen,
  lesson: BookOpen,
  quiz: ListChecks,
  practice: PenLine,
  urdu: MessageSquare,
  xp: Star,
  member: Users,
  people: Users,
  neutral: BookOpen,
};

const SIZE = {
  xs: "size-6 rounded [&_svg]:size-3.5",
  sm: "size-7 rounded-md [&_svg]:size-4",
  md: "size-8 rounded-md [&_svg]:size-4",
  lg: "size-10 rounded-lg [&_svg]:size-5",
  xl: "size-12 rounded-xl [&_svg]:size-6",
} as const;

/**
 * A coloured square holding an icon: the one visual that says "this is an
 * assignment" or "this is a class" before a word is read.
 *
 * `solid` is for the few places that should stand out from their row: the
 * current section, a live class, a top rank.
 */
export function ToneIcon({
  icon: Icon,
  tone,
  size = "md",
  solid = false,
  className,
  children,
}: {
  icon?: AppIcon;
  tone: string;
  size?: keyof typeof SIZE;
  solid?: boolean;
  className?: string;
  /** Text instead of an icon, such as a number. */
  children?: React.ReactNode;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        tone,
        "inline-flex shrink-0 items-center justify-center font-semibold",
        solid ? "bg-tone-fill text-tone-on-fill" : "bg-tone-soft text-tone",
        SIZE[size],
        className
      )}
    >
      {Icon ? <Icon /> : children}
    </span>
  );
}

/** The icon tile for a section of the classroom. */
export function SectionIcon({ section, ...rest }: { section: PortalSectionKey } & Omit<Parameters<typeof ToneIcon>[0], "icon" | "tone">) {
  return <ToneIcon icon={SECTION_ICON[section]} tone={SECTION_TONE[section]} {...rest} />;
}

/** The icon tile for a kind of content. */
export function KindIcon({ kind, ...rest }: { kind: ContentKind } & Omit<Parameters<typeof ToneIcon>[0], "icon" | "tone">) {
  return <ToneIcon icon={KIND_ICON[kind]} tone={KIND_TONE[kind]} {...rest} />;
}

/**
 * A number with a label, tinted by what it counts. Used for "at a glance"
 * rows; the icon and label carry the meaning, the colour groups it.
 */
export function StatTile({
  label,
  value,
  icon,
  tone,
  hint,
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  icon: AppIcon;
  tone: string;
  hint?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn(tone, "flex items-center gap-3 rounded-lg border border-tone-line/70 bg-tone-soft/40 p-3", className)}>
      <ToneIcon icon={icon} tone={tone} size="md" />
      <div className="min-w-0">
        <p className="truncate text-[12px] font-medium text-muted-foreground">{label}</p>
        <p className="tabular text-xl font-bold leading-tight text-tone">{value}</p>
        {hint ? <p className="truncate text-[11px] text-muted-foreground">{hint}</p> : null}
      </div>
    </div>
  );
}

/**
 * A small coloured label: "Lesson 4", "+10 XP", "Draft". Always has words in
 * it, so the colour only speeds up what the text already says.
 */
export function ToneBadge({
  tone,
  icon: Icon,
  children,
  solid = false,
  className,
  title,
}: {
  tone: string;
  icon?: AppIcon;
  children: React.ReactNode;
  solid?: boolean;
  className?: string;
  /** Hover text explaining the badge, where one word isn't enough. */
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        tone,
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        solid ? "bg-tone-fill text-tone-on-fill" : "bg-tone-soft text-tone",
        className
      )}
    >
      {Icon ? <Icon className="size-3" aria-hidden /> : null}
      {children}
    </span>
  );
}
