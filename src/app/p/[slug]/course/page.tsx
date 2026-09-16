import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, CalendarClock, CheckCircle2, EyeOff, FileText } from "@/components/icons";
import { getCourse } from "@/lib/data/course";
import { listLessons, listMyQuizResults } from "@/lib/data/lessons";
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
  const [course, { lessons }, passed] = await Promise.all([
    getCourse(ctx.portal.id, ctx.isGhost),
    listLessons(ctx.portal.id, ctx.isGhost),
    ctx.isGhost ? Promise.resolve(new Map()) : listMyQuizResults(ctx.portal.id),
  ]);
  const byModule = new Map<string, typeof course.classes>();
  for (const c of course.classes) if (c.module_id) byModule.set(c.module_id, [...(byModule.get(c.module_id) ?? []), c]);
  const lessonsByModule = new Map<string, typeof lessons>();
  for (const l of lessons) {
    const key = l.module_id ?? "";
    lessonsByModule.set(key, [...(lessonsByModule.get(key) ?? []), l]);
  }
  // A lesson counts as done when its quiz has been passed.
  const quizByLesson = new Map<string, { passed: boolean }>();
  for (const attempt of passed.values()) quizByLesson.set(attempt.quiz_id, { passed: attempt.passed });
  const doneCount = lessons.filter((l) => quizByLesson.get(l.id)?.passed).length;

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        crumbs={ctx.crumbs([{ label: "Course" }])}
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
            <Panel>
              <SafeMarkdown source={course.intro} />
            </Panel>
          ) : null}

          {lessons.length > 0 ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border bg-card px-4 py-3 text-[13px]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <FileText className="size-4 text-muted-foreground" aria-hidden />
                {lessons.length} lesson{lessons.length === 1 ? "" : "s"} you can read any time
              </span>
              {!ctx.isAdmin && doneCount > 0 ? (
                <span className="text-muted-foreground">
                  {doneCount} quiz{doneCount === 1 ? "" : "zes"} passed
                </span>
              ) : null}
              <span className="text-muted-foreground">Each one ends with a short quiz worth XP.</span>
            </div>
          ) : null}

          {course.modules.length === 0 ? (
            <Panel>
              <EmptyState
                icon={<BookOpen />}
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
                return (
                  <li key={m.id} id={`module-${m.id}`} className="scroll-mt-20">
                    <section className="overflow-hidden rounded-lg border bg-card">
                      <header className="flex items-start gap-3 px-4 py-3">
                        <span className="tabular flex size-8 shrink-0 items-center justify-center rounded-md bg-primary-soft text-[13px] font-semibold text-primary">
                          {i + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <h2 className="font-semibold">
                            {m.title}
                            {!m.is_published ? (
                              <span className="ml-2 inline-flex items-center gap-1 align-middle text-[12px] font-normal text-muted-foreground">
                                <EyeOff className="size-3" aria-hidden /> Hidden
                              </span>
                            ) : null}
                          </h2>
                          {m.summary ? <p className="mt-0.5 text-[14px] text-muted-foreground">{m.summary}</p> : null}
                        </div>
                        {ctx.isAdmin ? <ModuleMenu portalId={ctx.portal.id} module={m} modules={course.modules} classes={course.classes} /> : null}
                      </header>

                      {m.outcomes.length > 0 ? (
                        <div className="border-t px-4 py-3">
                          <h3 className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">You&apos;ll be able to</h3>
                          <ul className="grid gap-1 sm:grid-cols-2">
                            {m.outcomes.map((o) => (
                              <li key={o} className="flex gap-2 text-[14px]">
                                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                                <span>{o}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {(lessonsByModule.get(m.id) ?? []).length > 0 ? (
                        <ul className="divide-y border-t">
                          {(lessonsByModule.get(m.id) ?? []).map((l, n) => (
                            <li key={l.id}>
                              <Link
                                href={`${portalHref(slug, "course")}/${l.id}`}
                                className="flex items-start gap-3 px-4 py-2.5 transition-colors hover:bg-accent/60"
                              >
                                <span className="tabular mt-0.5 w-5 shrink-0 text-right text-[12px] text-muted-foreground">{n + 1}</span>
                                <span className="min-w-0 flex-1">
                                  <span className="block text-[14px] font-medium">
                                    {l.title}
                                    {!l.is_published ? (
                                      <span className="ml-2 inline-flex items-center gap-1 align-middle text-[12px] font-normal text-muted-foreground">
                                        <EyeOff className="size-3" aria-hidden /> Hidden
                                      </span>
                                    ) : null}
                                  </span>
                                  {l.summary ? <span className="mt-0.5 block text-[13px] text-muted-foreground">{l.summary}</span> : null}
                                </span>
                                {l.estimated_minutes ? (
                                  <span className="shrink-0 text-[12px] text-muted-foreground">{l.estimated_minutes} min</span>
                                ) : null}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : null}

                      {classes.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1.5 border-t px-4 py-2.5 text-[13px]">
                          <CalendarClock className="size-4 text-muted-foreground" aria-hidden />
                          {classes.map((c) => (
                            <Link
                              key={c.id}
                              href={portalHref(slug, `classes/${c.id}`)}
                              className="rounded-md border px-2 py-0.5 hover:bg-accent"
                            >
                              {c.title} · <LocalTime iso={c.starts_at} style="date" />
                            </Link>
                          ))}
                        </div>
                      ) : null}

                      {m.body_md.trim() ? (
                        <details className="group border-t">
                          <summary className="cursor-pointer px-4 py-2.5 text-[13px] font-medium text-primary hover:bg-accent/50">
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
