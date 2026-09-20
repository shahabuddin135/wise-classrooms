import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUser } from "@/lib/auth/permissions";
import { shuffleQuizOptions } from "@/lib/course/shuffle";

/**
 * Lessons and quizzes (0026).
 *
 * The tables are newer than the generated database types, and the app has to
 * keep working on a database where 0026 hasn't been applied yet, so the rows
 * are typed here and a missing table comes back as `available: false` rather
 * than an error. Every read goes through the caller's own client, so RLS
 * decides what they see: drafts are teachers-only, like the rest of the course.
 *
 * Quiz questions are the exception. They are never read from the table, because
 * the table holds the answer key. They come from quiz_questions_for_student(),
 * which returns the options without it. Their options are then reordered per
 * viewer (see lib/course/shuffle), because the course is written answer-first
 * and a student should not be able to pass it by always picking A.
 */

export type Lesson = {
  id: string;
  module_id: string | null;
  class_session_id: string | null;
  position: number;
  title: string;
  summary: string | null;
  body_md: string;
  practice_md: string | null;
  urdu_md: string | null;
  estimated_minutes: number | null;
  is_published: boolean;
};

export type LessonQuiz = {
  id: string;
  lesson_id: string;
  title: string;
  intro: string | null;
  xp_reward: number;
  pass_percent: number;
  is_published: boolean;
};

export type QuizQuestion = {
  id: string;
  position: number;
  prompt: string;
  hint: string | null;
  /** "multi" when more than one option is correct. Never which ones. */
  kind: "single" | "multi";
  options: { id: string; text: string }[];
};

export type QuizAttempt = {
  id: string;
  quiz_id: string;
  score: number;
  total: number;
  passed: boolean;
  xp_awarded: number;
  created_at: string;
};

const LESSON_COLUMNS =
  "id, module_id, class_session_id, position, title, summary, body_md, practice_md, urdu_md, estimated_minutes, is_published";
const QUIZ_COLUMNS = "id, lesson_id, title, intro, xp_reward, pass_percent, is_published";

async function reader(ghost: boolean) {
  return ghost ? createAdminClient() : await createClient();
}

/** Every lesson in the course, in order. `available` is false before 0026. */
export const listLessons = cache(
  async (portalId: string, ghost = false): Promise<{ available: boolean; lessons: Lesson[] }> => {
    const supabase = await reader(ghost);
    let query = supabase.from("course_lessons").select(LESSON_COLUMNS).eq("portal_id", portalId);
    if (ghost) query = query.eq("is_published", true);
    const { data, error } = await query
      .order("position", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(500)
      .returns<Lesson[]>();
    if (error) return { available: false, lessons: [] };
    return { available: true, lessons: data ?? [] };
  }
);

/** Each lesson's quiz, keyed by lesson id: what it is worth and whether it is live. */
export const listLessonQuizzes = cache(
  async (portalId: string, ghost = false): Promise<Map<string, { id: string; xp_reward: number; is_published: boolean }>> => {
    const supabase = await reader(ghost);
    let query = supabase.from("course_quizzes").select("id, lesson_id, xp_reward, is_published").eq("portal_id", portalId);
    if (ghost) query = query.eq("is_published", true);
    const { data } = await query
      .limit(500)
      .returns<{ id: string; lesson_id: string | null; xp_reward: number; is_published: boolean }[]>();
    const byLesson = new Map<string, { id: string; xp_reward: number; is_published: boolean }>();
    for (const q of data ?? []) if (q.lesson_id) byLesson.set(q.lesson_id, { id: q.id, xp_reward: q.xp_reward, is_published: q.is_published });
    return byLesson;
  }
);

/** Which lessons a student has already passed the quiz for. */
export const listMyQuizResults = cache(async (portalId: string): Promise<Map<string, QuizAttempt>> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("course_quiz_attempts")
    .select("id, quiz_id, score, total, passed, xp_awarded, created_at")
    .eq("portal_id", portalId)
    .order("created_at", { ascending: true })
    .limit(500)
    .returns<QuizAttempt[]>();
  // Best attempt per quiz: a pass always beats a fail, then the higher score.
  const best = new Map<string, QuizAttempt>();
  for (const a of data ?? []) {
    const seen = best.get(a.quiz_id);
    if (!seen || (a.passed && !seen.passed) || (a.passed === seen.passed && a.score > seen.score)) best.set(a.quiz_id, a);
  }
  return best;
});

export type LessonPage = {
  lesson: Lesson;
  quiz: LessonQuiz | null;
  questions: QuizQuestion[];
  attempts: QuizAttempt[];
  prev: { id: string; title: string } | null;
  next: { id: string; title: string } | null;
};

/** One lesson, its quiz, and where it sits in the course. */
export async function getLesson(portalId: string, lessonId: string, ghost = false): Promise<LessonPage | null> {
  const supabase = await reader(ghost);
  const { data: lesson } = await supabase
    .from("course_lessons")
    .select(LESSON_COLUMNS)
    .eq("portal_id", portalId)
    .eq("id", lessonId)
    .maybeSingle<Lesson>();
  if (!lesson) return null;

  const { lessons } = await listLessons(portalId, ghost);
  const index = lessons.findIndex((l) => l.id === lesson.id);
  const neighbour = (l: Lesson | undefined) => (l ? { id: l.id, title: l.title } : null);

  let quizQuery = supabase.from("course_quizzes").select(QUIZ_COLUMNS).eq("portal_id", portalId).eq("lesson_id", lessonId);
  if (ghost) quizQuery = quizQuery.eq("is_published", true);
  const { data: quiz } = await quizQuery.maybeSingle<LessonQuiz>();

  let questions: QuizQuestion[] = [];
  let attempts: QuizAttempt[] = [];
  if (quiz) {
    if (ghost) {
      // A developer previewing someone else's classroom isn't a member, so the
      // student function would refuse. Read directly and drop the answer key.
      const { data } = await createAdminClient()
        .from("course_quiz_questions")
        .select("id, position, prompt, hint, options")
        .eq("quiz_id", quiz.id)
        .order("position", { ascending: true })
        .returns<
          {
            id: string;
            position: number;
            prompt: string;
            hint: string | null;
            options: { id: string; text: string; correct?: boolean }[];
          }[]
        >();
      questions = (data ?? []).map((q) => ({
        ...q,
        kind: q.options.filter((o) => o.correct).length > 1 ? ("multi" as const) : ("single" as const),
        options: q.options.map((o) => ({ id: o.id, text: o.text })),
      }));
    } else {
      const [{ data: qs }, { data: as }] = await Promise.all([
        supabase.rpc("quiz_questions_for_student", { p_quiz: quiz.id }).returns<QuizQuestion[]>(),
        supabase
          .from("course_quiz_attempts")
          .select("id, quiz_id, score, total, passed, xp_awarded, created_at")
          .eq("quiz_id", quiz.id)
          .order("created_at", { ascending: false })
          .limit(20)
          .returns<QuizAttempt[]>(),
      ]);
      questions = qs ?? [];
      attempts = as ?? [];
    }

    // Stored answer-first, shown in this person's own order. Marking is by
    // option id, so the order changes what they read and nothing else.
    const viewer = await getUser();
    questions = shuffleQuizOptions(questions, viewer?.id ?? "anonymous");
  }

  return {
    lesson,
    quiz: quiz ?? null,
    questions,
    attempts,
    prev: neighbour(lessons[index - 1]),
    next: neighbour(lessons[index + 1]),
  };
}
