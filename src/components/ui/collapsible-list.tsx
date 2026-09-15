"use client";

import { Children, useState, type ReactNode } from "react";
import { ChevronDown } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * Renders a list but only mounts the first `initial` children, revealing `step`
 * more per click (or all at once). Keeps long, growing sections (assignments,
 * announcements, …) short by default without hiding anything behind a route.
 * Extra items aren't added to the DOM until requested.
 */
export function CollapsibleList({
  children,
  initial = 5,
  step = 5,
  className,
}: {
  children: ReactNode;
  initial?: number;
  step?: number;
  className?: string;
}) {
  const items = Children.toArray(children);
  const [visible, setVisible] = useState(() => Math.min(initial, items.length));
  const remaining = items.length - visible;

  return (
    <>
      <ul className={className}>{items.slice(0, visible)}</ul>
      {remaining > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setVisible((v) => Math.min(items.length, v + step))}
            className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3.5 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronDown className="h-4 w-4" aria-hidden />
            Show {Math.min(step, remaining)} more
          </button>
          {remaining > step ? (
            <button
              type="button"
              onClick={() => setVisible(items.length)}
              className="rounded-full px-3 py-1.5 text-sm font-medium text-primary transition-colors hover:bg-primary-soft"
            >
              See all ({items.length})
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
