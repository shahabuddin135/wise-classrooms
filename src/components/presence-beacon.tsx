"use client";

import { useEffect } from "react";
import { heartbeatAction } from "@/lib/actions/presence";

const INTERVAL_MS = 60_000;

/** Invisible: pings presence on mount and every 60s while the tab is visible. */
export function PresenceBeacon() {
  useEffect(() => {
    const ping = () => {
      if (typeof document === "undefined" || !document.hidden) void heartbeatAction();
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
