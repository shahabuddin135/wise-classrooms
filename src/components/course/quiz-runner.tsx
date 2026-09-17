"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ListChecks, RefreshCw, Sparkles, XCircle } from "@/components/icons";
import { ToneBadge, ToneIcon } from "@/components/ui/tone";
import { KIND_TONE } from "@/lib/ui/tones";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/auth/auth-shell";
import { toast } from "@/components/ui/toast";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import { submitQuizAction, type QuizResult } from "@/lib/actions/lessons";
import type { LessonQuiz, QuizAttempt, QuizQuestion } from "@/lib/data/lessons";
import { cn } from "@/lib/utils";

/**
 * Quiz text with `inline code` shown as code rather than as backticks. Text
 * only: the pieces become React strings and <code> elements, never markup.
 */
function QuizText({ text }: { text: string }) {
  const parts = text.split(/(`[^`\n]+`)/g);
  return (
    <>
      {parts.map((part, i) =>
        part.length > 2 && part.startsWith("`") && part.endsWith("`") ? (
          <code key={i} className="rounded bg-tone-soft px-1.5 py-0.5 font-mono text-[0.88em] font-medium text-tone">
            {part.slice(1, -1)}
          </code>
        ) : (
          part
        )
      )}
    </>
  );
}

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
    <section
      aria-labelledby="quiz-title"
      className={cn(KIND_TONE.quiz, "overflow-hidden rounded-lg border border-t-[3px] border-t-tone-fill bg-card")}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-linear-to-r from-tone-soft to-tone-soft/30 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <ToneIcon icon={ListChecks} tone={KIND_TONE.quiz} size="lg" solid />
          <div className="min-w-0">
            <h2 id="quiz-title" className="text-[15px] font-bold">
              {quiz.title}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <ToneBadge tone={KIND_TONE.quiz}>
                {questions.length} question{questions.length === 1 ? "" : "s"}
              </ToneBadge>
              <ToneBadge tone={KIND_TONE.quiz}>Pass at {quiz.pass_percent}%</ToneBadge>
              {quiz.xp_reward > 0 ? (
                <ToneBadge tone={KIND_TONE.xp} icon={Sparkles}>
                  {quiz.xp_reward} XP the first time you pass
                </ToneBadge>
              ) : null}
            </div>
          </div>
        </div>
        {best?.passed && !result ? (
          <ToneBadge tone="tone-150" icon={CheckCircle2} solid>
            Passed {best.score}/{best.total}
          </ToneBadge>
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
              <li key={q.id} className={cn("rounded-md border p-3", !review && chosen.length > 0 && "border-tone-line")}>
                <div className="flex items-start gap-2">
                  <span
                    className={cn(
                      "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold",
                      review
                        ? review.correct
                          ? "tone-150 bg-tone-fill text-tone-on-fill"
                          : "tone-29 bg-tone-fill text-tone-on-fill"
                        : chosen.length > 0
                          ? "bg-tone-fill text-tone-on-fill"
                          : "bg-tone-soft text-tone ring-1 ring-tone-line"
                    )}
                  >
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium">
                      <QuizText text={q.prompt} />
                    </p>
                    {q.kind === "multi" ? (
                      <p className="mt-0.5 text-[12px] text-muted-foreground">Choose all that apply.</p>
                    ) : null}
                    {q.hint && !review ? (
                      <p className="mt-1 text-[12px] text-muted-foreground">
                        Hint: <QuizText text={q.hint} />
                      </p>
                    ) : null}

                    <div className="mt-2 space-y-1.5">
                      {q.options.map((o) => {
                        const picked = chosen.includes(o.id);
                        const isRight = review?.correct_option_ids.includes(o.id) ?? false;
                        return (
                          <label
                            key={o.id}
                            className={cn(
                              "flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 text-[13px] transition-colors",
                              !review && picked && "border-tone-fill bg-tone-soft font-medium",
                              !review && !picked && "hover:border-tone-line hover:bg-tone-soft/40",
                              review && isRight && "border-success/60 bg-success/10 font-medium",
                              review && picked && !isRight && "border-danger/60 bg-danger/10",
                              review && "cursor-default"
                            )}
                          >
                            <input
                              type={q.kind === "multi" ? "checkbox" : "radio"}
                              name={`q-${q.id}`}
                              className="mt-0.5 accent-(--tone-fill)"
                              checked={picked}
                              disabled={!!result || pending}
                              onChange={() => choose(q, o.id)}
                            />
                            <span className="min-w-0 flex-1">
                              <QuizText text={o.text} />
                            </span>
                            {review && isRight ? <CheckCircle2 className="size-4 shrink-0 text-success" aria-label="Correct answer" /> : null}
                            {review && picked && !isRight ? <XCircle className="size-4 shrink-0 text-danger" aria-label="Your answer" /> : null}
                          </label>
                        );
                      })}
                    </div>

                    {review ? (
                      <div
                        className={cn(
                          "mt-2 rounded-md border-l-4 px-3 py-2 text-[13px]",
                          review.correct ? "border-success bg-success/10" : "border-warning bg-warning/10"
                        )}
                      >
                        <p className={cn("inline-flex items-center gap-1.5 font-semibold", review.correct ? "text-success" : "text-warning")}>
                          {review.correct ? <CheckCircle2 className="size-4" aria-hidden /> : <RefreshCw className="size-4" aria-hidden />}
                          {review.correct ? "Correct" : "Not quite"}
                        </p>
                        {review.explanation ? (
                          <p className="mt-0.5 text-muted-foreground">
                            <QuizText text={review.explanation} />
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        {result ? (
          <div
            className={cn(result.passed ? "tone-150" : "tone-70", "rounded-lg border border-tone-line bg-tone-soft/70 p-4")}
            aria-live="polite"
          >
            <p className="flex flex-wrap items-center gap-2 text-[16px] font-bold text-tone">
              {result.passed ? <CheckCircle2 className="size-5" aria-hidden /> : <RefreshCw className="size-5" aria-hidden />}
              {result.score} out of {result.total} ({result.percent}%)
              {result.xp_awarded > 0 ? (
                <ToneBadge tone={KIND_TONE.xp} icon={Sparkles} solid className="animate-xp-pop text-[12px]">
                  +{result.xp_awarded} XP
                </ToneBadge>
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
            <Button onClick={submit} disabled={!ready || pending} className="bg-tone-fill text-tone-on-fill hover:bg-tone-fill/90">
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
