"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError, FormError } from "@/components/auth/auth-shell";
import { CheckCircle2, FileText, Image, Paperclip, X } from "@/components/icons";
import { createClient } from "@/lib/supabase/client";
import { extOf, formatBytes, kindForExt } from "@/lib/files/kinds";
import { requestUploadTargetsAction, submitAssignmentAction } from "@/lib/actions/submissions";

type Picked = { file: File; problem: string | null };
/** A file already in the student's latest version. */
export type KeptFile = { id: string; original_name: string; size_bytes?: number };

export function SubmitForm({
  assignmentId,
  types,
  hasSubmission,
  allowedExts,
  maxFiles,
  maxBytes,
  previousFiles = [],
  previousText = null,
  previousUrl = null,
}: {
  assignmentId: string;
  types: ("text" | "url" | "file")[];
  hasSubmission: boolean;
  /** Already narrowed to supported kinds (effectiveExts). */
  allowedExts: string[];
  maxFiles: number;
  maxBytes: number;
  /** The latest version's files: a new version starts with them and the student adds or removes. */
  previousFiles?: KeptFile[];
  previousText?: string | null;
  previousUrl?: string | null;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [picked, setPicked] = useState<Picked[]>([]);
  const [done, setDone] = useState(false);
  const takesFiles = types.includes("file") && maxFiles > 0;

  // Starts from the latest version and follows it after each submit refreshes the page.
  const previousKey = previousFiles.map((f) => f.id).join(",");
  const [keptFor, setKeptFor] = useState(previousKey);
  const [kept, setKept] = useState<KeptFile[]>(previousFiles);
  if (keptFor !== previousKey) {
    setKeptFor(previousKey);
    setKept(previousFiles);
  }
  const keptFiles = takesFiles ? kept : [];
  const used = keptFiles.length + picked.length;
  const full = used >= maxFiles;

  // The exact extensions, not kind names: "Images" would promise WebP to a
  // student on an assignment that only takes PNG and JPG.
  const kindsLabel = allowedExts.map((e) => `.${e}`).join(" ");
  // Image types by MIME as well, so a phone offers its photo gallery, not only a file browser.
  const accept = [
    ...new Set(allowedExts.flatMap((e) => (kindForExt(e)?.id === "image" ? [kindForExt(e)!.mime(e), `.${e}`] : [`.${e}`]))),
  ].join(",");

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
    // Copy first: the input's FileList is live, and clearing the input (so the
    // same file can be picked again) empties it.
    const incoming = list ? Array.from(list) : [];
    if (fileRef.current) fileRef.current.value = "";
    if (incoming.length === 0) return;
    setFormError(null);
    const next = [...picked];
    const left: string[] = [];
    for (const file of incoming) {
      if (next.some((p) => p.file.name === file.name && p.file.size === file.size)) continue;
      // Keep what fits and say what didn't, rather than refusing the whole pick.
      if (keptFiles.length + next.length >= maxFiles) left.push(file.name);
      else next.push({ file, problem: check(file) });
    }
    setPicked(next);
    setNotice(
      left.length
        ? `Only ${maxFiles} file${maxFiles === 1 ? "" : "s"} fit on this assignment, so ${left.length === 1 ? `“${left[0]}” was` : `${left.length} files were`} left out. Remove one to swap it in.`
        : null
    );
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
    if (files.length + keptFiles.length > maxFiles) {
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
          // Text and code go up as plain text, never as a page or a script (the
          // server checks this again and fixes it if a browser sends otherwise).
          const ext = extOf(t.storage_path);
          const type = kindForExt(ext)?.mime(ext);
          const contentType = type?.startsWith("text/") ? type : undefined;
          const { error } = await supabase.storage.from("private_files").uploadToSignedUrl(t.storage_path, t.token, files[i]!, contentType ? { contentType } : undefined);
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
      if (keptFiles.length) input.keep_file_ids = keptFiles.map((f) => f.id);

      const res = await submitAssignmentAction(input);
      setStatus(null);
      if (res.ok) {
        setDone(true);
        setPicked([]);
        setNotice(null);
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
        <div className="min-w-0 flex-1">
          <p className="font-medium">Submitted</p>
          <p className="mt-0.5 text-muted-foreground">Your teacher will review it. You&apos;ll get a notification when they do.</p>
          <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => setDone(false)}>
            Change or add files
          </Button>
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
          <Textarea id="text" name="text" rows={5} defaultValue={previousText ?? undefined} />
          <FieldError id="text-error" messages={fieldErrors.text} />
        </div>
      ) : null}
      {types.includes("url") ? (
        <div className="space-y-1.5">
          <Label htmlFor="url">Link</Label>
          <Input id="url" name="url" type="url" placeholder="https://…" defaultValue={previousUrl ?? undefined} />
          <FieldError id="url-error" messages={fieldErrors.url} />
        </div>
      ) : null}
      {takesFiles ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <Label htmlFor="files">Files</Label>
            <span className="text-[12px] text-muted-foreground">
              {kindsLabel} · {used} of {maxFiles} file{maxFiles === 1 ? "" : "s"}
            </span>
          </div>
          <input
            id="files"
            ref={fileRef}
            type="file"
            multiple={maxFiles > 1}
            accept={accept}
            onChange={(e) => addFiles(e.target.files)}
            className="sr-only"
          />
          <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={pending || full}>
            <Paperclip aria-hidden /> {used > 0 ? "Attach more files" : "Attach files"}
          </Button>
          {notice ? (
            <p role="status" className="text-[13px] text-muted-foreground">
              {notice}
            </p>
          ) : null}
          {used > 0 ? (
            <ul className="divide-y rounded-md border">
              {keptFiles.map((f) => (
                <li key={f.id} className="flex items-center gap-2 px-3 py-2 text-[13px]">
                  <FileIcon name={f.original_name} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{f.original_name}</span>
                    <span className="text-muted-foreground">
                      From your last version{f.size_bytes ? ` · ${formatBytes(f.size_bytes)}` : ""}
                    </span>
                  </span>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => {
                      setKept((prev) => prev.filter((k) => k.id !== f.id));
                      setNotice(null);
                    }}
                    disabled={pending}
                    aria-label={`Remove ${f.original_name}`}
                  >
                    <X aria-hidden />
                  </Button>
                </li>
              ))}
              {picked.map((p, i) => (
                <li key={`${p.file.name}-${i}`} className="flex items-center gap-2 px-3 py-2 text-[13px]">
                  <FileIcon name={p.file.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.file.name}</span>
                    <span className={p.problem ? "text-danger" : "text-muted-foreground"}>
                      {p.problem ?? `New · ${formatBytes(p.file.size)}`}
                    </span>
                  </span>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => {
                      setPicked((prev) => prev.filter((_, j) => j !== i));
                      setNotice(null);
                    }}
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
        {status ?? (hasSubmission ? "Submit new version" : "Submit")}
      </Button>
    </form>
  );
}

function FileIcon({ name }: { name: string }) {
  const Icon = kindForExt(extOf(name))?.id === "image" ? Image : FileText;
  return <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />;
}
