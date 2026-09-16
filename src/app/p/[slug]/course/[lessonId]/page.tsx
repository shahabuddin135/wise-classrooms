import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen, CalendarClock, CheckCircle2, ChevronLeft, EyeOff, MessageSquare } from "@/components/icons";
import { getLesson } from "@/lib/data/lessons";
import { getCourse } from "@/lib/data/course";
import { getSchedule } from "@/lib/data/schedule";
import { portalHref } from "@/lib/portal-nav";
import { PageHeader, Panel } from "@/components/shell/page-header";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import { LocalTime } from "@/components/ui/local-time";
import { QuizRunner } from "@/components/course/quiz-runner";
import { LessonEditor } from "@/components/course/lesson-editor";
import { portalContext } from "../../portal-context";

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
  const courseModule = course.modules.find((m) => m.id === lesson.module_id) ?? null;
  const klass = schedule.sessions.find((c) => c.id === lesson.class_session_id) ?? null;
  const courseHref = portalHref(slug, "course");
  const best = attempts.find((a) => a.passed) ?? attempts[0] ?? null;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        crumbs={ctx.crumbs([{ label: "Course", href: courseHref }, { label: lesson.title }])}
        title={lesson.title}
        description={lesson.summary ?? undefined}
        actions={ctx.isAdmin ? <LessonEditor portalId={ctx.portal.id} lesson={lesson} quiz={quiz} /> : null}
      />

      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted-foreground">
          {courseModule ? (
            <span className="inline-flex items-center gap-1">
              <BookOpen className="size-3.5" aria-hidden /> {courseModule.title}
            </span>
          ) : null}
          {lesson.estimated_minutes ? <span>{lesson.estimated_minutes} min read</span> : null}
          {klass ? (
            <span className="inline-flex items-center gap-1">
              <CalendarClock className="size-3.5" aria-hidden />
              <Link href={`${portalHref(slug, "classes")}/${klass.id}`} className="hover:underline">
                {klass.title}
              </Link>
              <LocalTime iso={klass.starts_at} sourceTz={schedule.settings.timezone} style="date" />
            </span>
          ) : null}
          {!lesson.is_published ? (
            <span className="inline-flex items-center gap-1 text-warning">
              <EyeOff className="size-3.5" aria-hidden /> Hidden from students
            </span>
          ) : null}
          {best?.passed ? (
            <span className="inline-flex items-center gap-1 text-success">
              <CheckCircle2 className="size-3.5" aria-hidden /> Quiz passed
            </span>
          ) : null}
        </div>

        {lesson.body_md ? (
          <Panel>
            <SafeMarkdown source={lesson.body_md} />
          </Panel>
        ) : null}

        {lesson.practice_md ? (
          <Panel title="Your turn" description="Do this before the next class. It takes a few minutes.">
            <SafeMarkdown source={lesson.practice_md} />
          </Panel>
        ) : null}

        {lesson.urdu_md ? (
          <details className="rounded-lg border bg-card">
            <summary className="cursor-pointer px-4 py-3 text-[14px] font-medium">
              <span className="inline-flex items-center gap-2">
                <MessageSquare className="size-4" aria-hidden /> Urdu mein samajhein
              </span>
            </summary>
            <div className="border-t px-4 py-3">
              <SafeMarkdown source={lesson.urdu_md} />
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
              className="inline-flex max-w-[45%] items-center gap-2 rounded-md border px-3 py-2 text-[13px] hover:bg-accent"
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
              className="inline-flex max-w-[45%] items-center gap-2 rounded-md border px-3 py-2 text-[13px] hover:bg-accent"
            >
              <span className="truncate">{page.next.title}</span>
              <ArrowRight className="size-4 shrink-0" aria-hidden />
            </Link>
          ) : null}
        </nav>
      </div>
    </div>
  );
}
