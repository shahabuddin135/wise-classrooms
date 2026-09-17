"use server";

import { createClient } from "@/lib/supabase/server";
import { AppError, type ActionResult } from "@/lib/errors";
import { portalAction, throwWriteError } from "./portal-action";
import { requireRole, requireUser } from "@/lib/auth/permissions";
import { appendAudit } from "@/lib/audit";
import { CURRICULUM } from "@/lib/course/curriculum.data";
import type { CurriculumLesson } from "@/lib/course/curriculum";

/**
 * Loading the bundled curriculum into a classroom (R2 P15).
 *
 * The course lives in `content/curriculum/*.md` and is compiled into data at
 * build time. This puts it into one classroom: ten modules, forty eight
 * lessons, their quizzes, and one project per module as a draft assignment.
 *
 * It is safe to run twice. Anything already there with the same title is
 * updated in place rather than duplicated, which matters because re-importing
 * must not wipe a student's quiz history: attempts hang off quizzes, and
 * quizzes hang off lessons.
 */

const NEEDS_0026 = "The curriculum needs database migrations 0025 and 0026. Apply them, then try again.";
const missingTable = (e: { code?: string } | null) =>
  e?.code === "42P01" || e?.code === "PGRST205" || e?.code === "PGRST204" || e?.code === "42703";

export type ImportReport = {
  modules: number;
  lessons: number;
  quizzes: number;
  questions: number;
  projects: number;
};

/** Run promises a few at a time: fast enough, without opening 150 connections. */
async function inBatches<T>(items: T[], size: number, run: (item: T) => PromiseLike<unknown>) {
  for (let i = 0; i < items.length; i += size) {
    await Promise.all(items.slice(i, i + size).map((item) => Promise.resolve(run(item))));
  }
}

