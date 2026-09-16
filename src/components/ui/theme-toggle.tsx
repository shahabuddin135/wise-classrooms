"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * Light / dark / system, as a three-way segmented control rather than a single
 * flipping icon — a lone sun/moon button never tells you whether you're on a
 * fixed theme or just following the OS, and "why did it change at sunset?" is a
 * confusing bug report to receive.
 *
 * `system` is stored as the absence of a key so the inline script in layout.tsx
 * can resolve it with one `matchMedia` check before first paint.
 */

type Theme = "light" | "dark" | "system";

const OPTIONS: { id: Theme; label: string; Icon: typeof Sun }[] = [
  { id: "light", label: "Light", Icon: Sun },
  { id: "dark", label: "Dark", Icon: Moon },
  { id: "system", label: "System", Icon: Monitor },
];

function apply(theme: Theme) {
  const dark =
    theme === "dark" ||
    (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function ThemeToggle({ className }: { className?: string }) {
  // `null` until mounted: the server can't know the stored choice, and rendering
  // a guess would flash the wrong option as selected.
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    let stored: Theme = "system";
    try {
      const raw = localStorage.getItem("wp-theme");
      if (raw === "light" || raw === "dark") stored = raw;
    } catch {
      /* storage blocked — system is a fine default */
    }
    setTheme(stored);

    // Follow the OS live while on `system`.
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (stored === "system") apply("system");
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  function choose(next: Theme) {
    setTheme(next);
    apply(next);
    try {
      if (next === "system") localStorage.removeItem("wp-theme");
      else localStorage.setItem("wp-theme", next);
    } catch {
      /* ignore */
    }
  }

  return (
    <div
      role="radiogroup"
      aria-label="Colour theme"
      className={cn("inline-flex items-center gap-0.5 rounded-md border bg-muted/60 p-0.5", className)}
    >
      {OPTIONS.map(({ id, label, Icon }) => {
        const active = theme === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            onClick={() => choose(id)}
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded transition-colors",
              active
                ? "bg-card text-foreground shadow-elev1"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden />
          </button>
        );
      })}
    </div>
  );
}
