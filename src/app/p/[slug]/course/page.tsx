import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, CalendarClock, CheckCircle2, Clock, EyeOff, FileText, GraduationCap, ListChecks, Star } from "@/components/icons";
import { getCourse } from "@/lib/data/course";
import { listLessonQuizzes, listLessons, listMyQuizResults } from "@/lib/data/lessons";
import { ToneBadge, ToneIcon } from "@/components/ui/tone";
import { KIND_TONE, SECTION_TONE, worldTone } from "@/lib/ui/tones";
import { cn } from "@/lib/utils";
import { portalHref } from "@/lib/portal-nav";
import { PageHeader, Panel, EmptyState } from "@/components/shell/page-header";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import { LocalTime } from "@/components/ui/local-time";
import { CourseToolbar, ModuleMenu } from "@/components/course/course-manager";
import { CurriculumImport } from "@/components/course/curriculum-import";
import { CURRICULUM } from "@/lib/course/curriculum.data";
import { curriculumSummary } from "@/lib/course/curriculum";
import { portalContext } from "../portal-context";

export const metadata: Metadata = { title: "Course" };

type Props = { params: Promise<{ slug: string }> };

/**
 * The course outline: what the course covers, module by module, with the
 * classes that teach each one. Teachers import it from their Markdown and edit
 * it here; students read it.
 */
