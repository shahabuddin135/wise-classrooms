import type { PortalSectionKey } from "@/lib/portal-nav";

/**
 * Which hue each kind of thing wears, everywhere in the app.
 *
 * The point is recognition before reading: an orange tile is an assignment
 * whether it is in the sidebar, a list, search results, a notification or a
 * class page. Colour is never the only signal, because every tile also has an
 * icon and a label, but it is the fastest one.
 *
 * Class names are written out in full because Tailwind finds classes by
 * reading source files; a class built from a template string would never be
 * generated. See `tone-*` in globals.css for how a hue becomes colours.
 */

export const SECTION_TONE: Record<PortalSectionKey, string> = {
  overview: "tone-259",
  course: "tone-285",
  classes: "tone-200",
  assignments: "tone-50",
  announcements: "tone-5",
  resources: "tone-150",
  media: "tone-320",
  leaderboard: "tone-85",
  members: "tone-230",
  settings: "tone-259 tone-quiet",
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

export const KIND_TONE: Record<ContentKind, string> = {
  class: SECTION_TONE.classes,
  assignment: SECTION_TONE.assignments,
  announcement: SECTION_TONE.announcements,
  resource: SECTION_TONE.resources,
  media: SECTION_TONE.media,
  module: SECTION_TONE.course,
  lesson: SECTION_TONE.course,
  quiz: "tone-300",
  practice: "tone-70",
  urdu: "tone-165",
  xp: SECTION_TONE.leaderboard,
  member: SECTION_TONE.members,
  people: SECTION_TONE.members,
  neutral: "tone-259 tone-quiet",
};

/**
 * One hue per world of the course, spread around the wheel so neighbouring
 * worlds never look alike. A course with more than ten modules repeats.
 */
export const WORLD_TONES = [
  "tone-252",
  "tone-180",
  "tone-144",
  "tone-108",
  "tone-216",
  "tone-0",
  "tone-288",
  "tone-36",
  "tone-324",
  "tone-72",
] as const;

/**
 * A person's colour, picked from their name so it is the same everywhere they
 * appear: the members list, the leaderboard, the poke board. Only used for the
 * initial on an avatar, never to say anything about the person.
 */
const PERSON_TONES = [
  "tone-20",
  "tone-60",
  "tone-110",
  "tone-160",
  "tone-200",
  "tone-240",
  "tone-280",
  "tone-320",
] as const;

export function personTone(key: string): string {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return PERSON_TONES[hash % PERSON_TONES.length]!;
}

/**
 * Sidebar items: the icon always wears the item's tone; the current item gets
 * a tinted row, a coloured label and a bar on its left edge. Shared by the
 * classroom rail and the account rail so both behave the same way.
 */
export const NAV_TONE_CLASSES = [
  "relative [&>svg]:text-tone",
  "data-[active=true]:bg-tone-soft data-[active=true]:font-semibold data-[active=true]:text-tone",
  "data-[active=true]:before:absolute data-[active=true]:before:inset-y-1.5 data-[active=true]:before:left-0",
  "data-[active=true]:before:w-1 data-[active=true]:before:rounded-r-full data-[active=true]:before:bg-tone-fill",
  "group-data-[collapsible=icon]:data-[active=true]:before:hidden",
].join(" ");

/** The tone for the module at a 1-based position (or list index + 1). */
export function worldTone(position: number): string {
  const i = (((Math.max(1, Math.round(position)) - 1) % WORLD_TONES.length) + WORLD_TONES.length) % WORLD_TONES.length;
  return WORLD_TONES[i]!;
}
