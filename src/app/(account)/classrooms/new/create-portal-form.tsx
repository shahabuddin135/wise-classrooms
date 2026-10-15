"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError, FormError } from "@/components/auth/auth-shell";
import { createPortalAction } from "@/lib/actions/portals";

function slugify(v: string) {
  return v
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 40);
}

export function CreatePortalForm() {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [slug, setSlug] = useState("");
  const [created, setCreated] = useState<{ slug: string; classCode: string | null } | null>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    const fd = new FormData(e.currentTarget);
    const input = {
      name: String(fd.get("name") ?? ""),
      slug: String(fd.get("slug") ?? ""),
      description: String(fd.get("description") ?? "") || undefined,
      visibility: String(fd.get("visibility") ?? "private"),
      join_mode: String(fd.get("join_mode") ?? "code"),
      generate_code: fd.get("join_mode") === "code",
    };
    startTransition(async () => {
      const res = await createPortalAction(input);
      if (res.ok) {
        setCreated(res.data);
        return;
      }
      if (res.code === "VALIDATION_ERROR" && res.fieldErrors) setFieldErrors(res.fieldErrors);
      setFormError(res.message);
    });
  }

  if (created) {
    return (
      <div className="space-y-4">
        <div className="rounded-md border border-success/30 bg-success/5 p-4">
          <p className="font-medium text-foreground">Your classroom is ready.</p>
          {created.classCode ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Class code. Share it with your students now, it won&apos;t be shown again:{" "}
              <span className="rounded bg-muted px-2 py-1 font-mono text-base font-semibold text-foreground">
                {created.classCode}
              </span>
            </p>
          ) : null}
        </div>
        <Button asChild className="w-full">
          <Link href={`/p/${created.slug}`}>Open the classroom</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FormError message={formError} />

      <div>
        <Label htmlFor="name">Classroom name</Label>
        <Input
          id="name"
          name="name"
          placeholder="AI Summer Camp, Batch 4"
          required
          onChange={(e) => setSlug((s) => (s ? s : slugify(e.target.value)))}
          aria-invalid={!!fieldErrors.name}
          aria-describedby="name-error"
        />
        <FieldError id="name-error" messages={fieldErrors.name} />
      </div>

      <div>
        <Label htmlFor="slug">Classroom link</Label>
        <div className="flex items-center gap-1">
          <span className="text-sm text-muted-foreground">/p/</span>
          <Input
            id="slug"
            name="slug"
            value={slug}
            onChange={(e) => setSlug(slugify(e.target.value))}
            placeholder="ai-summer-camp"
            required
            aria-invalid={!!fieldErrors.slug}
            aria-describedby="slug-error"
          />
        </div>
        <FieldError id="slug-error" messages={fieldErrors.slug} />
      </div>

      <div>
        <Label htmlFor="description">Short description</Label>
        <textarea
          id="description"
          name="description"
          rows={2}
          className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-base focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="visibility">Visibility</Label>
          <select
            id="visibility"
            name="visibility"
            defaultValue="unlisted"
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-base"
          >
            <option value="public">Public</option>
            <option value="unlisted">Unlisted</option>
            <option value="private">Private</option>
          </select>
        </div>
        <div>
          <Label htmlFor="join_mode">Joining</Label>
          <select
            id="join_mode"
            name="join_mode"
            defaultValue="code"
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-base"
          >
            <option value="open">Open</option>
            <option value="code">Class code</option>
            <option value="invite">Invitation only</option>
            <option value="disabled">Closed</option>
          </select>
        </div>
      </div>

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Creating…" : "Create classroom"}
      </Button>
    </form>
  );
}
