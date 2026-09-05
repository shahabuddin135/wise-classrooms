"use client";

import { useEffect, useRef, useState } from "react";
import {
  Home,
  CalendarRange,
  Megaphone,
  ListChecks,
  FolderOpen,
  Image as ImageIcon,
  Trophy,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { id: "home", label: "Home", Icon: Home },
  { id: "classes", label: "Classes", Icon: CalendarRange },
  { id: "announcements", label: "Announcements", Icon: Megaphone },
  { id: "assignments", label: "Assignments", Icon: ListChecks },
  { id: "resources", label: "Resources", Icon: FolderOpen },
  { id: "media", label: "Media", Icon: ImageIcon },
  { id: "leaderboard", label: "Leaderboard", Icon: Trophy },
];

function useScrollSpy() {
  const [active, setActive] = useState("home");
  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => el !== null
    );
    if (els.length === 0) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: [0, 0.5, 1] }
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);
  return active;
}

/** Sticky section navigator. Horizontal scroller on mobile, vertical on desktop. */
export function SectionNav({ orientation = "horizontal" }: { orientation?: "horizontal" | "vertical" }) {
  const active = useScrollSpy();
  const vertical = orientation === "vertical";
  const scrollerRef = useRef<HTMLUListElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    if (vertical) return;
    const scroller = scrollerRef.current;
    if (!scroller) return;

    const updateEdges = () => {
      setCanScrollLeft(scroller.scrollLeft > 4);
      setCanScrollRight(
        scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 4
      );
    };
    updateEdges();
    scroller.addEventListener("scroll", updateEdges, { passive: true });
    const resizeObserver = new ResizeObserver(updateEdges);
    resizeObserver.observe(scroller);
    return () => {
      scroller.removeEventListener("scroll", updateEdges);
      resizeObserver.disconnect();
    };
  }, [vertical]);

  useEffect(() => {
    if (vertical) return;
    const scroller = scrollerRef.current;
    const activeLink = scroller?.querySelector<HTMLAnchorElement>(
      `a[href="#${active}"]`
    );
    if (!scroller || !activeLink) return;
    scroller.scrollTo({
      left: activeLink.offsetLeft - (scroller.clientWidth - activeLink.clientWidth) / 2,
      behavior: "smooth",
    });
  }, [active, vertical]);

  function scrollNav(direction: -1 | 1) {
    scrollerRef.current?.scrollBy({
      left: direction * Math.max(180, scrollerRef.current.clientWidth * 0.65),
      behavior: "smooth",
    });
  }

  return (
    <nav
      aria-label="Sections"
      className={cn(
        vertical
          ? "flex flex-col gap-1"
          : "sticky top-14 z-30 -mx-4 mb-6 border-b border-border/60 bg-background/85 px-4 py-2 backdrop-blur-md sm:-mx-6 sm:px-6"
      )}
    >
      <div className={cn(!vertical && "relative")}>
        {!vertical && canScrollLeft ? (
          <div className="pointer-events-none absolute inset-y-0 left-0 z-20 flex w-14 items-center bg-gradient-to-r from-background via-background/95 to-transparent pl-0.5">
            <button
              type="button"
              onClick={() => scrollNav(-1)}
              aria-label="Show previous sections"
              aria-controls="mobile-section-links"
              className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full border bg-white text-foreground shadow-elev1 transition-transform active:scale-95"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden />
            </button>
          </div>
        ) : null}

        <ul
          ref={scrollerRef}
          id={vertical ? undefined : "mobile-section-links"}
          className={cn(
            vertical
              ? "flex flex-col gap-1"
              : "flex snap-x snap-mandatory gap-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          )}
        >
          {SECTIONS.map(({ id, label, Icon }) => {
            const isActive = active === id;
            return (
              <li key={id} className={cn(!vertical && "snap-start")}>
                <a
                  href={`#${id}`}
                  aria-current={isActive ? "true" : undefined}
                  className={cn(
                    "relative flex items-center gap-2.5 text-sm font-medium transition-colors",
                    vertical
                      ? "w-full rounded-xl px-3 py-2.5"
                      : "shrink-0 rounded-full px-3.5 py-2",
                    isActive
                      ? "bg-primary-soft text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {vertical && isActive ? (
                    <span
                      aria-hidden
                      className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary"
                    />
                  ) : null}
                  <Icon className="h-4 w-4 shrink-0" aria-hidden />
                  {label}
                </a>
              </li>
            );
          })}
        </ul>

        {!vertical && canScrollRight ? (
          <div className="pointer-events-none absolute inset-y-0 right-0 z-20 flex w-16 items-center justify-end bg-gradient-to-l from-background via-background/95 to-transparent pr-0.5">
            <button
              type="button"
              onClick={() => scrollNav(1)}
              aria-label="Show more sections"
              aria-controls="mobile-section-links"
              className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full border bg-white text-foreground shadow-elev1 transition-transform active:scale-95"
            >
              <ChevronRight className="h-5 w-5" aria-hidden />
            </button>
          </div>
        ) : null}
      </div>
    </nav>
  );
}
