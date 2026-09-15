"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { ActionResult } from "@/lib/errors";

const BUCKET = "public_assets";

/**
 * Pick an image, upload it directly to the public_assets bucket (storage RLS
 * enforces who may write where), then persist its path via `onPersist`.
 */
export function ImageUpload({
  currentUrl,
  pathPrefix,
  onPersist,
  maxBytes,
  shape = "square",
  label = "Upload image",
}: {
  currentUrl: string | null;
  pathPrefix: string;
  onPersist: (path: string) => Promise<ActionResult>;
  maxBytes: number;
  shape?: "circle" | "square" | "wide";
  label?: string;
}) {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(currentUrl);

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) { setError("Please choose an image file."); return; }
    if (file.size > maxBytes) { setError(`Image must be under ${Math.round(maxBytes / 1024 / 1024)} MB.`); return; }

    const ext = (file.name.split(".").pop() ?? "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
    const path = `${pathPrefix}/${crypto.randomUUID()}.${ext}`;
    const localUrl = URL.createObjectURL(file);
    setPreview(localUrl);

    start(async () => {
      const supabase = createClient();
      const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type,
      });
      if (upErr) { setError("Upload failed. Please try again."); setPreview(currentUrl); return; }
      const res = await onPersist(path);
      if (!res.ok) { setError(res.message); setPreview(currentUrl); return; }
      router.refresh();
    });
  }

  const box =
    shape === "wide" ? "aspect-4/1 w-full rounded-xl"
    : shape === "circle" ? "h-20 w-20 rounded-full"
    : "h-20 w-20 rounded-2xl";

  return (
    <div className={cn("flex gap-4", shape === "wide" ? "flex-col" : "items-center")}>
      <div className={cn("relative shrink-0 overflow-hidden border bg-muted", box)}>
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
            <ImagePlus className="h-6 w-6" aria-hidden />
          </div>
        )}
        {pending ? (
          <div className="absolute inset-0 flex items-center justify-center bg-background/60">
            <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden />
          </div>
        ) : null}
      </div>
      <div>
        <input ref={ref} type="file" accept="image/*" className="hidden" onChange={onFile} aria-label={label} />
        <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => ref.current?.click()}>
          <ImagePlus className="h-4 w-4" /> {pending ? "Uploading…" : label}
        </Button>
        {error ? <p className="mt-1 text-sm text-danger" role="alert">{error}</p> : null}
      </div>
    </div>
  );
}
