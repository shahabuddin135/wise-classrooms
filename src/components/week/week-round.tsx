"use client";

import { useEffect, useState, useTransition } from "react";
import { AlertTriangle, CheckCircle2, Copy, Link2, Pencil, WhatsApp } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ToneBadge } from "@/components/ui/tone";
import { toast } from "@/components/ui/toast";
import { RelativeTime } from "@/components/ui/local-time";
import { createFamilyLinkAction, revokeFamilyLinkAction, saveWeeklyNoteAction } from "@/lib/actions/week";
import { whatsappLink } from "@/lib/fees/whatsapp";
import { TONE } from "@/lib/ui/tones";
import { cn } from "@/lib/utils";
import type { Triage } from "@/lib/week/triage";

export type RoundCard = {
  userId: string;
  name: string;
  isGuest: boolean;
  triage: Triage;
  /** "Classes 2 of 3 · Work 1 of 2 · ..." worked out on the server. */
  numbers: string;
  draft: string;
  saved: { status: "sent" | "skipped"; channel: string | null; body: string; updatedAt: string } | null;
  link: { url: string | null; createdAt: string; lastOpenedAt: string | null } | null;
  /** The facts the note was drafted from, kept with what was sent. */
  signals: Record<string, unknown>;
};

const LEVEL: Record<Triage["level"], { label: string; tone: string }> = {
  "needs-you": { label: "Needs you", tone: TONE.danger },
  watch: { label: "Keep an eye", tone: TONE.warning },
  fine: { label: "Doing well", tone: TONE.success },
};

/**
 * One student in the weekly round (P20): why they're where they are in the
 * list, the note the classroom drafted, and the three things a teacher does
 * with it. Sending opens the teacher's own WhatsApp with the note filled in
 * and records that it went; nothing is sent by the app.
 */
export function RoundStudent({ portalId, weekStart, card }: { portalId: string; weekStart: string; card: RoundCard }) {
  const [text, setText] = useState(card.saved?.status === "sent" ? card.saved.body : card.draft);
  const [touched, setTouched] = useState(false);
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(card.saved);
  const [link, setLink] = useState(card.link);

  // A new draft arrives when a family link is made; take it unless the teacher has edited the note.
  useEffect(() => {
    if (!touched && saved?.status !== "sent") setText(card.draft);
  }, [card.draft, touched, saved?.status]);

  const record = (status: "sent" | "skipped", channel: "whatsapp" | "copied" | null) =>
    start(async () => {
      const res = await saveWeeklyNoteAction(portalId, { user_id: card.userId, week_start: weekStart, body: text, status, channel, signals: card.signals });
      if (res.ok) {
        setSaved({ status, channel, body: text, updatedAt: new Date().toISOString() });
        if (status === "skipped") toast(`Skipped ${card.name.split(" ")[0]} this week`, "info");
      } else toast(res.message, "error");
    });

  const copy = async (value: string, then?: () => void) => {
    try {
      await navigator.clipboard.writeText(value);
      toast("Copied", "success");
      then?.();
    } catch {
      toast("Couldn't copy. Select the text and copy it instead.", "error");
    }
  };

  const makeLink = () =>
    start(async () => {
      const res = await createFamilyLinkAction(portalId, card.userId);
      if (res.ok) {
        setLink({ url: res.data.url, createdAt: new Date().toISOString(), lastOpenedAt: null });
        toast("Family link made. It's in the note now.", "success");
      } else toast(res.message, "error");
    });

  const turnOff = () =>
    start(async () => {
      const res = await revokeFamilyLinkAction(portalId, card.userId);
      if (res.ok) {
        setLink(null);
        toast("The family link no longer works", "success");
      } else toast(res.message, "error");
    });

  const level = LEVEL[card.triage.level];
  const sent = saved?.status === "sent";

  return (
    <li className="space-y-3 px-4 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold">{card.name}</h3>
        <ToneBadge tone={level.tone} solid={card.triage.level === "needs-you"}>
          {level.label}
        </ToneBadge>
        {card.isGuest ? (
          <ToneBadge tone="tone-warning" title="Using a guest account.">
            Guest
          </ToneBadge>
        ) : null}
        {sent ? (
          <ToneBadge tone={TONE.success} icon={CheckCircle2}>
            Sent <RelativeTime iso={saved!.updatedAt} />
          </ToneBadge>
        ) : saved?.status === "skipped" ? (
          <ToneBadge tone={TONE.neutral}>Skipped this week</ToneBadge>
        ) : null}
      </div>

      {card.triage.concerns.length || card.triage.good.length ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
          {card.triage.concerns.map((c) => (
            <li key={c.key} className="inline-flex items-center gap-1.5 text-foreground">
              <AlertTriangle className="size-3.5 shrink-0 text-warning" aria-hidden />
              {c.text}
            </li>
          ))}
          {card.triage.good.map((g) => (
            <li key={g.key} className="inline-flex items-center gap-1.5 text-muted-foreground">
              <CheckCircle2 className="size-3.5 shrink-0 text-success" aria-hidden />
              {g.text}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-[12px] text-muted-foreground">{card.numbers}</p>

      {editing ? (
        <div>
          <label htmlFor={`note-${card.userId}`} className="sr-only">
            Note to {card.name}&apos;s family
          </label>
          <Textarea
            id={`note-${card.userId}`}
            rows={8}
            maxLength={2000}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setTouched(true);
            }}
          />
          <p className="mt-1 text-right text-[11px] text-muted-foreground">{text.length} / 2000</p>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="block w-full rounded-md border bg-muted/30 px-3 py-2 text-left text-[13px] whitespace-pre-line text-foreground transition-colors hover:bg-muted/60"
          aria-label={`Edit the note to ${card.name}'s family`}
        >
          <span className="line-clamp-4">{text}</span>
        </button>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button asChild size="sm" className={cn(pending && "pointer-events-none opacity-60")}>
          <a
            href={whatsappLink(text)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => record("sent", "whatsapp")}
            aria-label={`${sent ? "Send again" : "Send"} on WhatsApp to ${card.name}'s family`}
          >
            <WhatsApp aria-hidden /> {sent ? "Send again" : "Send on WhatsApp"}
          </a>
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => copy(text, () => record("sent", "copied"))}>
          <Copy aria-hidden /> Copy
        </Button>
        {!editing ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(true)}>
            <Pencil aria-hidden /> Edit
          </Button>
        ) : null}
        {!sent && saved?.status !== "skipped" ? (
          <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => record("skipped", null)}>
            Skip this week
          </Button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
        <Link2 className="size-3.5 shrink-0" aria-hidden />
        {link?.url ? (
          <>
            <span>
              Family link{link.lastOpenedAt ? <> opened <RelativeTime iso={link.lastOpenedAt} /></> : ", not opened yet"}
            </span>
            <Button type="button" variant="ghost" size="xs" onClick={() => copy(link.url!)}>
              Copy link
            </Button>
            <Button type="button" variant="ghost" size="xs" disabled={pending} onClick={turnOff}>
              Turn off
            </Button>
          </>
        ) : link ? (
          <>
            <span>This family link needs renewing.</span>
            <Button type="button" variant="ghost" size="xs" disabled={pending} onClick={makeLink}>
              New link
            </Button>
          </>
        ) : (
          <>
            <span>No family link yet.</span>
            <Button type="button" variant="ghost" size="xs" disabled={pending} onClick={makeLink}>
              Make one
            </Button>
          </>
        )}
      </div>
    </li>
  );
}
