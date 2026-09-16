"use client";

import { useState, useTransition } from "react";
import { Download, Eye, FileText, Image as ImageIcon, Loader2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import { toast } from "@/components/ui/toast";
import { extOf, formatBytes, kindForExt } from "@/lib/files/kinds";
import { getSubmissionFileTextAction, getSubmissionFileUrlAction } from "@/lib/actions/submissions";

/**
 * A submitted file: download it, open it (images), or preview it in place
 * (Markdown and text). Every action re-authorizes on the server and gets a
 * short-lived link (SUB-08); documents always arrive as downloads.
 */
export function FileLink({ fileId, name, sizeBytes }: { fileId: string; name: string; sizeBytes?: number }) {
  const [pending, start] = useTransition();
  const [preview, setPreview] = useState<{ text: string; format: "markdown" | "text"; name: string } | null>(null);
  const kind = kindForExt(extOf(name));
  const previewable = kind?.id === "markdown" || kind?.id === "text";

  function open() {
    // Opened synchronously, inside the click, so pop-up blockers allow it; the
    // signed link is filled in once the server has authorized the request.
    const tab = kind?.inline ? window.open("", "_blank") : null;
    start(async () => {
      const res = await getSubmissionFileUrlAction(fileId);
      if (!res.ok) {
        tab?.close();
        toast(res.message, "error");
        return;
      }
      if (tab) {
        tab.opener = null;
        tab.location.href = res.data.url;
      } else {
        // Served with Content-Disposition: attachment, so this downloads in place.
        window.location.assign(res.data.url);
      }
    });
  }

  function showPreview() {
    start(async () => {
      const res = await getSubmissionFileTextAction(fileId);
      if (res.ok) setPreview(res.data);
      else toast(res.message, "error");
    });
  }

  const Icon = kind?.id === "image" ? ImageIcon : FileText;

  return (
    <>
      <span className="inline-flex max-w-full items-center gap-1 rounded-md border bg-card py-0.5 pr-0.5 pl-2 text-[12px]">
        <Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 truncate font-medium" title={name}>
          {name}
        </span>
        {sizeBytes ? <span className="tabular shrink-0 text-muted-foreground">{formatBytes(sizeBytes)}</span> : null}
        {previewable ? (
          <Button size="icon-sm" variant="ghost" className="size-6" onClick={showPreview} disabled={pending} aria-label={`Preview ${name}`}>
            <Eye aria-hidden />
          </Button>
        ) : null}
        <Button
          size="icon-sm"
          variant="ghost"
          className="size-6"
          onClick={open}
          disabled={pending}
          aria-label={kind?.inline ? `Open ${name}` : `Download ${name}`}
        >
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Download aria-hidden />}
        </Button>
      </span>

      <Dialog open={preview !== null} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-h-[85vh] overflow-hidden sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="truncate pr-6">{preview?.name}</DialogTitle>
            <DialogDescription>{preview?.format === "markdown" ? "Markdown, shown as formatted text" : "Plain text"}</DialogDescription>
          </DialogHeader>
          <div className="scroll-slim -mx-6 max-h-[65vh] overflow-y-auto border-t px-6 pt-3">
            {preview?.format === "markdown" ? (
              <SafeMarkdown source={preview.text} />
            ) : (
              <pre className="font-mono text-[13px] whitespace-pre-wrap break-words">{preview?.text}</pre>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
