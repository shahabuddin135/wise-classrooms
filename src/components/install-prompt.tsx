"use client";

import { useEffect, useState } from "react";
import { Download, X, Share, Plus } from "@/components/icons";
import { BRAND } from "@/lib/brand";

/**
 * "Add Wise Classroom to your phone."
 *
 * Installing matters here for a concrete reason, not as a nice-to-have: an
 * installed app gets a home-screen icon, an unread badge on that icon, and a
 * standalone window — which is what makes the notification flow feel like an app
 * rather than a bookmark.
 *
 * Two paths, because the platforms differ:
 *   * Chrome/Edge/Android fire `beforeinstallprompt`, so we can offer a real
 *     one-tap install button.
 *   * iOS Safari has no such event — installing is Share → Add to Home Screen —
 *     so we show those instructions instead of a button that can't work.
 *
 * Dismissal is remembered. Nagging someone who already said no is a dark
 * pattern, and this is a classroom tool for children.
 */

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "wp-install-dismissed";
/** Ask again no sooner than this after a dismissal. */
const SNOOZE_DAYS = 30;

function snoozed(): boolean {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
    return Number.isFinite(at) && Date.now() - at < SNOOZE_DAYS * 86_400_000;
  } catch {
    return false;
  }
}

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    // iOS reports installation through a non-standard navigator flag.
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIosSafari(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua);
  const webkit = /WebKit/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  return ios && webkit;
}

export function InstallPrompt() {
  const [event, setEvent] = useState<InstallPromptEvent | null>(null);
  const [showIos, setShowIos] = useState(false);

  useEffect(() => {
    if (isStandalone() || snoozed()) return;

    const onPrompt = (e: Event) => {
      // Keep the browser's own mini-infobar from firing so we can place the
      // offer where it makes sense instead of over the content.
      e.preventDefault();
      setEvent(e as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);

    // iOS never fires the event, so offer the manual route after a moment —
    // long enough that it doesn't land on top of a page still rendering.
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (isIosSafari()) timer = setTimeout(() => setShowIos(true), 4000);

    const onInstalled = () => {
      setEvent(null);
      setShowIos(false);
    };
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      if (timer) clearTimeout(timer);
    };
  }, []);

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* storage blocked — dismissing for this visit is still fine */
    }
    setEvent(null);
    setShowIos(false);
  }

  async function install() {
    if (!event) return;
    await event.prompt();
    await event.userChoice;
    setEvent(null);
  }

  if (!event && !showIos) return null;

  return (
    <div
      role="complementary"
      aria-label={`Install ${BRAND.name}`}
      className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md animate-fade-up rounded-2xl border bg-card p-3.5 shadow-elev2 sm:inset-x-auto sm:right-4"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"
        >
          <Download className="h-5 w-5" />
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">Add to your home screen</p>
          {event ? (
            <>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Open your class in one tap and get notifications on your phone.
              </p>
              <button
                type="button"
                onClick={install}
                className="mt-2.5 inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-bold text-primary-foreground shadow-elev1 active:scale-95"
              >
                <Download className="h-3.5 w-3.5" aria-hidden /> Install
              </button>
            </>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">
              Tap{" "}
              <Share className="inline h-3.5 w-3.5 align-text-bottom" aria-label="Share" /> Share,
              then <Plus className="inline h-3.5 w-3.5 align-text-bottom" aria-hidden /> Add to Home
              Screen.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={dismiss}
          aria-label="Not now"
          className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
