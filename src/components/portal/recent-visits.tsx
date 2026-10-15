"use client";

import { useEffect } from "react";

export type RecentVisit = { href: string; title: string; subtitle?: string | null; at: number };

const KEY = (portalId: string) => `wp-recent-${portalId}`;
const KEEP = 5;

/**
 * Where someone has been in a classroom, kept in their own browser.
 *
 * This is the "continue where you left off" card on the overview. It stays in
 * localStorage on purpose: a trail of what a student read is not something the
 * server needs, and not something a classmate or teacher should be able to
 * read off a table. It is per browser, and clearing site data clears it.
 */
export function readRecentVisits(portalId: string): RecentVisit[] {
  try {
    const raw = localStorage.getItem(KEY(portalId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as RecentVisit[])
      .filter((v) => v && typeof v.href === "string" && typeof v.title === "string")
      .sort((a, b) => b.at - a.at);
  } catch {
    return [];
  }
}

/** Records this page as the classroom's most recent visit. Renders nothing. */
export function RecordVisit({ portalId, href, title, subtitle }: { portalId: string; href: string; title: string; subtitle?: string | null }) {
  useEffect(() => {
    try {
      const rest = readRecentVisits(portalId).filter((v) => v.href !== href);
      const next = [{ href, title, subtitle: subtitle ?? null, at: Date.now() }, ...rest].slice(0, KEEP);
      localStorage.setItem(KEY(portalId), JSON.stringify(next));
    } catch {
      // Private window or full storage: the card simply won't appear.
    }
  }, [portalId, href, title, subtitle]);

  return null;
}
