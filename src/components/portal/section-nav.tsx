"use client";

import { useEffect, useState } from "react";
import { Home, Megaphone, ListChecks, FolderOpen, Image as ImageIcon, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { id: "home", label: "Home", Icon: Home },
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

  return (
    <nav
      aria-label="Sections"
      className={cn(
        vertical
          ? "flex flex-col gap-1"
          : "sticky top-14 z-30 -mx-4 mb-6 border-b border-border/60 bg-background/85 px-4 py-2 backdrop-blur-md sm:-mx-6 sm:px-6"
      )}
    >
      <ul className={cn(vertical ? "flex flex-col gap-1" : "flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden")}>
        {SECTIONS.map(({ id, label, Icon }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={active === id ? "true" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
                vertical && "w-full",
                active === id
                  ? "bg-primary-soft text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
