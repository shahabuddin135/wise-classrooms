"use client";

import { useTransition } from "react";
import { Paperclip } from "@/components/icons";
import { toast } from "@/components/ui/toast";
import { getSubmissionFileUrlAction } from "@/lib/actions/submissions";

/** Opens a submission file via a short-lived signed URL after authorization (SUB-08). */
export function FileLink({ fileId, name }: { fileId: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await getSubmissionFileUrlAction(fileId);
          if (res.ok) window.open(res.data.url, "_blank", "noopener,noreferrer");
          else toast(res.message, "error");
        })
      }
      className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs font-medium hover:bg-muted disabled:opacity-50"
    >
      <Paperclip className="h-3.5 w-3.5" aria-hidden />
      {pending ? "Opening…" : name}
    </button>
  );
}
