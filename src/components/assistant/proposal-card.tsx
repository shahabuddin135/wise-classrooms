"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  Film,
  FolderOpen,
  Loader2,
  Megaphone,
  XCircle,
  type AppIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ToneIcon } from "@/components/ui/tone";
import { TONE } from "@/lib/ui/tones";
import { cn } from "@/lib/utils";

/**
 * A change the agent drafted, waiting for the teacher.
 *
 * Everything on it was written by the server when the change was prepared, so
 * the card says exactly what Approve will do: nothing more, nothing less. The
 * warnings (students get an email, the date is in the past) sit in their own
 * block, never in small print. One request is sent per decision, whatever the
 * number of clicks, and the answer replaces the buttons.
 */

export type ProposalCardData = {
  proposal_id: string;
  tool: string;
  kind: "assignment" | "class" | "announcement" | "resource" | "media" | "lesson" | "module";
  op: string;
  title: string;
  summary: string[];
  warnings: string[];
  notifies: "none" | "in_app" | "in_app_and_email";
  expires_at: number;
  /** Absent when the chat was restored from storage: an old card can be read, not approved. */
  token?: string;
  /** The full proposed text, for a rewrite judged by reading it. */
  details?: { label: string; text: string }[];
};

type ItemResult = { title: string; ok: boolean; message: string };

type Phase =
  | { state: "waiting" }
  | { state: "working"; decision: "approve" | "cancel" }
  | { state: "done"; message: string; links: { label: string; href: string }[]; results: ItemResult[] }
  | { state: "cancelled"; message: string }
  | { state: "failed"; message: string; results?: ItemResult[] }
  | { state: "closed"; message: string };

const ICON: Record<ProposalCardData["kind"], AppIcon> = {
  assignment: ClipboardList,
  class: CalendarClock,
  announcement: Megaphone,
  resource: FolderOpen,
  media: Film,
  lesson: BookOpen,
  module: BookOpen,
};

/** The line above the title says where the card stands, not only while it waits. */
const EYEBROW: Record<Phase["state"], string> = {
  waiting: "Waiting for you",
  working: "Waiting for you",
  done: "Done",
  cancelled: "Cancelled",
  failed: "Didn't go through",
  closed: "Closed",
};

function minutesLeft(expiresAt: number) {
  return Math.max(0, Math.ceil((expiresAt - Date.now()) / 60_000));
}

