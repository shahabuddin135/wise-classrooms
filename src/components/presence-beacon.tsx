"use client";

import { useEffect } from "react";

const INTERVAL_MS = 60_000;

/**
 * Invisible: pings presence on mount and every 60s while the tab is visible.
 * Uses a route handler rather than a server action so it never queues ahead of
 * the user's own actions (see app/api/presence/route.ts).
 */
export function PresenceBeacon() {
  useEffect(() => {
    const ping = () => {
      if (document.hidden) return;
      // keepalive lets the ping finish even if the user is navigating away.
      void fetch("/api/presence", { method: "POST", keepalive: true }).catch(() => {});
    };
    ping();
    const timer = setInterval(ping, INTERVAL_MS);
    const onVisible = () => {
      if (!document.hidden) ping();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return null;
}
