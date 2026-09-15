"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, BadgeCheck, CircleAlert, User } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog } from "@/components/ui/dialog";
import { Chip } from "@/components/ui/chip";
import { Card, CardContent } from "@/components/ui/card";
import { ImageUpload } from "@/components/ui/image-upload";
import { FieldError, FormError } from "@/components/auth/auth-shell";
import { updateProfileAction } from "@/lib/actions/auth";
import { setAvatarAction } from "@/lib/actions/uploads";
import { publicAssetUrl } from "@/lib/storage-url";

export function ProfileCard({
  userId,
  displayName,
  username,
  email,
  verified,
  avatarPath,
}: {
  userId: string;
  displayName: string;
  username: string | null;
  email: string;
  verified: boolean;
  avatarPath: string | null;
}) {
  const avatarUrl = publicAssetUrl(avatarPath);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-soft text-primary">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <User className="h-7 w-7" aria-hidden />
              )}
            </span>
            <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold tracking-tight">{displayName}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="truncate">{email}</span>
              {username ? <span>· @{username}</span> : null}
            </div>
            <div className="mt-2">
              {verified ? (
                <Chip tone="success"><BadgeCheck className="h-3.5 w-3.5" /> Verified</Chip>
              ) : (
                <Chip tone="warning"><CircleAlert className="h-3.5 w-3.5" /> Unverified</Chip>
              )}
            </div>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
            <Pencil className="h-4 w-4" /> Edit
          </Button>
        </div>
      </CardContent>

      <Dialog open={open} onClose={() => setOpen(false)} title="Edit profile">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setFormError(null);
            setFieldErrors({});
            const fd = new FormData(e.currentTarget);
            start(async () => {
              const res = await updateProfileAction({
                display_name: String(fd.get("display_name") ?? ""),
                username: String(fd.get("username") ?? "") || undefined,
              });
              if (res.ok) { setOpen(false); router.refresh(); return; }
              if (res.code === "VALIDATION_ERROR" && res.fieldErrors) setFieldErrors(res.fieldErrors);
              setFormError(res.message);
            });
          }}
        >
          <FormError message={formError} />
          <div>
            <Label>Profile photo</Label>
            <div className="mt-1">
              <ImageUpload
                currentUrl={avatarUrl}
                pathPrefix={`avatars/${userId}`}
                onPersist={(path) => setAvatarAction(path)}
                maxBytes={2 * 1024 * 1024}
                shape="circle"
                label="Change photo"
              />
            </div>
          </div>
          <div>
            <Label htmlFor="display_name">Display name</Label>
            <Input id="display_name" name="display_name" defaultValue={displayName} required aria-invalid={!!fieldErrors.display_name} />
            <FieldError id="dn-err" messages={fieldErrors.display_name} />
          </div>
          <div>
            <Label htmlFor="username">Username (optional)</Label>
            <Input id="username" name="username" defaultValue={username ?? ""} placeholder="lowercase_handle" aria-invalid={!!fieldErrors.username} />
            <FieldError id="un-err" messages={fieldErrors.username} />
          </div>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Saving…" : "Save changes"}
          </Button>
        </form>
      </Dialog>
    </Card>
  );
}