export default async function CoursePage({ params }: Props) {
  const { slug } = await params;
  const ctx = await portalContext(slug);
  const [course, { lessons }, quizzes, attempts] = await Promise.all([
    getCourse(ctx.portal.id, ctx.isGhost),
    listLessons(ctx.portal.id, ctx.isGhost),
    listLessonQuizzes(ctx.portal.id, ctx.isGhost),
    ctx.isGhost ? Promise.resolve(new Map()) : listMyQuizResults(ctx.portal.id),
  ]);
  const byModule = new Map<string, typeof course.classes>();
  for (const c of course.classes) if (c.module_id) byModule.set(c.module_id, [...(byModule.get(c.module_id) ?? []), c]);
  const lessonsByModule = new Map<string, typeof lessons>();
  for (const l of lessons) {
    const key = l.module_id ?? "";
    lessonsByModule.set(key, [...(lessonsByModule.get(key) ?? []), l]);
  }
  // A lesson counts as done when its quiz has been passed. Attempts are keyed
  // by quiz, so go through the lesson's quiz to find its result.
  const lessonDone = (lessonId: string) => {
    const quiz = quizzes.get(lessonId);
    return !!quiz && !!attempts.get(quiz.id)?.passed;
  };
  const doneCount = lessons.filter((l) => lessonDone(l.id)).length;
  const lessonNumber = new Map(lessons.map((l, i) => [l.id, i + 1]));
  const showProgress = !ctx.isAdmin && lessons.length > 0;

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        crumbs={ctx.crumbs([{ label: "Course" }])}
        section="course"
        title="Course"
        description="What the course covers, module by module."
        actions={
          ctx.isAdmin && course.available ? (
            <>
              <CurriculumImport
                portalId={ctx.portal.id}
                summary={curriculumSummary(CURRICULUM)}
                alreadyImported={lessons.length > 0}
              />
              <CourseToolbar portalId={ctx.portal.id} modules={course.modules} classes={course.classes} intro={course.intro} />
            </>
          ) : null
        }
      />

      {!course.available ? (
        <Panel>
          <EmptyState
            icon={<BookOpen />}
            tone={SECTION_TONE.course}
            title={ctx.isAdmin ? "The course outline isn't set up yet" : "No course outline yet"}
            description={
              ctx.isAdmin
                ? "It needs database migration 0025. Once that's applied, import your outline from Markdown here."
                : "Your teacher hasn't published the course outline yet."
            }
          />
        </Panel>
      ) : (
        <div className="space-y-4">
          {course.intro ? (
            <Panel tone={SECTION_TONE.course} icon={BookOpen} title="About this course">
              <SafeMarkdown source={course.intro} />
            </Panel>
          ) : null}

          {lessons.length > 0 && course.modules.length > 0 ? (
            <section aria-label="Course map" className="rounded-lg border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="inline-flex items-center gap-2 text-[14px] font-semibold">
                  <ToneIcon icon={FileText} tone={SECTION_TONE.course} size="sm" />
                  {lessons.length} lessons across {course.modules.length} worlds
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {showProgress ? (
                    <ToneBadge tone="tone-150" icon={CheckCircle2} solid={doneCount > 0}>
                      {doneCount} of {lessons.length} passed
                    </ToneBadge>
                  ) : null}
                  <ToneBadge tone={KIND_TONE.quiz} icon={ListChecks}>
                    A quiz at the end of every lesson
                  </ToneBadge>
                </div>
              </div>

              {/* One bar per world, sized by its lessons, filled by the ones passed. */}
              <ol className="mt-3 flex gap-1" aria-label="Worlds">
                {course.modules.map((m, i) => {
                  const own = lessonsByModule.get(m.id) ?? [];
                  const done = own.filter((l) => lessonDone(l.id)).length;
                  return (
                    <li key={m.id} className={cn(worldTone(i + 1), "min-w-3")} style={{ flexGrow: Math.max(1, own.length) }}>
                      <a
                        href={`#module-${m.id}`}
                        title={`${m.title}: ${own.length} lessons${showProgress ? `, ${done} passed` : ""}`}
                        className="block h-2.5 overflow-hidden rounded-full bg-tone-soft ring-1 ring-tone-line/70 ring-inset transition-transform hover:scale-y-150"
                      >
                        <span
                          className="block h-full rounded-full bg-tone-fill"
                          style={{ width: `${showProgress ? (own.length ? (done / own.length) * 100 : 0) : 100}%` }}
                        />
                        <span className="sr-only">{m.title}</span>
                      </a>
                    </li>
                  );
                })}
              </ol>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {course.modules.map((m, i) => (
                  <li key={m.id}>
                    <a
                      href={`#module-${m.id}`}
                      className={cn(
                        worldTone(i + 1),
                        "inline-flex items-center gap-1.5 rounded-full border border-tone-line bg-tone-soft px-2.5 py-0.5 text-[12px] font-medium text-tone hover:bg-tone-fill hover:text-tone-on-fill"
                      )}
                    >
                      <span className="tabular font-bold">{i + 1}</span>
                      {m.title.replace(/^World\s*\d+\s*[·:-]\s*/i, "")}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {course.modules.length === 0 ? (
            <Panel>
              <EmptyState
                icon={<BookOpen />}
                tone={SECTION_TONE.course}
                title="No modules yet"
                description={
                  ctx.isAdmin
                    ? "Import your course outline from Markdown, or add modules one at a time."
                    : "Your teacher hasn't published the course outline yet."
                }
              />
            </Panel>
          ) : (
            <ol className="space-y-3">
              {course.modules.map((m, i) => {
                const classes = byModule.get(m.id) ?? [];
                const own = lessonsByModule.get(m.id) ?? [];
                const done = own.filter((l) => lessonDone(l.id)).length;
                const complete = showProgress && own.length > 0 && done === own.length;
                return (
                  <li key={m.id} id={`module-${m.id}`} className="scroll-mt-20">
                    <section className={cn(worldTone(i + 1), "overflow-hidden rounded-lg border border-t-4 border-t-tone-fill bg-card")}>
                      <header className="flex items-start gap-3 bg-linear-to-r from-tone-soft via-tone-soft/40 to-card px-4 py-3.5">
                        <span className="tabular flex size-11 shrink-0 flex-col items-center justify-center rounded-lg bg-tone-fill text-tone-on-fill shadow-sm">
                          <span className="text-[9px] font-semibold uppercase leading-none tracking-wider opacity-80">World</span>
                          <span className="text-lg font-bold leading-none">{i + 1}</span>
                        </span>
                        <div className="min-w-0 flex-1">
                          <h2 className="text-[16px] font-semibold">
                            {m.title.replace(/^World\s*\d+\s*[·:-]\s*/i, "")}
                            {!m.is_published ? (
                              <span className="ml-2 inline-flex items-center gap-1 align-middle text-[12px] font-normal text-muted-foreground">
                                <EyeOff className="size-3" aria-hidden /> Hidden
                              </span>
                            ) : null}
                          </h2>
                          {m.summary ? <p className="mt-0.5 text-[14px] text-muted-foreground">{m.summary}</p> : null}
                          {own.length > 0 ? (
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              <ToneBadge tone={worldTone(i + 1)} icon={FileText}>
                                {own.length} lesson{own.length === 1 ? "" : "s"}
                              </ToneBadge>
                              {own.some((l) => l.estimated_minutes) ? (
                                <ToneBadge tone={worldTone(i + 1)} icon={Clock}>
                                  {own.reduce((n, l) => n + (l.estimated_minutes ?? 0), 0)} min
                                </ToneBadge>
                              ) : null}
                              {showProgress ? (
                                <ToneBadge tone="tone-150" icon={CheckCircle2} solid={complete}>
                                  {complete ? "World complete" : `${done} of ${own.length} passed`}
                                </ToneBadge>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                        {ctx.isAdmin ? <ModuleMenu portalId={ctx.portal.id} module={m} modules={course.modules} classes={course.classes} /> : null}
                      </header>

                      {m.outcomes.length > 0 ? (
                        <div className="border-t border-tone-line/50 px-4 py-3">
                          <h3 className="mb-2 inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-tone">
                            <GraduationCap className="size-3.5" aria-hidden /> You&apos;ll be able to
                          </h3>
                          <ul className="grid gap-1.5 sm:grid-cols-2">
                            {m.outcomes.map((o) => (
                              <li key={o} className="flex gap-2 rounded-md bg-tone-soft/40 px-2 py-1.5 text-[14px]">
                                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-tone" aria-hidden />
                                <span>{o}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {(lessonsByModule.get(m.id) ?? []).length > 0 ? (
                        <ul className="divide-y border-t border-tone-line/50">
                          {own.map((l) => {
                            const quiz = quizzes.get(l.id);
                            const passedIt = lessonDone(l.id);
                            return (
                            <li key={l.id}>
                              <Link
                                href={`${portalHref(slug, "course")}/${l.id}`}
                                className="group/lesson flex items-start gap-3 px-4 py-2.5 transition-colors hover:bg-tone-soft/50"
                              >
                                <span
                                  className={cn(
                                    "tabular mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold",
                                    passedIt ? "tone-150 bg-tone-fill text-tone-on-fill" : "bg-tone-soft text-tone ring-1 ring-tone-line"
                                  )}
                                >
                                  {passedIt ? <CheckCircle2 className="size-4" aria-label="Passed" /> : lessonNumber.get(l.id)}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block text-[14px] font-medium group-hover/lesson:text-tone">
                                    {l.title}
                                    {!l.is_published ? (
                                      <span className="ml-2 inline-flex items-center gap-1 align-middle text-[12px] font-normal text-muted-foreground">
                                        <EyeOff className="size-3" aria-hidden /> Hidden
                                      </span>
                                    ) : null}
                                  </span>
                                  {l.summary ? <span className="mt-0.5 block text-[13px] text-muted-foreground">{l.summary}</span> : null}
                                </span>
                                <span className="flex shrink-0 flex-col items-end gap-1">
                                  {quiz && quiz.xp_reward > 0 && (quiz.is_published || ctx.isAdmin) ? (
                                    <ToneBadge tone={passedIt ? "tone-150" : KIND_TONE.xp} icon={passedIt ? CheckCircle2 : Star}>
                                      {passedIt ? "Passed" : `${quiz.xp_reward} XP`}
                                    </ToneBadge>
                                  ) : null}
                                  {l.estimated_minutes ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                                      <Clock className="size-3" aria-hidden /> {l.estimated_minutes} min
                                    </span>
                                  ) : null}
                                </span>
                              </Link>
                            </li>
                            );
                          })}
                        </ul>
                      ) : null}

                      {classes.length > 0 ? (
                        <div className={cn(KIND_TONE.class, "flex flex-wrap items-center gap-1.5 border-t px-4 py-2.5 text-[13px]")}>
                          <CalendarClock className="size-4 text-tone" aria-hidden />
                          {classes.map((c) => (
                            <Link
                              key={c.id}
                              href={portalHref(slug, `classes/${c.id}`)}
                              className="rounded-full bg-tone-soft px-2.5 py-0.5 font-medium text-tone hover:underline"
                            >
                              {c.title} · <LocalTime iso={c.starts_at} style="date" />
                            </Link>
                          ))}
                        </div>
                      ) : null}

                      {m.body_md.trim() ? (
                        <details className="group border-t">
                          <summary className="cursor-pointer px-4 py-2.5 text-[13px] font-semibold text-tone hover:bg-tone-soft/50">
                            Details
                          </summary>
                          <div className="px-4 pb-4">
                            <SafeMarkdown source={m.body_md} />
                          </div>
                        </details>
                      ) : null}
                    </section>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
