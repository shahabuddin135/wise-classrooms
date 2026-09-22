import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCourse } from "@/lib/data/course";
import { getLesson, listLessonQuizzes, listLessons, listMyQuizResults } from "@/lib/data/lessons";
import { listMedia, listResources } from "@/lib/data/content";
import type { ClassScope } from "@/lib/data/class-scope";
import { shortWhen } from "../compact";
import { clip, isTeacher, link, type ToolContext, type ToolDef } from "../tool-types";

/**
 * Study tools: what a student needs to use the agent as a study partner rather
 * than a timetable. What should I study next, explain this lesson, what did my
 * teacher say, why did I get those quiz questions wrong, where is the recording.
 *
 * All of them read through the asker's own client, so RLS decides what comes
 * back, exactly as on the pages. The one exception is review_my_quiz, which
 * reads a quiz's answer key with the service client, and only after the
 * student's own client has shown that they have already taken that quiz: the
 * same reveal the quiz page gives them the moment they submit.
 */

const uuid = z.string().uuid();
const when = (iso: string | null | undefined, ctx: ToolContext) => shortWhen(iso, ctx.timeZone);

type QuizState = "passed" | "tried" | "not_tried";

async function moduleNumbers(portalId: string): Promise<Map<string, number>> {
  const course = await getCourse(portalId);
  return new Map(course.modules.map((m, i) => [m.id, i + 1]));
}

const listLessonsTool: ToolDef = {
  definition: {
    name: "list_lessons",
    description: "The course's lessons in order, with their module number and, for a student, whether they have passed each quiz. Use it for 'what should I study next'.",
    input_schema: {
      type: "object",
      properties: { module: { type: "integer", description: "Only this module number." } },
      additionalProperties: false,
    },
  },
  label: () => "Checked the lessons",
  run: async (input, ctx) => {
    const { module } = z.object({ module: z.coerce.number().int().min(1).max(99).optional() }).parse(input ?? {});
    const [{ available, lessons }, quizzes, mine, modules] = await Promise.all([
      listLessons(ctx.portalId),
      listLessonQuizzes(ctx.portalId),
      isTeacher(ctx) ? Promise.resolve(new Map()) : listMyQuizResults(ctx.portalId),
      moduleNumbers(ctx.portalId),
    ]);
    if (!available) return { available: false, note: "This classroom has no lessons yet." };

    const rows = lessons
      .map((l) => {
        const quiz = quizzes.get(l.id);
        const best = quiz ? mine.get(quiz.id) : undefined;
        const state: QuizState | null = !quiz || !quiz.is_published ? null : best?.passed ? "passed" : best ? "tried" : "not_tried";
        return {
          id: l.id,
          module: l.module_id ? (modules.get(l.module_id) ?? null) : null,
          title: l.title,
          minutes: l.estimated_minutes,
          quiz: isTeacher(ctx) ? (quiz ? `${quiz.xp_reward} XP` : null) : state,
          draft: isTeacher(ctx) && !l.is_published,
        };
      })
      .filter((r) => module === undefined || r.module === module);

    // One link pattern instead of a link on every row: the same information at
    // a fraction of the tokens.
    return { link: link(ctx, "course/{id}"), lessons: rows };
  },
};

