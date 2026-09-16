"use client";

import { useState, useTransition } from "react";
import { Eye, EyeOff, Pencil } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { FieldError, FormError } from "@/components/auth/auth-shell";
import { ContentSheet } from "@/components/content/content-sheet";
import { toast } from "@/components/ui/toast";
import { setQuizPublishedAction, updateLessonAction } from "@/lib/actions/lessons";
import type { Lesson, LessonQuiz } from "@/lib/data/lessons";

/**
 * Editing a lesson in place.
 *
 * The content is imported, so this is for fixing wording rather than writing a
 * lesson from nothing: change a sentence, sharpen the practice task, correct
 * the Urdu, hide it while you work on it. Quiz questions are not edited here.
 */
export function LessonEditor({ portalId, lesson, quiz }: { portalId: string; lesson: Lesson; quiz: LessonQuiz | null }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const toggle = (published: boolean) =>
    start(async () => {
      const res = await updateLessonAction(portalId, lesson.id, { is_published: published });
      toast(res.ok ? (published ? "Visible to students" : "Hidden from students") : res.message, res.ok ? "success" : "error");
    });

  const toggleQuiz = (published: boolean) =>
    start(async () => {
      if (!quiz) return;
      const res = await setQuizPublishedAction(portalId, quiz.id, published);
      toast(res.ok ? (published ? "Quiz is live" : "Quiz hidden") : res.message, res.ok ? "success" : "error");
    });

  return (
    <>
      <div className="inline-flex gap-2">
        <Button size="sm" variant="outline" onClick={() => toggle(!lesson.is_published)} disabled={pending}>
          {lesson.is_published ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
          {lesson.is_published ? "Hide" : "Show"}
        </Button>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Pencil aria-hidden /> Edit lesson
        </Button>
      </div>

      <ContentSheet open={open} onOpenChange={setOpen} title={`Edit ${lesson.title}`}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            setFormError(null);
            setFieldErrors({});
            start(async () => {
              const res = await updateLessonAction(portalId, lesson.id, {
                title: String(fd.get("title") ?? ""),
                summary: String(fd.get("summary") ?? ""),
                body_md: String(fd.get("body_md") ?? ""),
                practice_md: String(fd.get("practice_md") ?? ""),
                urdu_md: String(fd.get("urdu_md") ?? ""),
                estimated_minutes: Number(fd.get("minutes") ?? 0) || null,
              });
              if (res.ok) {
                toast("Lesson saved", "success");
                setOpen(false);
              } else {
                if (res.fieldErrors) setFieldErrors(res.fieldErrors);
                setFormError(res.message);
              }
            });
          }}
        >
          <FormError message={formError} />
          <div className="space-y-1.5">
            <Label htmlFor="title">Title</Label>
            <Input id="title" name="title" defaultValue={lesson.title} required maxLength={200} />
            <FieldError id="title-error" messages={fieldErrors.title} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="summary">One line summary</Label>
            <Input id="summary" name="summary" defaultValue={lesson.summary ?? ""} maxLength={600} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="body_md">The lesson</Label>
            <Textarea id="body_md" name="body_md" rows={14} defaultValue={lesson.body_md} className="font-mono text-[12px]" />
            <p className="text-xs text-muted-foreground">Markdown. Use ``` fences for code.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="practice_md">Your turn</Label>
            <Textarea id="practice_md" name="practice_md" rows={6} defaultValue={lesson.practice_md ?? ""} className="font-mono text-[12px]" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="urdu_md">Urdu recap</Label>
            <Textarea id="urdu_md" name="urdu_md" rows={5} defaultValue={lesson.urdu_md ?? ""} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="minutes">Reading time (minutes)</Label>
            <Input id="minutes" name="minutes" type="number" min={1} max={600} defaultValue={lesson.estimated_minutes ?? ""} />
          </div>

          {quiz ? (
            <label className="flex items-center justify-between gap-4 rounded-md border px-3 py-2.5">
              <span>
                <span className="block text-sm font-medium">Quiz is live</span>
                <span className="block text-xs text-muted-foreground">
                  {quiz.title} · {quiz.xp_reward} XP · pass at {quiz.pass_percent}%
                </span>
              </span>
              <Switch defaultChecked={quiz.is_published} onCheckedChange={toggleQuiz} />
            </label>
          ) : null}

          <div className="sticky bottom-0 -mx-4 mt-4 border-t bg-popover px-4 py-3">
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? "Saving…" : "Save lesson"}
            </Button>
          </div>
        </form>
      </ContentSheet>
    </>
  );
}
