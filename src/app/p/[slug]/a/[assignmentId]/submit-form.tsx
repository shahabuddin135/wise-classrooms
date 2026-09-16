"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError, FormError } from "@/components/auth/auth-shell";
import { CheckCircle2, FileText, Paperclip, X } from "@/components/icons";
import { createClient } from "@/lib/supabase/client";
import { extOf, formatBytes, kindForExt } from "@/lib/files/kinds";
import { requestUploadTargetsAction, submitAssignmentAction } from "@/lib/actions/submissions";

type Picked = { file: File; problem: string | null };

export function SubmitForm({
  assignmentId,
  types,
  hasSubmission,
  allowedExts,
  maxFiles,
  maxBytes,
}: {
  assignmentId: string;
  types: ("text" | "url" | "file")[];
  hasSubmission: boolean;
  /** Already narrowed to supported kinds (effectiveExts). */
  allowedExts: string[];
  maxFiles: number;
  maxBytes: number;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [picked, setPicked] = useState<Picked[]>([]);
  const [done, setDone] = useState(false);
  const takesFiles = types.includes("file") && maxFiles > 0;

  // The exact extensions, not kind names: "Images" would promise WebP to a
  // student on an assignment that only takes PNG and JPG.
  const kindsLabel = allowedExts.map((e) => `.${e}`).join(" ");

  // Checked here only so a student hears about a problem before uploading; the
  // server inspects the stored bytes again regardless.
  function check(file: File): string | null {
    const ext = extOf(file.name);
    const kind = kindForExt(ext);
    if (!kind || !allowedExts.includes(ext)) return `.${ext || "?"} files aren't accepted here`;
    const limit = Math.min(maxBytes, kind.maxBytes);
    if (file.size === 0) return "Empty file";
    if (file.size > limit) return `Larger than ${formatBytes(limit)}`;
    return null;
  }

  function addFiles(list: FileList | null) {
    if (!list) return;
    setFormError(null);
    setPicked((prev) => {
      const next = [...prev];
      for (const file of Array.from(list)) {
        if (next.some((p) => p.file.name === file.name && p.file.size === file.size)) continue;
        next.push({ file, problem: check(file) });
      }
      return next;
    });
    if (fileRef.current) fileRef.current.value = "";
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    const fd = new FormData(e.currentTarget);
    const files = takesFiles ? picked.map((p) => p.file) : [];
    if (picked.some((p) => p.problem)) {
      setFormError("Remove the files marked in red first.");
      return;
    }
    if (files.length > maxFiles) {
      setFormError(`You can attach at most ${maxFiles} file${maxFiles === 1 ? "" : "s"}.`);
      return;
    }

    startTransition(async () => {
      // 1) Upload files (if any) to private, server-minted targets.
      const fileMeta: { storage_path: string; original_name: string; mime_type: string; size_bytes: number }[] = [];
      if (files.length > 0) {
        setStatus("Uploading…");
        const targets = await requestUploadTargetsAction({
          assignment_id: assignmentId,
          files: files.map((f) => ({ name: f.name, size_bytes: f.size, mime: f.type || "application/octet-stream" })),
        });
        if (!targets.ok) {
          setStatus(null);
          setFormError(targets.message);
          return;
        }
        const supabase = createClient();
        for (let i = 0; i < files.length; i++) {
          const t = targets.data.uploads[i]!;
          setStatus(files.length > 1 ? `Uploading ${i + 1} of ${files.length}…` : "Uploading…");
          const { error } = await supabase.storage.from("private_files").uploadToSignedUrl(t.storage_path, t.token, files[i]!);
          if (error) {
            setStatus(null);
            setFormError(`“${files[i]!.name}” didn't upload. Check your connection and try again.`);
            return;
          }
          fileMeta.push({
            storage_path: t.storage_path,
            original_name: files[i]!.name,
            mime_type: files[i]!.type || "application/octet-stream",
            size_bytes: files[i]!.size,
          });
        }
      }

      // 2) Create the submission; the server checks each file's contents here.
      setStatus(fileMeta.length ? "Checking files…" : "Submitting…");
      const input: Record<string, unknown> = { assignment_id: assignmentId };
      if (types.includes("text")) input.text = String(fd.get("text") ?? "") || undefined;
      if (types.includes("url")) input.url = String(fd.get("url") ?? "") || undefined;
      if (fileMeta.length) input.files = fileMeta;

      const res = await submitAssignmentAction(input);
      setStatus(null);
      if (res.ok) {
        setDone(true);
        setPicked([]);
        router.refresh();
        return;
      }
      if (res.code === "VALIDATION_ERROR" && res.fieldErrors) setFieldErrors(res.fieldErrors);
      setFormError(res.message);
    });
  }

  if (done) {
    return (
      <div role="status" className="flex items-start gap-3 rounded-md border border-success/30 bg-success/5 p-4 text-[14px]">
        <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
        <div>
          <p className="font-medium">Submitted</p>
          <p className="mt-0.5 text-muted-foreground">Your teacher will review it. You&apos;ll get a notification when they do.</p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FormError message={formError} />
      {types.includes("text") ? (
        <div className="space-y-1.5">
          <Label htmlFor="text">Your response</Label>
          <Textarea id="text" name="text" rows={5} />
          <FieldError id="text-error" messages={fieldErrors.text} />
        </div>
      ) : null}
      {types.includes("url") ? (
        <div className="space-y-1.5">
          <Label htmlFor="url">Link</Label>
          <Input id="url" name="url" type="url" placeholder="https://…" />
          <FieldError id="url-error" messages={fieldErrors.url} />
        </div>
      ) : null}
      {takesFiles ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <Label htmlFor="files">Files</Label>
            <span className="text-[12px] text-muted-foreground">
              {kindsLabel} · up to {maxFiles} file{maxFiles === 1 ? "" : "s"}
            </span>
          </div>
          <input
            id="files"
            ref={fileRef}
            type="file"
            multiple={maxFiles > 1}
            accept={allowedExts.map((e) => `.${e}`).join(",")}
            onChange={(e) => addFiles(e.target.files)}
            className="sr-only"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileRef.current?.click()}
            disabled={pending || picked.length >= maxFiles}
          >
            <Paperclip aria-hidden /> Attach files
          </Button>
          {picked.length > 0 ? (
            <ul className="divide-y rounded-md border">
              {picked.map((p, i) => (
                <li key={`${p.file.name}-${i}`} className="flex items-center gap-2 px-3 py-2 text-[13px]">
                  <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.file.name}</span>
                    <span className={p.problem ? "text-danger" : "text-muted-foreground"}>
                      {p.problem ?? formatBytes(p.file.size)}
                    </span>
                  </span>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => setPicked((prev) => prev.filter((_, j) => j !== i))}
                    disabled={pending}
                    aria-label={`Remove ${p.file.name}`}
                  >
                    <X aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      <Button type="submit" className="w-full" disabled={pending}>
        {status ?? (hasSubmission ? "Resubmit" : "Submit")}
      </Button>
    </form>
  );
}