const getLessonTool: ToolDef = {
  definition: {
    name: "get_lesson",
    description: "One lesson in full: what it teaches, the practice task and the Urdu recap, and facts about its quiz. Never the quiz questions or answers.",
    input_schema: {
      type: "object",
      properties: { lesson_id: { type: "string", description: "Id from list_lessons." } },
      required: ["lesson_id"],
      additionalProperties: false,
    },
  },
  label: () => "Opened a lesson",
  detail: true,
  run: async (input, ctx) => {
    const { lesson_id } = z.object({ lesson_id: uuid }).parse(input);
    const page = await getLesson(ctx.portalId, lesson_id);
    if (!page) return { found: false };
    const { lesson, quiz, attempts } = page;
    const passed = attempts.some((a) => a.passed);
    return {
      title: lesson.title,
      summary: lesson.summary,
      minutes: lesson.estimated_minutes,
      body: clip(lesson.body_md, 6000),
      practice: clip(lesson.practice_md, 1500),
      urdu: clip(lesson.urdu_md, 1500),
      // How many questions and what it is worth: enough to plan around, nothing to copy.
      quiz: quiz
        ? {
            questions: page.questions.length,
            pass_percent: quiz.pass_percent,
            xp: quiz.xp_reward,
            ...(isTeacher(ctx) ? {} : { mine: passed ? "passed" : attempts.length ? "tried" : "not_tried" }),
          }
        : null,
      next: page.next?.title,
      link: link(ctx, `course/${lesson.id}`),
    };
  },
};

type FeedbackRow = { submission_id: string; decision: string; message: string; created_at: string };
type SubmissionRow = { id: string; assignment_id: string; status: string; assignments: { title: string } | null };

