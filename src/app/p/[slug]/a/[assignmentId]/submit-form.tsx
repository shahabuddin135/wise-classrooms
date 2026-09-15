"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError, FormError } from "@/components/auth/auth-shell";
import { CheckCircle2 } from "@/components/icons";
import { Confetti } from "@/components/ui/confetti";
import { createClient } from "@/lib/supabase/client";
import { requestUploadTargetsAction, submitAssignmentAction } from "@/lib/actions/submissions";

export function SubmitForm({
  assignmentId,
  types,
  hasSubmission,
}: {
  assignmentId: string;
  types: ("text" | "url" | "file")[];
  hasSubmission: boolean;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [done, setDone] = useState(false);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    const fd = new FormData(e.currentTarget);

    startTransition(async () => {
      // 1) Upload files (if any) to private signed targets.
      let fileMeta: { storage_path: string; original_name: string; mime_type: string; size_bytes: number }[] = [];
      const files = types.includes("file") ? Array.from(fileRef.current?.files ?? []) : [];
      if (files.length > 0) {
        setStatus("Uploading files…");
        const targets = await requestUploadTargetsAction({
          assignment_id: assignmentId,
          files: files.map((f) => ({ name: f.name, size_bytes: f.size, mime: f.type || "application/octet-stream" })),
        });
        if (!targets.ok) { setStatus(null); setFormError(targets.message); return; }
        const supabase = createClient();
        for (let i = 0; i < files.length; i++) {
          const t = targets.data.uploads[i]!;
          const { error } = await supabase.storage.from("private_files").uploadToSignedUrl(t.storage_path, t.token, files[i]!);
          if (error) { setStatus(null); setFormError("A file failed to upload. Please try again."); return; }
          fileMeta.push({
            storage_path: t.storage_path,
            original_name: files[i]!.name,
            mime_type: files[i]!.type || "application/octet-stream",
            size_bytes: files[i]!.size,
          });
        }
      }

      // 2) Create the submission.
      setStatus("Submitting…");
      const input: Record<string, unknown> = { assignment_id: assignmentId };
      if (types.includes("text")) input.text = String(fd.get("text") ?? "") || undefined;
      if (types.includes("url")) input.url = String(fd.get("url") ?? "") || undefined;
      if (fileMeta.length) input.files = fileMeta;

      const res = await submitAssignmentAction(input);
      setStatus(null);
      if (res.ok) { setDone(true); router.refresh(); return; }
      if (res.code === "VALIDATION_ERROR" && res.fieldErrors) setFieldErrors(res.fieldErrors);
      setFormError(res.message);
    });
  }

  if (done) {
    return (
      <div className="relative">
        <Confetti />
        <div role="status" className="animate-pop-in rounded-xl border border-success/30 bg-success/5 p-5 text-sm">
          <p className="flex items-center gap-2 text-lg font-semibold text-foreground">
            <CheckCircle2 className="h-5 w-5 text-success" aria-hidden /> Submitted!
          </p>
          <p className="mt-1 text-muted-foreground">Your teacher will review it soon.</p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FormError message={formError} />
      {types.includes("text") ? (
        <div>
          <Label htmlFor="text">Your response</Label>
          <Textarea id="text" name="text" rows={5} />
          <FieldError id="text-error" messages={fieldErrors.text} />
        </div>
      ) : null}
      {types.includes("url") ? (
        <div>
          <Label htmlFor="url">Link</Label>
          <Input id="url" name="url" type="url" placeholder="https://…" />
          <FieldError id="url-error" messages={fieldErrors.url} />
        </div>
      ) : null}
      {types.includes("file") ? (
        <div>
          <Label htmlFor="files">Files</Label>
          <input
            id="files"
            ref={fileRef}
            type="file"
            multiple
            className="block w-full text-sm text-muted-foreground file:mr-3 file:rounded-full file:border-0 file:bg-primary-soft file:px-4 file:py-2 file:text-sm file:font-medium file:text-primary hover:file:brightness-95"
          />
        </div>
      ) : null}
      <Button type="submit" className="w-full" disabled={pending}>
        {status ?? (hasSubmission ? "Resubmit" : "Submit assignment")}
      </Button>
    </form>
  );
}
