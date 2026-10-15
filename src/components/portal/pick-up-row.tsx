"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Inbox,
  ListChecks,
  PencilLine,
  Radio,
  Wallet,
  Idea,
  X,
  type AppIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { TONE } from "@/lib/ui/tones";
import { cn } from "@/lib/utils";
import type { PickUpItem, PickUpKind } from "@/lib/data/pick-up";
import { readRecentVisits, type RecentVisit } from "./recent-visits";

const ICON: Record<PickUpKind | "recent", AppIcon> = {
  live: Radio,
  class: CalendarClock,
  work: ClipboardList,
  fix: PencilLine,
  lesson: BookOpen,
  quiz: ListChecks,
  review: Inbox,
  fee: Wallet,
  tip: Idea,
  recent: ArrowRight,
};

/**
 * The strip where the cover image used to be: the few things worth doing next,
 * as cards you can swipe through on a phone and scroll on a desktop.
 *
 * The server works out what is due, live or unfinished. The browser adds one
 * card in front of those — the page you were last on in this classroom — which
 * only it knows, because where someone browsed is kept in their own browser
 * and never sent anywhere.
 */
export function PickUpRow({ items: all, portalId, className }: { items: PickUpItem[]; portalId: string; className?: string }) {
  const [recent, setRecent] = useState<RecentVisit | null>(null);
  // Recommendations the person put away, remembered per classroom in this
  // browser. Read after mount, so the server and first paint agree.
  const [dismissed, setDismissed] = useState<string[]>([]);
  useEffect(() => setDismissed(readDismissed(portalId)), [portalId]);
  const items = all.filter((i) => !i.dismissKey || !dismissed.includes(i.dismissKey));
  const dismiss = (key: string) => {
    const next = [...new Set([...dismissed, key])].slice(-20);
    setDismissed(next);
    try {
      localStorage.setItem(DISMISS_KEY(portalId), JSON.stringify(next));
    } catch {
      // Private window: it just comes back next visit.
    }
  };
  const scroller = useRef<HTMLUListElement>(null);
  const [canScroll, setCanScroll] = useState(false);

  // Keyed on the `all` prop, which only changes when the server sends new
  // items. (`items` is filtered afresh on every render; depending on it here
  // would set state on every render, forever.)
  useEffect(() => {
    const last = readRecentVisits(portalId).find((v) => !all.some((i) => i.href === v.href));
    setRecent(last ?? null);
  }, [portalId, all]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const check = () => setCanScroll(el.scrollWidth > el.clientWidth + 8);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [items.length, recent]);

  const cards: (PickUpItem & { kindIcon: AppIcon })[] = [
    ...(recent
      ? [
          {
            id: "recent",
            kind: "class" as PickUpKind,
            eyebrow: "Where you left off",
            title: recent.title,
            subtitle: recent.subtitle ?? null,
            href: recent.href,
            cta: "Pick it back up",
            kindIcon: ICON.recent,
          },
        ]
      : []),
    ...items.map((i) => ({ ...i, kindIcon: ICON[i.kind] })),
  ];

  if (cards.length === 0) return null;

  const nudge = (dir: 1 | -1) => scroller.current?.scrollBy({ left: dir * 280, behavior: "smooth" });

  return (
    <section aria-label="Pick up where you left off" className={cn("relative", className)}>
      <ul
        ref={scroller}
        className="scroll-slim flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {cards.map((c) => (
          <li
            key={c.id}
            className={cn(
              c.urgent ? TONE.brand : TONE.neutral,
              "relative flex w-[248px] shrink-0 snap-start flex-col rounded-lg border bg-card p-3 transition-colors hover:bg-tone-soft/50 sm:w-[268px]",
              c.urgent && "border-tone-line bg-tone-soft/40"
            )}
          >
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-tone">
              <c.kindIcon className="size-3.5" aria-hidden />
              {c.eyebrow}
            </p>
            <Link href={c.href} className="mt-1 line-clamp-2 font-medium outline-none after:absolute after:inset-0 focus-visible:underline">
              {c.title}
            </Link>
            {c.subtitle ? <p className="mt-0.5 line-clamp-2 text-[12px] text-muted-foreground">{c.subtitle}</p> : null}
            <p className="mt-auto pt-2 text-[13px] font-medium text-tone">
              {c.cta} <ArrowRight className="inline size-3.5" aria-hidden />
            </p>
            {c.dismissKey ? (
              <button
                type="button"
                onClick={() => dismiss(c.dismissKey!)}
                className="absolute right-1.5 top-1.5 z-10 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                aria-label={`Not now: ${c.title}`}
                title="Not now"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            ) : null}
          </li>
        ))}
      </ul>

      {canScroll ? (
        <div className="pointer-events-none absolute -top-9 right-0 hidden gap-1 sm:flex">
          <Button type="button" variant="outline" size="icon-sm" className="pointer-events-auto" onClick={() => nudge(-1)} aria-label="Scroll back">
            <ChevronLeft aria-hidden />
          </Button>
          <Button type="button" variant="outline" size="icon-sm" className="pointer-events-auto" onClick={() => nudge(1)} aria-label="Scroll forward">
            <ChevronRight aria-hidden />
          </Button>
        </div>
      ) : null}
    </section>
  );
}

const DISMISS_KEY = (portalId: string) => `wp-tips-${portalId}`;

function readDismissed(portalId: string): string[] {
  try {
    const raw = localStorage.getItem(DISMISS_KEY(portalId));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((k): k is string => typeof k === "string") : [];
  } catch {
    return [];
  }
}