const getMyFeedbackTool: ToolDef = {
  definition: {
    name: "get_my_feedback",
    description: "What the teacher said about the asking student's own submitted work, newest first, with each submission's status.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
  label: () => "Read your feedback",
  audience: "student",
  run: async (_input, ctx) => {
    const supabase = await createClient();
    const { data: subs } = await supabase
      .from("submissions")
      .select("id, assignment_id, status, assignments(title)")
      .eq("portal_id", ctx.portalId)
      .eq("student_id", ctx.userId)
      .order("updated_at", { ascending: false })
      .limit(25)
      .returns<SubmissionRow[]>();
    if (!subs?.length) return { note: "You haven't handed anything in yet." };
    const byId = new Map(subs.map((s) => [s.id, s]));
    const { data: notes } = await supabase
      .from("submission_feedback")
      .select("submission_id, decision, message, created_at")
      .in("submission_id", [...byId.keys()])
      .order("created_at", { ascending: false })
      .limit(10)
      .returns<FeedbackRow[]>();
    if (!notes?.length) return { note: "No feedback yet on the work you've handed in.", handed_in: subs.length };
    return notes.map((f) => {
      const s = byId.get(f.submission_id)!;
      return {
        assignment: s.assignments?.title ?? "an assignment",
        status: s.status,
        decision: f.decision,
        message: f.message === "(no note)" ? null : clip(f.message, 800),
        when: when(f.created_at, ctx),
        link: link(ctx, `a/${s.assignment_id}`),
      };
    });
  },
};

type Option = { id: string; text: string; correct?: boolean };
type KeyedQuestion = { id: string; prompt: string; options: Option[]; explanation: string | null };

/**
 * The questions a student got wrong on an attempt, marked the way submit_quiz
 * marks them: right only when the chosen options are exactly the correct ones.
 * Answers are given as option text, never as letters, because each student saw
 * the options in their own order.
 */
export function missedQuestions(questions: KeyedQuestion[], answers: Record<string, string[]>) {
  const texts = (opts: Option[], ids: string[]) => opts.filter((o) => ids.includes(o.id)).map((o) => o.text);
  return questions
    .map((q) => {
      const chosen = [...(answers[q.id] ?? [])].sort();
      const correct = q.options.filter((o) => o.correct).map((o) => o.id).sort();
      if (chosen.join("|") === correct.join("|")) return null;
      return {
        question: q.prompt,
        you_picked: chosen.length ? texts(q.options, chosen) : ["nothing"],
        right_answer: texts(q.options, correct),
        why: q.explanation,
      };
    })
    .filter((m): m is NonNullable<typeof m> => m !== null);
}

const reviewMyQuizTool: ToolDef = {
  definition: {
    name: "review_my_quiz",
    description: "For a lesson quiz the student has already taken: their latest score and each question they missed, with the right answer and why. Refuses before an attempt.",
    input_schema: {
      type: "object",
      properties: { lesson_id: { type: "string", description: "Id from list_lessons." } },
      required: ["lesson_id"],
      additionalProperties: false,
    },
  },
  label: () => "Reviewed your quiz",
  audience: "student",
  detail: true,
  run: async (input, ctx) => {
    const { lesson_id } = z.object({ lesson_id: uuid }).parse(input);
    const supabase = await createClient();
    const { data: quiz } = await supabase
      .from("course_quizzes")
      .select("id")
      .eq("portal_id", ctx.portalId)
      .eq("lesson_id", lesson_id)
      .maybeSingle<{ id: string }>();
    if (!quiz) return { found: false, note: "That lesson has no quiz." };

    // The student's own client: RLS returns only their own attempts, which is
    // the proof that this is a quiz they have taken.
    const { data: attempt } = await supabase
      .from("course_quiz_attempts")
      .select("score, total, passed, answers, created_at")
      .eq("quiz_id", quiz.id)
      .eq("user_id", ctx.userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle<{ score: number; total: number; passed: boolean; answers: Record<string, string[]>; created_at: string }>();
    if (!attempt) {
      return { not_attempted: true, note: "They haven't taken this quiz yet. Don't reveal answers; offer to explain the lesson or make practice questions." };
    }

    // Only now, and only for this quiz, the answer key.
    const { data: questions } = await createAdminClient()
      .from("course_quiz_questions")
      .select("id, prompt, options, explanation")
      .eq("quiz_id", quiz.id)
      .order("position", { ascending: true })
      .returns<KeyedQuestion[]>();

    const missed = missedQuestions(questions ?? [], attempt.answers ?? {});

    return {
      score: `${attempt.score}/${attempt.total}`,
      passed: attempt.passed,
      taken: when(attempt.created_at, ctx),
      missed,
      link: link(ctx, `course/${lesson_id}`),
    };
  },
};

const listMaterialsTool: ToolDef = {
  definition: {
    name: "list_materials",
    description: "Class materials: resources (links and files) and media (recordings, videos, images), optionally for one class.",
    input_schema: {
      type: "object",
      properties: {
        class_id: { type: "string", description: "Id from list_classes, or 'none' for materials not in a class." },
        kind: { type: "string", enum: ["resource", "media"] },
      },
      additionalProperties: false,
    },
  },
  label: (i) => (i.kind === "media" ? "Checked recordings and media" : "Checked class materials"),
  run: async (input, ctx) => {
    const { class_id, kind } = z
      .object({ class_id: z.union([uuid, z.literal("none")]).optional(), kind: z.enum(["resource", "media"]).optional() })
      .parse(input ?? {});
    const scope: ClassScope = class_id === undefined ? undefined : class_id === "none" ? null : class_id;
    const [resources, media] = await Promise.all([
      kind === "media" ? Promise.resolve([]) : listResources(ctx.portalId, false, scope),
      kind === "resource" ? Promise.resolve([]) : listMedia(ctx.portalId, false, scope),
    ]);
    const teacher = isTeacher(ctx);
    return {
      resources: resources.slice(0, 20).map((r) => ({
        ...(teacher ? { id: r.id, status: r.status } : {}),
        title: r.title,
        type: r.resource_type,
        url: r.url && /^https?:\/\//i.test(r.url) ? r.url : null,
        file: !r.url && !!r.storage_path,
      })),
      media: media.slice(0, 20).map((m) => ({
        ...(teacher ? { id: m.id, status: m.status } : {}),
        title: m.title,
        kind: m.media_type,
        caption: clip(m.caption, 200),
      })),
      pages: { resources: link(ctx, "resources"), media: link(ctx, "media") },
    };
  },
};

export const STUDY_READS: ToolDef[] = [listLessonsTool, getLessonTool, getMyFeedbackTool, reviewMyQuizTool, listMaterialsTool];