export async function importCurriculumAction(portalId: string): Promise<ActionResult<ImportReport>> {
  return portalAction(portalId, async () => {
    await requireRole(portalId, ["admin", "owner"]);
    const user = await requireUser();
    const supabase = await createClient();
    const report: ImportReport = { modules: 0, lessons: 0, quizzes: 0, questions: 0, projects: 0 };

    // ---- modules ---------------------------------------------------------
    const { data: existingModules, error: modulesError } = await supabase
      .from("course_modules")
      .select("id, title")
      .eq("portal_id", portalId)
      .returns<{ id: string; title: string }[]>();
    if (missingTable(modulesError)) throw new AppError("CONFLICT", NEEDS_0026);
    if (modulesError) throwWriteError(modulesError, "Could not read the existing course.");

    const moduleIdByTitle = new Map((existingModules ?? []).map((m) => [m.title, m.id]));
    const newModules = CURRICULUM.filter((w) => !moduleIdByTitle.has(w.title));
    if (newModules.length > 0) {
      const { data, error } = await supabase
        .from("course_modules")
        .insert(
          newModules.map((w) => ({
            portal_id: portalId,
            position: w.position,
            title: w.title,
            summary: w.summary,
            outcomes: w.outcomes,
            body_md: "",
            is_published: true,
            created_by: user.id,
          }))
        )
        .select("id, title")
        .returns<{ id: string; title: string }[]>();
      if (missingTable(error)) throw new AppError("CONFLICT", NEEDS_0026);
      if (error) throwWriteError(error, "Could not create the course modules.");
      for (const m of data ?? []) moduleIdByTitle.set(m.title, m.id);
    }
    await inBatches(
      CURRICULUM.filter((w) => !newModules.includes(w)),
      6,
      (w) =>
        supabase
          .from("course_modules")
          .update({ position: w.position, summary: w.summary, outcomes: w.outcomes, updated_by: user.id })
          .eq("id", moduleIdByTitle.get(w.title)!)
          .eq("portal_id", portalId)
    );
    report.modules = CURRICULUM.length;

    // ---- lessons ---------------------------------------------------------
    const { data: existingLessons } = await supabase
      .from("course_lessons")
      .select("id, title")
      .eq("portal_id", portalId)
      .returns<{ id: string; title: string }[]>();
    const lessonIdByTitle = new Map((existingLessons ?? []).map((l) => [l.title, l.id]));

    type Planned = { world: (typeof CURRICULUM)[number]; lesson: CurriculumLesson; position: number };
    const planned: Planned[] = [];
    let position = 0;
    for (const world of CURRICULUM) {
      for (const lesson of world.lessons) planned.push({ world, lesson, position: (position += 1) });
    }

    const toInsert = planned.filter((p) => !lessonIdByTitle.has(p.lesson.title));
    if (toInsert.length > 0) {
      const { data, error } = await supabase
        .from("course_lessons")
        .insert(
          toInsert.map(({ world, lesson, position: pos }) => ({
            portal_id: portalId,
            module_id: moduleIdByTitle.get(world.title)!,
            position: pos,
            title: lesson.title,
            summary: lesson.summary,
            body_md: lesson.body_md,
            practice_md: lesson.practice_md,
            urdu_md: lesson.urdu_md,
            estimated_minutes: lesson.minutes,
            is_published: true,
            created_by: user.id,
          }))
        )
        .select("id, title")
        .returns<{ id: string; title: string }[]>();
      if (missingTable(error)) throw new AppError("CONFLICT", NEEDS_0026);
      if (error) throwWriteError(error, "Could not create the lessons.");
      for (const l of data ?? []) lessonIdByTitle.set(l.title, l.id);
    }
    await inBatches(
      planned.filter((p) => !toInsert.includes(p)),
      8,
      ({ world, lesson, position: pos }) =>
        supabase
          .from("course_lessons")
          .update({
            module_id: moduleIdByTitle.get(world.title)!,
            position: pos,
            summary: lesson.summary,
            body_md: lesson.body_md,
            practice_md: lesson.practice_md,
            urdu_md: lesson.urdu_md,
            estimated_minutes: lesson.minutes,
            updated_by: user.id,
          })
          .eq("id", lessonIdByTitle.get(lesson.title)!)
          .eq("portal_id", portalId)
    );
    report.lessons = planned.length;

    // ---- quizzes ---------------------------------------------------------
    const withQuiz = planned.filter((p) => p.lesson.quiz);
    const { data: existingQuizzes } = await supabase
      .from("course_quizzes")
      .select("id, lesson_id")
      .eq("portal_id", portalId)
      .returns<{ id: string; lesson_id: string | null }[]>();
    const quizIdByLesson = new Map((existingQuizzes ?? []).map((q) => [q.lesson_id ?? "", q.id]));

    const quizzesToInsert = withQuiz.filter((p) => !quizIdByLesson.has(lessonIdByTitle.get(p.lesson.title)!));
    if (quizzesToInsert.length > 0) {
      const { data, error } = await supabase
        .from("course_quizzes")
        .insert(
          quizzesToInsert.map(({ lesson }) => ({
            portal_id: portalId,
            lesson_id: lessonIdByTitle.get(lesson.title)!,
            title: lesson.quiz!.title,
            intro: null,
            xp_reward: lesson.quiz!.xp_reward,
            pass_percent: lesson.quiz!.pass_percent,
            is_published: true,
            created_by: user.id,
          }))
        )
        .select("id, lesson_id")
        .returns<{ id: string; lesson_id: string | null }[]>();
      if (missingTable(error)) throw new AppError("CONFLICT", NEEDS_0026);
      if (error) throwWriteError(error, "Could not create the quizzes.");
      for (const q of data ?? []) quizIdByLesson.set(q.lesson_id ?? "", q.id);
    }
    report.quizzes = withQuiz.length;

    // ---- questions -------------------------------------------------------
    // Replaced wholesale per quiz: they are content, not history. Attempts hang
    // off the quiz, so a student's record survives this.
    const quizIds = withQuiz.map((p) => quizIdByLesson.get(lessonIdByTitle.get(p.lesson.title)!)!);
    await inBatches(quizIds, 8, (id) => supabase.from("course_quiz_questions").delete().eq("quiz_id", id).eq("portal_id", portalId));

    const questionRows = withQuiz.flatMap(({ lesson }) =>
      lesson.quiz!.questions.map((q, i) => ({
        portal_id: portalId,
        quiz_id: quizIdByLesson.get(lessonIdByTitle.get(lesson.title)!)!,
        position: i + 1,
        prompt: q.prompt,
        hint: q.hint,
        explanation: q.explanation,
        options: q.options,
      }))
    );
    for (let i = 0; i < questionRows.length; i += 100) {
      const { error } = await supabase.from("course_quiz_questions").insert(questionRows.slice(i, i + 100));
      if (error) throwWriteError(error, "Could not create the quiz questions.");
    }
    report.questions = questionRows.length;

    // ---- projects become draft assignments --------------------------------
    const projects = CURRICULUM.filter((w) => w.project);
    const { data: existingAssignments } = await supabase
      .from("assignments")
      .select("id, title")
      .eq("portal_id", portalId)
      .returns<{ id: string; title: string }[]>();
    const assignmentTitles = new Set((existingAssignments ?? []).map((a) => a.title));

    const newProjects = projects.filter((w) => !assignmentTitles.has(`${w.title.split("·").pop()?.trim()}: ${w.project!.title}`));
    if (newProjects.length > 0) {
      const { error } = await supabase.from("assignments").insert(
        newProjects.map((w) => ({
          portal_id: portalId,
          title: `${w.title.split("·").pop()?.trim()}: ${w.project!.title}`,
          summary: w.project!.summary,
          instructions: w.project!.instructions,
          xp_reward: w.project!.xp_reward,
          // Drafts: the teacher sets the deadline and publishes when the world starts.
          status: "draft" as const,
          created_by: user.id,
        }))
      );
      if (error) throwWriteError(error, "Could not create the project assignments.");
    }
    report.projects = projects.length;

    await appendAudit({
      portalId,
      actorId: user.id,
      action: "course.imported",
      entityType: "portal",
      entityId: portalId,
      metadata: { ...report },
    });

    return report;
  });
}
