"use client";

import { usePathname } from "next/navigation";
import { activeSection } from "@/lib/portal-nav";
import { SECTION_TONE } from "@/lib/ui/tones";

/**
 * Gives the page the colour of the section it belongs to.
 *
 * Anything on the page that uses `text-tone` or `bg-tone-soft` without a tone
 * of its own (a filter chip, a link, a segmented control) picks up the
 * section's hue: green on Resources, purple on Media. Panels and rows that set
 * their own tone still win, because the nearest tone is the one that applies.
 *
 * `display: contents` keeps this wrapper out of the layout; custom properties
 * still inherit through it, since inheritance follows the document, not boxes.
 */
export function SectionTone({ slug, children }: { slug: string; children: React.ReactNode }) {
  const pathname = usePathname();
  return <div className={`contents ${SECTION_TONE[activeSection(pathname, slug)]}`}>{children}</div>;
}
