"use server";

import { createClient } from "@/lib/supabase/server";
import { AppError, type ActionResult } from "@/lib/errors";
import { portalAction, throwWriteError } from "./portal-action";
import { parseInput, lessonUpdateSchema, quizAnswersSchema, uuid } from "@/lib/validation";
import { requireRole, requireUser } from "@/lib/auth/permissions";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Lessons and quizzes (R2 P15).
 *
 * Taking a quiz is the only thing here a student can do, and it is deliberately
 * thin: the answers go to submit_quiz() in the database, which marks them and
 * decides about XP. Nothing about scoring or XP is decided in this file, so
 * there is nothing here to trick.
 */

const NEEDS_0026 = "Lessons need database migration 0026. Apply it, then try again.";
const missingTable = (e: { code?: string } | null) =>
  e?.code === "42P01" || e?.code === "PGRST205" || e?.code === "PGRST202" || e?.code === "42703";

export type QuizResult = {
  attempt_id: string;
  score: number;
  total: number;
  percent: number;
  passed: boolean;
  xp_awarded: number;
  review: { question_id: string; correct: boolean; correct_option_ids: string[]; explanation: string | null }[];
};

/**
 * Answer a quiz. `answers` is { questionId: [optionId, ...] }.
 *
 * The result comes back from the database with the right answers and an
 * explanation for each question, which is the first moment a student is allowed
 * to see them.
 */
export async function submitQuizAction(portalId: string, quizId: string, answers: unknown): Promise<ActionResult<QuizResult>> {
  return portalAction(portalId, async () => {
    await requireRole(portalId, ["student", "admin", "owner"]);
    const id = parseInput(uuid, quizId);
    const parsed = parseInput(quizAnswersSchema, answers);
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("submit_quiz", { p_quiz: id, p_answers: parsed });
    if (missingTable(error)) throw new AppError("CONFLICT", NEEDS_0026);
    if (error) {
      const message = String(error.message ?? "");
      if (message.includes("FORBIDDEN")) throw new AppError("FORBIDDEN", "This quiz belongs to a classroom you're not in.");
      if (message.includes("NOT_FOUND")) throw new AppError("NOT_FOUND", "That quiz isn't available.");
      if (message.includes("EMPTY_QUIZ")) throw new AppError("CONFLICT", "This quiz has no questions yet.");
      throwWriteError(error, "Could not mark the quiz.");
    }
    return data as QuizResult;
  });
}

async function assertAdmin(portalId: string) {
  await requireRole(portalId, ["admin", "owner"]);
  return requireUser();
}

/** Edit a lesson in place: wording, the practice task, the Urdu recap, or whether students can see it. */
export async function updateLessonAction(portalId: string, lessonId: string, input: unknown): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const id = parseInput(uuid, lessonId);
    const data = parseInput(lessonUpdateSchema, input);
    const supabase = await createClient();
    const patch: Database["public"]["Tables"]["course_lessons"]["Update"] = { updated_by: user.id };
    if (data.title !== undefined) patch.title = data.title;
    if (data.summary !== undefined) patch.summary = data.summary || null;
    if (data.body_md !== undefined) patch.body_md = data.body_md;
    if (data.practice_md !== undefined) patch.practice_md = data.practice_md || null;
    if (data.urdu_md !== undefined) patch.urdu_md = data.urdu_md || null;
    if (data.estimated_minutes !== undefined) patch.estimated_minutes = data.estimated_minutes;
    if (data.is_published !== undefined) patch.is_published = data.is_published;
    const { error } = await supabase.from("course_lessons").update(patch).eq("id", id).eq("portal_id", portalId);
    if (missingTable(error)) throw new AppError("CONFLICT", NEEDS_0026);
    if (error) throwWriteError(error, "Could not save the lesson.");
  });
}

/** Show or hide a lesson's quiz. */
export async function setQuizPublishedAction(portalId: string, quizId: string, published: boolean): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const id = parseInput(uuid, quizId);
    const supabase = await createClient();
    const { error } = await supabase
      .from("course_quizzes")
      .update({ is_published: !!published, updated_by: user.id })
      .eq("id", id)
      .eq("portal_id", portalId);
    if (missingTable(error)) throw new AppError("CONFLICT", NEEDS_0026);
    if (error) throwWriteError(error, "Could not update the quiz.");
  });
}
