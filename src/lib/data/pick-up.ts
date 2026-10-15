import { listLessons, listLessonQuizzes, listMyQuizResults } from "@/lib/data/lessons";
import { isJoinable, type AnnotatedSession, type ClassSessionView } from "@/lib/class-schedule";
import { portalHref } from "@/lib/portal-nav";
import { formatInZone } from "@/lib/datetime";
import type { AssignmentListItem } from "@/lib/data/assignments";
import { formatMoney } from "@/lib/fees/money";
import { shortDate } from "@/lib/fees/whatsapp";

export type PickUpKind = "live" | "class" | "work" | "fix" | "lesson" | "quiz" | "review" | "fee" | "tip";

export type PickUpItem = {
  id: string;
  kind: PickUpKind;
  /** What it is, in two or three words: "Next class", "Due in 2 days". */
  eyebrow: string;
  title: string;
  subtitle?: string | null;
  href: string;
  cta: string;
  /** Needs doing now: the card leads and wears the brand. */
  urgent?: boolean;
  /**
   * A recommendation rather than an obligation: the person may put it away
   * ('Not now'), remembered in their browser under this key. Urgent cards
   * never have one.
   */
  dismissKey?: string;
};

const DUE_SOON_MS = 48 * 60 * 60 * 1000;

/**
 * "Pick up where you left off": the few things this person should do next in
 * this classroom, newest obligation first.
 *
 * Everything here is derived from what the classroom already knows — a class
 * about to start, work that came back for changes, the next lesson whose quiz
 * isn't passed — so there is no progress table to keep in step and nothing to
 * go stale. The browser adds the page you were last on in front of these.
 *
 * Capped at six: it is a shortcut, not a second homepage. Never throws.
 */
