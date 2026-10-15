"use client";

import { useEffect, useState } from "react";
import { Users } from "@/components/icons";
import { TONE } from "@/lib/ui/tones";
import { cn } from "@/lib/utils";
import type { PortalPresence, PresencePerson } from "@/lib/data/presence";

/**
 * Who else is in the classroom right now.
 *
 * Rendered on the server with the page so it is never empty on arrival, then
 * refreshed on its own every half-minute: "online now" that is ten minutes old
 * is worse than not showing it. Nobody's name appears that the viewer could not
 * already see on the members list, and students are named by the classroom's
 * privacy mode (D15).
 */
export function OnlineNow({ slug, initial, className }: { slug: string; initial: PortalPresence; className?: string }) {
  const [presence, setPresence] = useState(initial);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      // A tab in the background is not watching the strip; skip the request.
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch(`/api/presence?slug=${encodeURIComponent(slug)}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as PortalPresence;
        if (alive && Array.isArray(data.online)) setPresence(data);
      } catch {
        // Keep showing the last good answer.
      }
    };
    const id = setInterval(load, 30_000);
    document.addEventListener("visibilitychange", load);
    return () => {
      alive = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", load);
    };
  }, [slug]);

  const others = presence.online.filter((p) => !p.isYou);
  const shown = others.slice(0, 7);
  const teacher = others.find((p) => p.isTeacher);

  return (
    <div className={cn(TONE.success, "flex items-center gap-3", className)}>
      {others.length === 0 ? (
        <>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Users className="size-4" aria-hidden />
          </span>
          <p className="text-[13px] text-muted-foreground">
            Nobody else is here right now. {presence.total} in the class.
          </p>
        </>
      ) : (
        <>
          <ul className="flex shrink-0 -space-x-2" aria-label={`Online now: ${others.map((p) => p.name).join(", ")}`}>
            {shown.map((p) => (
              <li key={p.userId}>
                <Avatar person={p} />
              </li>
            ))}
            {others.length > shown.length ? (
              <li className="relative flex size-8 items-center justify-center rounded-full border-2 border-card bg-muted text-[11px] font-semibold text-muted-foreground">
                +{others.length - shown.length}
              </li>
            ) : null}
          </ul>
          <p className="min-w-0 text-[13px]">
            <span className="font-medium text-tone">
              {others.length} online
              <span className="text-muted-foreground"> of {presence.total}</span>
            </span>
            <span className="block truncate text-[12px] text-muted-foreground">
              {teacher ? `${teacher.name} is here · ` : ""}
              {shown
                .filter((p) => !p.isTeacher)
                .map((p) => p.name)
                .join(", ") || "just teachers so far"}
            </span>
          </p>
        </>
      )}
    </div>
  );
}

function Avatar({ person }: { person: PresencePerson }) {
  return (
    <span
      title={person.name}
      className={cn(
        "relative flex size-8 items-center justify-center overflow-hidden rounded-full border-2 border-card text-[11px] font-semibold",
        person.isTeacher ? "bg-tone-fill text-tone-on-fill" : "bg-muted text-foreground/80"
      )}
    >
      {person.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={person.avatarUrl} alt="" className="size-full object-cover" />
      ) : (
        person.name.slice(0, 1).toUpperCase()
      )}
    </span>
  );
}
