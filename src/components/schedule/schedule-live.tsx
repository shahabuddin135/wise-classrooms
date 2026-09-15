"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * Keeps every class surface current without a reload.
 *
 * Listens for changes to this classroom's classes over Supabase Realtime (the
 * table's RLS decides what each subscriber may see) and re-fetches the page
 * when one arrives, so a countdown re-targets the moment a teacher moves or
 * cancels a class. Changes are batched briefly, since a series edit arrives as
 * many rows at once. A tab that was hidden for a while also refreshes when it
 * comes back, which covers dropped connections and sleeping laptops.
 *
 * Needs class_sessions in the supabase_realtime publication (migration 0023);
 * without it the subscription simply never fires and the focus refresh remains.
 */
export function ScheduleLive({ portalId }: { portalId: string }) {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 800);
    };

    const channel = supabase
      .channel(`class-sessions-${portalId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "class_sessions", filter: `portal_id=eq.${portalId}` },
        refresh
      )
      .subscribe();

    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > 60_000) refresh();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      void supabase.removeChannel(channel);
    };
  }, [portalId, router]);

  return null;
}
