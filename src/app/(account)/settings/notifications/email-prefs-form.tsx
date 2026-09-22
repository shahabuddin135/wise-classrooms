"use client";

import { useState, useTransition } from "react";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { KindIcon } from "@/components/ui/tone";
import { updateEmailPrefsAction, type EmailPrefs } from "@/lib/actions/email-prefs";
import type { ContentKind } from "@/lib/ui/tones";
import type { NotificationType } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

/**
 * The groups, in the order they matter to a student. Each line says what
 * arrives and when, in the words a beginner would use, because "assignment
 * lifecycle events" tells nobody anything.
 *
 * Only types in EMAILABLE (src/lib/email/template.ts) belong here; the server
 * rejects anything else, so the two lists cannot drift apart silently.
 */
const GROUPS: {
  id: string;
  label: string;
  description: string;
  tone: string;
  kind: ContentKind;
  types: { type: NotificationType; label: string; hint: string }[];
}[] = [
  {
    id: "work",
    label: "Assignments",
    description: "Work you have been set",
    tone: "tone-neutral",
    kind: "assignment",
    types: [
      { type: "new_assignment", label: "New work set", hint: "Your teacher adds an assignment to the class." },
      { type: "assignment_updated", label: "An assignment changed", hint: "The task or the due date was edited after it was set." },
      { type: "due_soon", label: "Due soon", hint: "A reminder before the deadline passes." },
    ],
  },
  {
    id: "review",
    label: "Your work and feedback",
    description: "What happens after you hand in",
    tone: "tone-neutral",
    kind: "quiz",
    types: [
      { type: "submission_approved", label: "Work approved", hint: "Your teacher accepted what you handed in." },
      { type: "changes_requested", label: "Changes requested", hint: "Your teacher wants something fixed before it can be approved." },
      { type: "submission_rejected", label: "Work sent back", hint: "Your submission was not accepted as it is." },
      { type: "feedback_received", label: "Feedback left", hint: "Your teacher wrote something on your work. The email never includes the feedback itself." },
      { type: "new_submission", label: "A student handed work in", hint: "Teachers only: something is waiting in your review queue." },
    ],
  },
  {
    id: "classes",
    label: "Classes",
    description: "Your schedule",
    tone: "tone-neutral",
    kind: "class",
    types: [
      { type: "class_scheduled", label: "A class was added", hint: "A new session appears on the timetable." },
      { type: "class_rescheduled", label: "A class moved", hint: "The date or time of a class changed." },
      { type: "class_cancelled", label: "A class was cancelled", hint: "A session is no longer happening." },
    ],
  },
  {
    id: "announcements",
    label: "Announcements",
    description: "Notices from your teacher",
    tone: "tone-neutral",
    kind: "announcement",
    types: [
      { type: "new_announcement", label: "New announcement", hint: "Your teacher posts a notice to the whole class." },
      { type: "announcement_updated", label: "An announcement changed", hint: "A notice you may have already read was edited." },
    ],
  },
  {
    id: "people",
    label: "Your classrooms",
    description: "Invitations and roles",
    tone: "tone-neutral",
    kind: "member",
    types: [
      { type: "invited", label: "You were invited", hint: "Someone invited you to join a classroom." },
      { type: "role_changed", label: "Your role changed", hint: "You became a co-teacher, or went back to being a student." },
      { type: "member_joined", label: "Someone joined", hint: "Teachers only: a new student is in your classroom." },
    ],
  },
];

/**
 * The email switches.
 *
 * Each switch saves on its own, straight away, and shows its new position
 * immediately. If the server refuses, the switch goes back to where it was and
 * says why, so the screen never quietly disagrees with what was saved.
 */
export function EmailPrefsForm({ initial }: { initial: EmailPrefs }) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [muted, setMuted] = useState<Set<string>>(new Set(initial.mutedTypes));
  const [, startTransition] = useTransition();

  const save = (input: { enabled?: boolean; type?: NotificationType; on?: boolean }, revert: () => void) => {
    startTransition(async () => {
      const result = await updateEmailPrefsAction(input);
      if (!result.ok) {
        revert();
        toast(result.message, "error");
      }
    });
  };

  const toggleAll = (next: boolean) => {
    setEnabled(next);
    save({ enabled: next }, () => setEnabled(!next));
  };

  const toggleType = (type: NotificationType, on: boolean) => {
    setMuted((prev) => {
      const next = new Set(prev);
      if (on) next.delete(type);
      else next.add(type);
      return next;
    });
    save({ type, on }, () =>
      setMuted((prev) => {
        const back = new Set(prev);
        if (on) back.add(type);
        else back.delete(type);
        return back;
      })
    );
  };

  return (
    <div className="space-y-4">
      <div className="tone-brand flex items-start justify-between gap-4 rounded-lg border border-tone-line bg-tone-soft/60 p-4">
        <div className="min-w-0">
          <p className="text-[14px] font-semibold">Email me about my classrooms</p>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Turn this off and you get no emails at all. The bell in the app keeps working either way.
          </p>
        </div>
        <Switch checked={enabled} onCheckedChange={toggleAll} aria-label="Email me about my classrooms" />
      </div>

      <div className={cn("space-y-4 transition-opacity", !enabled && "opacity-60")}>
        {GROUPS.map((group) => (
          <section key={group.id} className={cn("overflow-hidden rounded-lg border", group.tone)}>
            <header className="flex items-center gap-2.5 border-b border-tone-line bg-tone-soft/60 px-4 py-2.5">
              <KindIcon kind={group.kind} className="size-4" />
              <div className="min-w-0">
                <h2 className="text-[13px] font-semibold text-tone">{group.label}</h2>
                <p className="text-[12px] text-muted-foreground">{group.description}</p>
              </div>
            </header>
            <ul className="divide-y">
              {group.types.map(({ type, label, hint }) => (
                <li key={type} className="flex items-start justify-between gap-4 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium">{label}</p>
                    <p className="mt-0.5 text-[12.5px] text-muted-foreground">{hint}</p>
                  </div>
                  <Switch
                    checked={!muted.has(type)}
                    disabled={!enabled}
                    onCheckedChange={(on) => toggleType(type, on)}
                    aria-label={label}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
