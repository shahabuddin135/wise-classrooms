"use client";

import { useState, useTransition } from "react";
import {
  BellRing,
  BellOff,
  Copy,
  Check,
  ExternalLink,
  Smartphone,
  Send,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { toast } from "@/components/ui/toast";
import {
  disablePushAction,
  enablePushAction,
  rotatePushTopicAction,
  sendTestPushAction,
  updatePushPrefsAction,
} from "@/lib/actions/push";
import type { PushChannelView } from "@/lib/data/push";
import {
  NOTIFICATION_CATALOG,
  NOTIFICATION_GROUPS,
  type NotificationGroup,
} from "@/lib/notifications/catalog";
import type { NotificationType } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

/**
 * Push notification setup.
 *
 * Delivery runs through ntfy: the person installs the free ntfy app once,
 * subscribes to a private address we generate for them, and from then on gets a
 * real phone notification for anything they haven't muted — even with Wise
 * Classrooms closed.
 *
 * The subscribe link is treated as a secret throughout: it is only ever rendered
 * for its owner, it is never put in a URL the browser might leak in a referrer,
 * and rotating it is a one-tap action right next to it.
 */

const ALL_TYPES = Object.keys(NOTIFICATION_CATALOG) as NotificationType[];

function typesInGroup(group: NotificationGroup): NotificationType[] {
  return ALL_TYPES.filter((t) => NOTIFICATION_CATALOG[t].group === group);
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          toast("Couldn't copy — select the link and copy it manually.", "error");
        }
      }}
    >
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      {copied ? "Copied" : "Copy"}
    </Button>
  );
}

