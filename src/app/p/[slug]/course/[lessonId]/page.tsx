import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen, CalendarClock, CheckCircle2, ChevronLeft, EyeOff, MessageSquare } from "@/components/icons";
import { getLesson } from "@/lib/data/lessons";
import { getCourse } from "@/lib/data/course";
import { getSchedule } from "@/lib/data/schedule";
import { portalHref } from "@/lib/portal-nav";
import { RecordVisit } from "@/components/portal/recent-visits";
import { PageHeader, Panel } from "@/components/shell/page-header";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import { LocalTime } from "@/components/ui/local-time";
import { QuizRunner } from "@/components/course/quiz-runner";
import { LessonEditor } from "@/components/course/lesson-editor";
import { portalContext } from "../../portal-context";
import { PenLine, Clock, Star } from "@/components/icons";
import { ToneBadge, ToneIcon } from "@/components/ui/tone";
import { KIND_TONE, TONE } from "@/lib/ui/tones";
import { listLessons } from "@/lib/data/lessons";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ slug: string; lessonId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lessonId } = await params;
  const ctx = await portalContext(slug);
  const page = await getLesson(ctx.portal.id, lessonId, ctx.isGhost);
  return { title: page?.lesson.title ?? "Lesson" };
}

/**
 * One lesson: what it covers, the ideas in plain words, code to try, one
 * practice task, an Urdu recap, and a quiz worth XP.
 *
 * Lessons are published before the class, so the page reads as something to
 * prepare with as much as to revise from.
 */
export default async function LessonPage({ params }: Props) {
  const { slug, lessonId } = await params;
  const ctx = await portalContext(slug);
  const page = await getLesson(ctx.portal.id, lessonId, ctx.isGhost);
  if (!page) notFound();

  const { lesson, quiz, questions, attempts } = page;
  const [course, schedule] = await Promise.all([getCourse(ctx.portal.id, ctx.isGhost), getSchedule(ctx.portal.id, ctx.isGhost)]);
  const moduleIndex = course.modules.findIndex((m) => m.id === lesson.module_id);
  const courseModule = moduleIndex >= 0 ? course.modules[moduleIndex]! : null;
  const tone = TONE.brand;
  const { lessons } = await listLessons(ctx.portal.id, ctx.isGhost);
  const lessonNo = lessons.findIndex((l) => l.id === lesson.id) + 1;
  const worldName = courseModule?.title.replace(/^World\s*\d+\s*[·:-]\s*/i, "") ?? null;
  const klass = schedule.sessions.find((c) => c.id === lesson.class_session_id) ?? null;
  const courseHref = portalHref(slug, "course");
  const best = attempts.find((a) => a.passed) ?? attempts[0] ?? null;

  return (
    <div className={cn("mx-auto max-w-3xl", tone)}>
      <RecordVisit portalId={ctx.portal.id} href={`/p/${slug}/course/${lesson.id}`} title={lesson.title} subtitle={worldName ?? "Lesson"} />
      <PageHeader
        crumbs={ctx.crumbs([{ label: "Course", href: courseHref }, { label: lesson.title }])}
        title={lesson.title}
        description={lesson.summary ?? undefined}
        icon={BookOpen}
        tone={tone}
        eyebrow={[courseModule ? `World ${moduleIndex + 1}` : null, worldName, lessonNo > 0 ? `Lesson ${lessonNo}` : null]
          .filter(Boolean)
          .join(" · ")}
        actions={ctx.isAdmin ? <LessonEditor portalId={ctx.portal.id} lesson={lesson} quiz={quiz} /> : null}
      />

      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {lesson.estimated_minutes ? (
            <ToneBadge tone={tone} icon={Clock}>
              {lesson.estimated_minutes} min read
            </ToneBadge>
          ) : null}
          {klass ? (
            <Link
              href={`${portalHref(slug, "classes")}/${klass.id}`}
              className={cn(
                KIND_TONE.class,
                "inline-flex items-center gap-1 rounded-full bg-tone-soft px-2 py-0.5 text-[11px] font-semibold text-tone hover:underline"
              )}
            >
              <CalendarClock className="size-3" aria-hidden />
              {klass.title} · <LocalTime iso={klass.starts_at} sourceTz={schedule.settings.timezone} style="date" />
            </Link>
          ) : null}
          {quiz && quiz.xp_reward > 0 ? (
            <ToneBadge tone={best?.passed ? "tone-success" : KIND_TONE.xp} icon={best?.passed ? CheckCircle2 : Star} solid={!!best?.passed}>
              {best?.passed ? "Quiz passed" : `Quiz worth ${quiz.xp_reward} XP`}
            </ToneBadge>
          ) : null}
          {!lesson.is_published ? (
            <ToneBadge tone="tone-neutral" icon={EyeOff}>
              Hidden from students
            </ToneBadge>
          ) : null}
        </div>

        {lesson.body_md ? (
          <Panel tone={tone} bodyClassName="p-5 sm:p-6">
            <SafeMarkdown source={lesson.body_md} className="text-[15px]" />
          </Panel>
        ) : null}

        {lesson.practice_md ? (
          <Panel
            title="Your turn"
            description="Do this before the next class. It takes a few minutes."
            tone={KIND_TONE.practice}
            icon={PenLine}
          >
            <SafeMarkdown source={lesson.practice_md} />
          </Panel>
        ) : null}

        {lesson.urdu_md ? (
          <details className={cn(KIND_TONE.urdu, "group/urdu overflow-hidden rounded-lg border bg-card")}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 bg-tone-soft/50 px-4 py-3 text-[14px] font-semibold">
              <span className="inline-flex items-center gap-2.5">
                <ToneIcon icon={MessageSquare} tone={KIND_TONE.urdu} size="sm" />
                <span>
                  Urdu mein samajhein
                  <span className="block text-[12px] font-normal text-muted-foreground">The same lesson, in a few lines of Urdu</span>
                </span>
              </span>
              <span className="text-[12px] font-medium text-tone group-open/urdu:hidden">Show</span>
              <span className="hidden text-[12px] font-medium text-tone group-open/urdu:inline">Hide</span>
            </summary>
            <div dir="rtl" lang="ur" className="border-t border-tone-line/60 px-5 py-4 text-[17px] leading-loose">
              <SafeMarkdown source={lesson.urdu_md} className="text-[17px] [&_p]:leading-[2.1]" />
            </div>
          </details>
        ) : null}

        {quiz && questions.length > 0 ? (
          <QuizRunner portalId={ctx.portal.id} quiz={quiz} questions={questions} best={best} isTeacher={ctx.isAdmin} />
        ) : null}

        <nav aria-label="Lessons" className="flex flex-wrap items-center justify-between gap-2 pt-2">
          {page.prev ? (
            <Link
              href={`${courseHref}/${page.prev.id}`}
              className="inline-flex max-w-[45%] items-center gap-2 rounded-md border border-tone-line bg-card px-3 py-2 text-[13px] font-medium hover:bg-tone-soft"
            >
              <ChevronLeft className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{page.prev.title}</span>
            </Link>
          ) : (
            <span />
          )}
          {page.next ? (
            <Link
              href={`${courseHref}/${page.next.id}`}
              className="inline-flex max-w-[45%] items-center gap-2 rounded-md bg-tone-fill px-3 py-2 text-[13px] font-semibold text-tone-on-fill shadow-sm hover:opacity-90"
            >
              <span className="text-[11px] font-medium opacity-80">Next</span>
              <span className="truncate">{page.next.title}</span>
              <ArrowRight className="size-4 shrink-0" aria-hidden />
            </Link>
          ) : null}
        </nav>
      </div>
    </div>
  );
}
