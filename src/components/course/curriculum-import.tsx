"use client";

import { useState, useTransition } from "react";
import { GraduationCap } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "@/components/ui/toast";
import { importCurriculumAction } from "@/lib/actions/curriculum";

/**
 * Loading the bundled course into this classroom.
 *
 * The numbers are passed in from the server so the confirmation says exactly
 * what is about to happen, and the wording is explicit that running it again
 * updates rather than duplicates, because that is the question a teacher will
 * have the second time they see this button.
 */
export function CurriculumImport({
  portalId,
  summary,
  alreadyImported,
}: {
  portalId: string;
  summary: { modules: number; lessons: number; quizzes: number; questions: number; projects: number; quizXp: number; projectXp: number };
  alreadyImported: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)} disabled={pending}>
        <GraduationCap aria-hidden /> {alreadyImported ? "Update curriculum" : "Load curriculum"}
      </Button>

      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{alreadyImported ? "Update the curriculum?" : "Load the curriculum?"}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-[13px]">
                <p>
                  This puts <strong>Build a Real AI Agent</strong> into this classroom: {summary.modules} modules,{" "}
                  {summary.lessons} lessons, {summary.quizzes} quizzes with {summary.questions} questions, and{" "}
                  {summary.projects} projects as draft assignments.
                </p>
                <p>
                  Students can read every lesson straight away. Quizzes are worth {summary.quizXp} XP in total, awarded the
                  first time each one is passed. The projects stay as drafts until you set a deadline and publish them.
                </p>
                <p className="text-muted-foreground">
                  {alreadyImported
                    ? "Lessons that are already here are updated in place. Nothing is duplicated, and quiz history is kept."
                    : "You can run this again later to pick up edits. Nothing gets duplicated."}
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Not now</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                start(async () => {
                  const res = await importCurriculumAction(portalId);
                  if (res.ok) {
                    toast(`${res.data.lessons} lessons and ${res.data.questions} quiz questions ready`, "success");
                    setOpen(false);
                  } else {
                    toast(res.message, "error");
                  }
                });
              }}
              disabled={pending}
            >
              {pending ? "Loading…" : alreadyImported ? "Update it" : "Load it"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