export function PushSettings({ channel }: { channel: PushChannelView }) {
  const [state, setState] = useState(channel);
  const [pending, start] = useTransition();
  const [showMore, setShowMore] = useState(false);

  const mutedGroups = new Set(
    NOTIFICATION_GROUPS.filter((g) =>
      typesInGroup(g.id).every((t) => state.mutedTypes.includes(t))
    ).map((g) => g.id)
  );

  function enable() {
    start(async () => {
      const res = await enablePushAction();
      if (!res.ok) {
        toast(res.message, "error");
        return;
      }
      setState((s) => ({
        ...s,
        exists: true,
        enabled: true,
        subscribeUrl: res.data.subscribeUrl,
        deepLink: res.data.deepLink,
        topic: res.data.topic,
      }));
      toast("Push is on — now subscribe on your phone.", "success");
    });
  }

  function disable() {
    start(async () => {
      const res = await disablePushAction();
      if (!res.ok) {
        toast(res.message, "error");
        return;
      }
      setState((s) => ({ ...s, enabled: false }));
      toast("Push notifications turned off.", "info");
    });
  }

  function rotate() {
    if (!confirm("Create a new address? You'll need to re-subscribe on your phone.")) return;
    start(async () => {
      const res = await rotatePushTopicAction();
      if (!res.ok) {
        toast(res.message, "error");
        return;
      }
      setState((s) => ({
        ...s,
        enabled: true,
        verified: false,
        subscribeUrl: res.data.subscribeUrl,
        deepLink: res.data.deepLink,
        topic: res.data.topic,
      }));
      toast("New address created. Subscribe to it on your phone.", "success");
    });
  }

  function test() {
    start(async () => {
      const res = await sendTestPushAction();
      if (!res.ok) {
        toast(res.message, "error");
        return;
      }
      if (res.data.delivered) {
        setState((s) => ({ ...s, verified: true }));
        toast("Sent. Check your phone.", "success");
      } else {
        toast("Couldn't reach the notification service. Try again in a minute.", "error");
      }
    });
  }

  function toggleGroup(group: NotificationGroup) {
    const groupTypes = typesInGroup(group);
    const currentlyMuted = mutedGroups.has(group);
    const next = currentlyMuted
      ? state.mutedTypes.filter((t) => !groupTypes.includes(t))
      : Array.from(new Set([...state.mutedTypes, ...groupTypes]));
    setState((s) => ({ ...s, mutedTypes: next }));
    start(async () => {
      const res = await updatePushPrefsAction({ muted_types: next });
      if (!res.ok) {
        toast(res.message, "error");
        setState((s) => ({ ...s, mutedTypes: state.mutedTypes })); // roll back
      }
    });
  }

  // ---- Not configured on this deployment --------------------------------
  if (!state.available) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Phone notifications</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Phone notifications aren&apos;t switched on for this server yet. You&apos;ll still see
            everything in the bell at the top of the page.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <BellRing className="h-5 w-5 text-primary" aria-hidden />
            Phone notifications
          </CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            Get a real notification when a class starts, work is set, or your submission
            is reviewed — even when the app is closed.
          </p>
        </div>
        {state.enabled ? (
          <Chip tone={state.verified ? "success" : "warning"}>
            {state.verified ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden /> Working
              </>
            ) : (
              <>
                <Smartphone className="h-3.5 w-3.5" aria-hidden /> Finish setup
              </>
            )}
          </Chip>
        ) : (
          <Chip tone="neutral">
            <BellOff className="h-3.5 w-3.5" aria-hidden /> Off
          </Chip>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {!state.enabled || !state.subscribeUrl ? (
          <>
            <Button onClick={enable} disabled={pending} className="w-full sm:w-auto">
              <BellRing className="h-4 w-4" />
              {pending ? "Setting up…" : "Turn on phone notifications"}
            </Button>
            <p className="text-xs text-muted-foreground">
              Uses <span className="font-medium">ntfy</span>, a free open-source notification
              app. No account needed.
            </p>
          </>
        ) : (
          <>
            {/* ---- Step-by-step setup ---- */}
            <ol className="space-y-3">
              <Step n={1} title="Install the ntfy app (once)">
                <div className="flex flex-wrap gap-2">
                  <a
                    href="https://play.google.com/store/apps/details?id=io.heckel.ntfy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-input bg-card px-3.5 text-xs font-semibold hover:bg-muted"
                  >
                    Android <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                  <a
                    href="https://apps.apple.com/us/app/ntfy/id1625396347"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-input bg-card px-3.5 text-xs font-semibold hover:bg-muted"
                  >
                    iPhone <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                </div>
              </Step>

              <Step n={2} title="Open your private notification address">
                <p className="mb-2 text-xs text-muted-foreground">
                  Open this on your phone and tap Subscribe. Keep it private — anyone with
                  this link can read your notifications.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={state.subscribeUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-bold text-primary-foreground shadow-elev1"
                  >
                    Open <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                  <CopyButton value={state.subscribeUrl} />
                  <Button size="sm" variant="ghost" onClick={rotate} disabled={pending}>
                    <RefreshCw className="h-4 w-4" /> New address
                  </Button>
                </div>
                <code className="mt-2 block overflow-x-auto whitespace-nowrap rounded-lg bg-muted px-2.5 py-1.5 text-[11px] text-muted-foreground">
                  {state.subscribeUrl}
                </code>
              </Step>

              <Step n={3} title="Check it works">
                <Button size="sm" variant="tonal" onClick={test} disabled={pending}>
                  <Send className="h-4 w-4" /> {pending ? "Sending…" : "Send a test notification"}
                </Button>
              </Step>
            </ol>

            {/* ---- What to send ---- */}
            <div className="border-t pt-4">
              <button
                type="button"
                onClick={() => setShowMore((v) => !v)}
                aria-expanded={showMore}
                className="text-sm font-semibold text-primary hover:underline"
              >
                {showMore ? "Hide" : "Choose"} what gets sent to your phone
              </button>

              {showMore ? (
                <ul className="mt-3 space-y-2">
                  {NOTIFICATION_GROUPS.map((group) => {
                    const on = !mutedGroups.has(group.id);
                    return (
                      <li key={group.id}>
                        <label className="flex cursor-pointer items-start gap-3 rounded-xl border p-3">
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() => toggleGroup(group.id)}
                            disabled={pending}
                            className="mt-0.5 h-4 w-4 shrink-0 rounded"
                          />
                          <span className="min-w-0">
                            <span className="block text-sm font-medium">{group.label}</span>
                            <span className="block text-xs text-muted-foreground">
                              {group.description}
                            </span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden />
                Notifications only say what changed — never feedback, marks, or names.
              </p>
              <Button size="sm" variant="ghost" onClick={disable} disabled={pending}>
                <BellOff className="h-4 w-4" /> Turn off
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Step({
  n,
  title,
  children,
}: {
  n: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden
        className={cn(
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary"
        )}
      >
        {n}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{title}</p>
        <div className="mt-1.5">{children}</div>
      </div>
    </li>
  );
}