export async function getPickUp(opts: {
  portalId: string;
  slug: string;
  isAdmin: boolean;
  isStudent: boolean;
  isGhost: boolean;
  sessions: AnnotatedSession<ClassSessionView>[];
  assignments: AssignmentListItem[];
  joinLeadMinutes: number;
  /** The classroom's timezone, so "due today" means its today. */
  timeZone: string | null;
  reviewCount?: number;
  serverNow: number;
  /** Fees (P19), worked out by the caller; absent when the classroom has none. */
  fees?: {
    /** The student's most pressing due. */
    nextDue?: { label: string; leftMinor: number; currency: string; dueOn: string; state: "due" | "overdue" | "part" | "waiting" } | null;
    /** Teachers: claims waiting to be checked. */
    pendingClaims?: number;
    /** Teachers: the current period has no fees yet. */
    unbilled?: { label: string } | null;
  };
  /**
   * Teachers: what a classroom still needs to get going (P21), worked out by
   * the caller. Each recommendation shows only while its condition holds.
   */
  setup?: {
    students: number;
    /** null when fees aren't installed (migration 0031). */
    hasFeePlan: boolean | null;
    /** null when the weekly round isn't installed (migration 0032). */
    notes: { sent: number; weekStart: string } | null;
  };
}): Promise<PickUpItem[]> {
  const { portalId, slug, isAdmin, isStudent, isGhost, sessions, assignments, serverNow } = opts;
  const items: PickUpItem[] = [];
  const classesHref = portalHref(slug, "classes");

  const live = sessions.find((s) => s.phase === "live");
  const next = sessions.find((s) => s.phase === "next");

  if (live) {
    items.push({
      id: `live-${live.id}`,
      kind: "live",
      eyebrow: "Happening now",
      title: live.title,
      subtitle: live.topic,
      href: `${classesHref}/${live.id}`,
      cta: isJoinable(live, serverNow, opts.joinLeadMinutes) && live.meet_url ? (isStudent ? "Join and tap in" : "Join the class") : isStudent ? "Open and tap in" : "Open the class",
      urgent: true,
    });
  }

  if (isStudent) {
    // Work the teacher sent back comes before work that is merely due.
    for (const a of assignments) {
      if (a.mySubmissionStatus === "needs_changes") {
        items.push({
          id: `fix-${a.assignment.id}`,
          kind: "fix",
          eyebrow: "Changes asked for",
          title: a.assignment.title,
          subtitle: "Your teacher wants another look",
          href: `/p/${slug}/a/${a.assignment.id}`,
          cta: "Read the feedback",
          urgent: true,
        });
      }
    }
    for (const a of assignments) {
      const due = a.assignment.due_at ? Date.parse(a.assignment.due_at) : null;
      const open = !a.mySubmissionStatus || a.mySubmissionStatus === "draft";
      if (!open || due === null || due < serverNow || due - serverNow > DUE_SOON_MS) continue;
      items.push({
        id: `work-${a.assignment.id}`,
        kind: "work",
        // "Today" is the classroom's calendar day, not the next 24 hours:
        // something due at 8am tomorrow is not due today.
        eyebrow: formatInZone(due, opts.timeZone, "date") === formatInZone(serverNow, opts.timeZone, "date") ? "Due today" : "Due soon",
        title: a.assignment.title,
        subtitle: a.assignment.summary,
        href: `/p/${slug}/a/${a.assignment.id}`,
        cta: "Hand it in",
        urgent: true,
      });
    }

    // The course: the first lesson whose quiz isn't passed yet, and a quiz worth
    // another try. Both read from the same three lists the course page uses.
    if (!isGhost) {
      try {
        const [{ lessons }, quizzes, results] = await Promise.all([
          listLessons(portalId, false),
          listLessonQuizzes(portalId, false),
          listMyQuizResults(portalId),
        ]);
        const nextLesson = lessons.find((l) => {
          const quiz = quizzes.get(l.id);
          return !quiz || !results.get(quiz.id)?.passed;
        });
        if (nextLesson) {
          const started = quizzes.get(nextLesson.id) && results.get(quizzes.get(nextLesson.id)!.id);
          items.push({
            id: `lesson-${nextLesson.id}`,
            kind: started ? "quiz" : "lesson",
            eyebrow: started ? "Nearly passed" : "Next lesson",
            title: nextLesson.title,
            subtitle: started ? "Take the quiz again to finish it" : nextLesson.summary,
            href: `/p/${slug}/course/${nextLesson.id}`,
            cta: started ? "Try the quiz again" : "Continue the lesson",
          });
        }
      } catch {
        // The course is optional; the rest of the row still stands.
      }
    }
  }

  // Fees: money owed is time-sensitive for the student; claims waiting are
  // the teacher's to clear. Both link to the one fees page.
  const feesHref = portalHref(slug, "fees");
  const nextDue = opts.fees?.nextDue;
  if (isStudent && nextDue) {
    items.push(
      nextDue.state === "waiting"
        ? {
            id: "fee",
            kind: "fee",
            eyebrow: "Fee",
            title: "Your teacher is checking your payment",
            subtitle: nextDue.label,
            href: feesHref,
            cta: "See your fees",
          }
        : {
            id: "fee",
            kind: "fee",
            eyebrow: nextDue.state === "overdue" ? "Fee overdue" : "Fee due",
            title: `${nextDue.label}: ${formatMoney(nextDue.leftMinor, nextDue.currency)}`,
            subtitle: nextDue.state === "overdue" ? `Was due on ${shortDate(nextDue.dueOn)}` : `Due on ${shortDate(nextDue.dueOn)}`,
            href: feesHref,
            cta: "Pay or send proof",
            urgent: nextDue.state === "overdue",
          }
    );
  }
  if (isAdmin && opts.fees?.pendingClaims) {
    const n = opts.fees.pendingClaims;
    items.push({
      id: "fee-claims",
      kind: "fee",
      eyebrow: "Waiting for you",
      title: `${n} payment${n === 1 ? "" : "s"} to check`,
      subtitle: "Students say they've paid",
      href: feesHref,
      cta: "Check them",
      urgent: true,
    });
  }
  if (isAdmin && opts.fees?.unbilled) {
    items.push({
      id: "fee-bill",
      kind: "fee",
      eyebrow: "Fees",
      title: `Bill ${opts.fees.unbilled.label}`,
      subtitle: "Nobody has a fee for it yet",
      href: feesHref,
      cta: "Open fees",
    });
  }

  if (isAdmin && opts.reviewCount) {
    items.push({
      id: "review",
      kind: "review",
      eyebrow: "Waiting for you",
      title: `${opts.reviewCount} submission${opts.reviewCount === 1 ? "" : "s"} to review`,
      subtitle: "Students are waiting on your feedback",
      href: portalHref(slug, "assignments"),
      cta: "Start reviewing",
      urgent: true,
    });
  }

  if (next) {
    items.push({
      id: `next-${next.id}`,
      kind: "class",
      eyebrow: "Next class",
      title: next.title,
      subtitle: next.topic,
      href: `${classesHref}/${next.id}`,
      cta: "See what's on",
    });
  }

  // Recommendations come after anything that needs doing now, and only while
  // their condition holds: a classroom with classes, students, a fee and this
  // week's notes sent shows none of them.
  const setup = opts.setup;
  if (isAdmin && !isGhost && setup) {
    const hasUpcoming = sessions.some((s) => s.phase === "live" || s.phase === "next" || s.phase === "upcoming");
    if (!hasUpcoming) {
      items.push({
        id: "tip-schedule",
        kind: "tip",
        eyebrow: "Get going",
        title: "Schedule your next class",
        subtitle: "Students see it here, with a join link and a countdown",
        href: classesHref,
        cta: "Schedule a class",
      });
    }
    if (setup.students === 0) {
      items.push({
        id: "tip-invite",
        kind: "tip",
        eyebrow: "Get going",
        title: "Share your class link",
        subtitle: "Post it in your class WhatsApp group. Students join with just their name",
        href: portalHref(slug, "members"),
        cta: "Get the link",
      });
    }
    if (setup.students > 0 && setup.notes && setup.notes.sent < setup.students) {
      items.push({
        id: "tip-week",
        kind: "tip",
        eyebrow: "This week",
        title: "Send this week's notes home",
        subtitle: `${setup.notes.sent} of ${setup.students} sent. The classroom has drafted them for you`,
        href: portalHref(slug, "week"),
        cta: "Open this week",
        dismissKey: `week:${setup.notes.weekStart}`,
      });
    }
    if (setup.students > 0 && setup.hasFeePlan === false) {
      items.push({
        id: "tip-fees",
        kind: "tip",
        eyebrow: "Fees",
        title: "Set your fee",
        subtitle: "Students tell you when they've paid, and get a receipt",
        href: portalHref(slug, "fees"),
        cta: "Set it up",
        dismissKey: "fees",
      });
    }
  }

  return items.slice(0, 6);
}
