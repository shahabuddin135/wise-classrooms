"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, RefreshCw, Sparkles, XCircle } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/auth/auth-shell";
import { toast } from "@/components/ui/toast";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import { submitQuizAction, type QuizResult } from "@/lib/actions/lessons";
import type { LessonQuiz, QuizAttempt, QuizQuestion } from "@/lib/data/lessons";
import { cn } from "@/lib/utils";

/**
 * A mini quiz at the end of a lesson.
 *
 * Nothing here knows the right answers. The options arrive without them, the
 * marking happens in the database, and the answers plus explanations only come
 * back in the result. So "view source" tells a student nothing, and the XP is
 * awarded where it cannot be faked.
 *
 * You can retake a quiz as often as you like. The XP lands the first time you
 * pass, because the point is to learn it, not to be quick about it.
 */
export function QuizRunner({
  portalId,
  quiz,
  questions,
  best,
  isTeacher,
}: {
  portalId: string;
  quiz: LessonQuiz;
  questions: QuizQuestion[];
  best: QuizAttempt | null;
  isTeacher: boolean;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const answered = questions.filter((q) => (answers[q.id] ?? []).length > 0).length;
  const ready = answered === questions.length;
  const byQuestion = new Map(result?.review.map((r) => [r.question_id, r]) ?? []);

  const choose = (question: QuizQuestion, optionId: string) => {
    if (result) return;
    setAnswers((prev) => {
      const current = prev[question.id] ?? [];
      if (question.kind === "multi") {
        return { ...prev, [question.id]: current.includes(optionId) ? current.filter((o) => o !== optionId) : [...current, optionId] };
      }
      return { ...prev, [question.id]: [optionId] };
    });
  };

  const submit = () => {
    setError(null);
    start(async () => {
      const res = await submitQuizAction(portalId, quiz.id, answers);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      setResult(res.data);
      if (res.data.xp_awarded > 0) toast(`Passed. ${res.data.xp_awarded} XP added.`, "success");
      else if (res.data.passed) toast("Passed.", "success");
      // The header's XP and the course list both change when this lands.
      router.refresh();
    });
  };

  const again = () => {
    setResult(null);
    setAnswers({});
  };

  return (
    <section aria-labelledby="quiz-title" className="rounded-lg border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
        <div className="min-w-0">
          <h2 id="quiz-title" className="text-[15px] font-semibold">
            {quiz.title}
          </h2>
          <p className="text-[12px] text-muted-foreground">
            {questions.length} question{questions.length === 1 ? "" : "s"} · pass at {quiz.pass_percent}%
            {quiz.xp_reward > 0 ? ` · ${quiz.xp_reward} XP the first time you pass` : ""}
          </p>
        </div>
        {best?.passed && !result ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-[12px] font-semibold text-success">
            <CheckCircle2 className="size-3.5" aria-hidden /> Passed {best.score}/{best.total}
          </span>
        ) : null}
      </div>

      <div className="space-y-4 p-4">
        {quiz.intro ? <p className="text-[13px] text-muted-foreground">{quiz.intro}</p> : null}
        {isTeacher ? (
          <p className="rounded-md border bg-muted/40 px-3 py-2 text-[12px] text-muted-foreground">
            You are seeing this as a teacher. You can answer it to check the questions; teachers never earn XP.
          </p>
        ) : null}
        <FormError message={error} />

        <ol className="space-y-4">
          {questions.map((q, i) => {
            const chosen = answers[q.id] ?? [];
            const review = byQuestion.get(q.id);
            return (
              <li key={q.id} className="rounded-md border p-3">
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-[12px] font-semibold">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium">{q.prompt}</p>
                    {q.kind === "multi" ? (
                      <p className="mt-0.5 text-[12px] text-muted-foreground">Choose all that apply.</p>
                    ) : null}
                    {q.hint && !review ? <p className="mt-1 text-[12px] text-muted-foreground">Hint: {q.hint}</p> : null}

                    <div className="mt-2 space-y-1.5">
                      {q.options.map((o) => {
                        const picked = chosen.includes(o.id);
                        const isRight = review?.correct_option_ids.includes(o.id) ?? false;
                        return (
                          <label
                            key={o.id}
                            className={cn(
                              "flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 text-[13px] transition-colors",
                              !review && picked && "border-primary bg-primary-soft",
                              !review && !picked && "hover:bg-accent",
                              review && isRight && "border-success/50 bg-success/10",
                              review && picked && !isRight && "border-danger/50 bg-danger/10",
                              review && "cursor-default"
                            )}
                          >
                            <input
                              type={q.kind === "multi" ? "checkbox" : "radio"}
                              name={`q-${q.id}`}
                              className="mt-0.5 accent-primary"
                              checked={picked}
                              disabled={!!result || pending}
                              onChange={() => choose(q, o.id)}
                            />
                            <span className="min-w-0 flex-1">{o.text}</span>
                            {review && isRight ? <CheckCircle2 className="size-4 shrink-0 text-success" aria-label="Correct answer" /> : null}
                            {review && picked && !isRight ? <XCircle className="size-4 shrink-0 text-danger" aria-label="Your answer" /> : null}
                          </label>
                        );
                      })}
                    </div>

                    {review ? (
                      <div className={cn("mt-2 rounded-md px-3 py-2 text-[13px]", review.correct ? "bg-success/10" : "bg-muted")}>
                        <p className="font-medium">{review.correct ? "Correct" : "Not quite"}</p>
                        {review.explanation ? <p className="mt-0.5 text-muted-foreground">{review.explanation}</p> : null}
                      </div>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        {result ? (
          <div className="rounded-md border p-3" aria-live="polite">
            <p className="flex flex-wrap items-center gap-2 text-[15px] font-semibold">
              {result.passed ? <CheckCircle2 className="size-4 text-success" aria-hidden /> : <RefreshCw className="size-4 text-warning" aria-hidden />}
              {result.score} out of {result.total} ({result.percent}%)
              {result.xp_awarded > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[12px] text-primary">
                  <Sparkles className="size-3.5" aria-hidden /> +{result.xp_awarded} XP
                </span>
              ) : null}
            </p>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {result.passed
                ? "Nice work. Read the explanations above to lock it in."
                : "Read the explanations above, then try again. There is no limit on attempts."}
            </p>
            <Button variant="outline" size="sm" className="mt-3" onClick={again}>
              <RefreshCw aria-hidden /> Try again
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={submit} disabled={!ready || pending}>
              {pending ? "Checking…" : "Check my answers"}
            </Button>
            <span className="text-[12px] text-muted-foreground">
              {answered} of {questions.length} answered
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
