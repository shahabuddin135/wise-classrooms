import type { PortalSectionKey } from "@/lib/portal-nav";

/**
 * The colours the app uses, by role. There are six and no others.
 *
 *   brand    where you are and what you can act on: the current section, the
 *            page header, primary actions, anything "yours" or "next"
 *   neutral  everything else: kinds of things, lists, tiles, drafts, the past
 *   success  done, approved, passed, online
 *   warning  needs attention: changes requested, work waiting for review
 *   danger   wrong, late, urgent, rejected, live now, destructive
 *   gold     XP, badges and the top rank, nothing else
 *
 * Kinds of things are told apart by their icon and label, not by colour: a
 * page where every kind wears its own hue reads as noise, and colour stops
 * meaning anything. Colour is never the only signal; a status always has a
 * word and an icon too.
 *
 * Class names are written out in full because Tailwind finds classes by
 * reading source files; a class built from a template string would never be
 * generated. See the tone-* utilities in globals.css for how a role becomes
 * colours.
 */
export const TONE = {
  brand: "tone-brand",
  neutral: "tone-neutral",
  success: "tone-success",
  warning: "tone-warning",
  danger: "tone-danger",
  gold: "tone-gold",
} as const;

export type Tone = (typeof TONE)[keyof typeof TONE];

/** Page headers and the current sidebar item wear the brand; settings is quieter. */
export const SECTION_TONE: Record<PortalSectionKey, Tone> = {
  overview: TONE.brand,
  course: TONE.brand,
  classes: TONE.brand,
  assignments: TONE.brand,
  announcements: TONE.brand,
  resources: TONE.brand,
  media: TONE.brand,
  leaderboard: TONE.brand,
  week: TONE.brand,
  members: TONE.brand,
  fees: TONE.brand,
  settings: TONE.neutral,
};

export type ContentKind =
  | "class"
  | "assignment"
  | "announcement"
  | "resource"
  | "media"
  | "module"
  | "lesson"
  | "quiz"
  | "practice"
  | "urdu"
  | "xp"
  | "member"
  | "people"
  | "neutral";

/** A kind's tile is neutral; its icon says what it is. XP is the one exception. */
export const KIND_TONE: Record<ContentKind, Tone> = {
  class: TONE.neutral,
  assignment: TONE.neutral,
  announcement: TONE.neutral,
  resource: TONE.neutral,
  media: TONE.neutral,
  module: TONE.neutral,
  lesson: TONE.neutral,
  quiz: TONE.neutral,
  practice: TONE.neutral,
  urdu: TONE.neutral,
  xp: TONE.gold,
  member: TONE.neutral,
  people: TONE.neutral,
  neutral: TONE.neutral,
};

/**
 * Every world of the course wears the brand. They used to take a hue each,
 * which made the course page a rainbow; the world's number and title tell
 * them apart.
 */
export function worldTone(_position: number): Tone {
  return TONE.brand;
}

/**
 * The tile behind a person's initial. Neutral for everyone: a colour per
 * person said nothing and added noise to every roster.
 */
export function personTone(_key: string): Tone {
  return TONE.neutral;
}

/**
 * Sidebar items: icons are grey; the current item gets its tone on the icon,
 * a tinted row, a coloured label and a bar on its left edge. Shared by the
 * classroom rail and the account rail so both behave the same way.
 */
export const NAV_TONE_CLASSES = [
  "relative [&>svg]:text-muted-foreground data-[active=true]:[&>svg]:text-tone",
  "data-[active=true]:bg-tone-soft data-[active=true]:font-semibold data-[active=true]:text-tone",
  "data-[active=true]:before:absolute data-[active=true]:before:inset-y-1.5 data-[active=true]:before:left-0",
  "data-[active=true]:before:w-1 data-[active=true]:before:rounded-r-full data-[active=true]:before:bg-tone-fill",
  "group-data-[collapsible=icon]:data-[active=true]:before:hidden",
].join(" ");