export function ProposalCard({ card }: { card: ProposalCardData }) {
  const [phase, setPhase] = useState<Phase>(() =>
    card.token ? { state: "waiting" } : { state: "closed", message: "This card is from earlier and can't be approved now. Ask the agent again if you still want it." }
  );
  const [left, setLeft] = useState<number | null>(null);
  const resultRef = useRef<HTMLParagraphElement>(null);
  const sent = useRef(false);

  // The time left is only known in the browser, so it appears after mount.
  useEffect(() => {
    if (phase.state !== "waiting") return;
    const tick = () => {
      const m = minutesLeft(card.expires_at);
      setLeft(m);
      if (m === 0) setPhase({ state: "closed", message: "This card has expired. Ask the agent again if you still want it." });
    };
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, [card.expires_at, phase.state]);

  useEffect(() => {
    if (phase.state === "done" || phase.state === "failed" || phase.state === "cancelled") resultRef.current?.focus();
  }, [phase.state]);

  async function decide(decision: "approve" | "cancel") {
    if (sent.current || !card.token) return;
    sent.current = true;
    setPhase({ state: "working", decision });
    try {
      const res = await fetch("/api/assistant/actions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: card.token, decision }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        outcome?: string;
        message?: string;
        links?: { label: string; href: string }[] | null;
        results?: ItemResult[] | null;
      };
      const message = body.message ?? "Something went wrong.";
      if (res.ok && body.outcome === "done") setPhase({ state: "done", message, links: body.links ?? [], results: body.results ?? [] });
      else if (res.ok && body.outcome === "cancelled") setPhase({ state: "cancelled", message });
      else if (res.status === 409 || res.status === 410) setPhase({ state: "closed", message });
      else setPhase({ state: "failed", message, results: body.results ?? undefined });
    } catch {
      setPhase({ state: "failed", message: "Couldn't reach the classroom. Check your connection, then look at the page before trying again." });
    }
  }

  // A call to act, whatever it changes, so it wears the brand.
  const tone = TONE.brand;
  const busy = phase.state === "working";
  const open = phase.state === "waiting" || phase.state === "working";

  return (
    <section
      aria-label={`Proposed change: ${card.title}`}
      className={cn(tone, "w-full max-w-xl overflow-hidden rounded-lg border border-tone-line bg-card shadow-xs")}
    >
      <header className="flex items-start gap-2.5 border-b px-3.5 py-2.5">
        <ToneIcon icon={ICON[card.kind]} tone={tone} size="sm" />
        <div className="min-w-0 flex-1">
          <p className={cn("text-[11px] font-semibold uppercase tracking-wider", open ? "text-tone" : "text-muted-foreground")}>{EYEBROW[phase.state]}</p>
          <h3 className="text-[14px] leading-snug font-semibold break-words">{card.title}</h3>
        </div>
        {phase.state === "waiting" && left !== null ? (
          <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground">
            <Clock className="size-3.5" aria-hidden /> {left} min
          </span>
        ) : null}
      </header>

      <div className="space-y-2.5 px-3.5 py-3">
        <ul className="space-y-1 text-[13px]">
          {card.summary.map((line, i) => (
            <li key={i} className="break-words">
              {line}
            </li>
          ))}
        </ul>

        {card.details?.length ? (
          <div className="space-y-1.5">
            {card.details.map((d) => (
              <details key={d.label} className="group rounded-md border bg-muted/30">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 px-3 text-[13px] font-medium text-tone sm:min-h-9 [&::-webkit-details-marker]:hidden">
                  <ChevronRight className="size-3.5 shrink-0 transition-transform group-open:rotate-90" aria-hidden />
                  Read the full {d.label.toLowerCase()}
                  <span className="ml-auto text-[11px] font-normal text-muted-foreground">{d.text.length.toLocaleString()} characters</span>
                </summary>
                <pre dir="auto" className="scroll-slim max-h-80 overflow-y-auto border-t px-3 py-2 font-sans text-[13px] leading-relaxed break-words whitespace-pre-wrap">
                  {d.text}
                </pre>
              </details>
            ))}
          </div>
        ) : null}

        {card.warnings.length > 0 ? (
          <div role="note" className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-[13px]">
            <ul className="space-y-1">
              {card.warnings.map((w, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden />
                  <span className="break-words">{w}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div aria-live="polite">
          {phase.state === "waiting" || phase.state === "working" ? (
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <Button variant="outline" className="min-h-11 sm:min-h-9" disabled={busy} onClick={() => decide("cancel")}>
                {busy && phase.decision === "cancel" ? <Loader2 className="animate-spin" aria-hidden /> : null}
                Cancel
              </Button>
              <Button className="min-h-11 sm:min-h-9" disabled={busy} onClick={() => decide("approve")}>
                {busy && phase.decision === "approve" ? <Loader2 className="animate-spin" aria-hidden /> : <CheckCircle2 aria-hidden />}
                Approve
              </Button>
            </div>
          ) : (
            <div className="space-y-2 pt-1">
              <p
                ref={resultRef}
                tabIndex={-1}
                className={cn(
                  "flex items-start gap-1.5 text-[13px] font-medium outline-none",
                  phase.state === "done" && "text-success",
                  phase.state === "failed" && "text-danger",
                  (phase.state === "cancelled" || phase.state === "closed") && "text-muted-foreground"
                )}
              >
                {phase.state === "done" ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
                ) : phase.state === "failed" ? (
                  <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
                ) : null}
                <span className="break-words">{phase.message}</span>
              </p>
              {(phase.state === "done" || phase.state === "failed") && phase.results && phase.results.length > 1 ? (
                <ul aria-label="Each item" className="scroll-slim max-h-56 divide-y overflow-y-auto rounded-md border text-[13px]">
                  {phase.results.map((r, i) => (
                    <li key={i} className="flex items-start gap-2 px-3 py-1.5">
                      {r.ok ? (
                        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" aria-label="Done" />
                      ) : (
                        <XCircle className="mt-0.5 size-3.5 shrink-0 text-danger" aria-label="Not done" />
                      )}
                      <span className="min-w-0 break-words">
                        <span className="font-medium">{r.title}</span>
                        {r.ok ? null : <span className="block text-muted-foreground">{r.message}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {phase.state === "done" && phase.links.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {phase.links.map((l) => (
                    <Button key={l.href} asChild variant="outline" size="sm">
                      <Link href={l.href}>
                        {l.label} <ArrowRight aria-hidden />
                      </Link>
                    </Button>
                  ))}
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
