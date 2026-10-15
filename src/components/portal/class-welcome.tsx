"use client";

import { useEffect, useState } from "react";

const SHOW_MS = 2600;
const FADE_MS = 700;

/**
 * The classroom's cover image, as a greeting rather than a permanent banner.
 *
 * It used to sit at the top of the overview on every visit, costing the best
 * strip of the page to say nothing. Now it welcomes you once per visit to the
 * classroom and then folds away, leaving that space to what you came to do.
 *
 * Nothing renders on the server: the banner is a moment, not content, and
 * painting it on every navigation only to remove it would flicker. Honours
 * prefers-reduced-motion by skipping the fade (it still appears and goes).
 */
export function ClassWelcome({ coverUrl, greeting, subtitle, portalId }: { coverUrl: string | null; greeting: string; subtitle?: string | null; portalId: string }) {
  const [phase, setPhase] = useState<"hidden" | "in" | "out">("hidden");

  useEffect(() => {
    const key = `wp-welcome-${portalId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Private window: greet anyway, it just repeats.
    }
    setPhase("in");
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const leave = setTimeout(() => setPhase("out"), SHOW_MS);
    const gone = setTimeout(() => setPhase("hidden"), SHOW_MS + (calm ? 0 : FADE_MS));
    return () => {
      clearTimeout(leave);
      clearTimeout(gone);
    };
  }, [portalId]);

  if (phase === "hidden") return null;

  return (
    <div
      aria-hidden
      className="overflow-hidden transition-all duration-700 ease-out motion-reduce:transition-none"
      style={{ maxHeight: phase === "out" ? 0 : 176, opacity: phase === "out" ? 0 : 1, marginBottom: phase === "out" ? 0 : 20 }}
    >
      <div className="relative overflow-hidden rounded-lg border bg-muted">
        {coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={coverUrl} alt="" className="h-28 w-full object-cover sm:h-36 lg:h-44" />
        ) : (
          <div className="h-24 w-full bg-primary-soft sm:h-28" />
        )}
        <div className="absolute inset-0 flex flex-col justify-end bg-linear-to-t from-black/65 via-black/20 to-transparent p-4">
          <p className="text-[15px] font-semibold text-white sm:text-lg">{greeting}</p>
          {subtitle ? <p className="text-[13px] text-white/85">{subtitle}</p> : null}
        </div>
      </div>
    </div>
  );
}
