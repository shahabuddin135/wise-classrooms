"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, CircleAlert } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ImageUpload } from "@/components/ui/image-upload";
import { FieldError, FormError } from "@/components/auth/auth-shell";
import { Panel } from "@/components/shell/page-header";
import { toast } from "@/components/ui/toast";
import { updateProfileAction } from "@/lib/actions/auth";
import { setAvatarAction } from "@/lib/actions/uploads";
import { publicAssetUrl } from "@/lib/storage-url";

/**
 * Profile settings, edited in place: photo on its own (it saves as soon as it
 * uploads), then name and handle with one Save that only lights up once
 * something has actually changed.
 */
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
  const [pending, start] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [name, setName] = useState(displayName);
  const [handle, setHandle] = useState(username ?? "");
  const dirty = name.trim() !== displayName || handle.trim() !== (username ?? "");

  return (
    <div className="space-y-4">
      <Panel title="Photo" description="Shown next to your name in classes">
        <ImageUpload
          currentUrl={avatarUrl}
          pathPrefix={`avatars/${userId}`}
          onPersist={(path) => setAvatarAction(path)}
          maxBytes={2 * 1024 * 1024}
          shape="circle"
          label="Change photo"
        />
      </Panel>

      <Panel title="Details">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setFormError(null);
            setFieldErrors({});
            start(async () => {
              const res = await updateProfileAction({
                display_name: name,
                username: handle.trim() || undefined,
              });
              if (res.ok) {
                toast("Profile saved", "success");
                router.refresh();
                return;
              }
              if (res.code === "VALIDATION_ERROR" && res.fieldErrors) setFieldErrors(res.fieldErrors);
              setFormError(res.message);
            });
          }}
        >
          <FormError message={formError} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="display_name">Display name</Label>
              <Input
                id="display_name"
                name="display_name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                aria-invalid={!!fieldErrors.display_name}
                aria-describedby="dn-err"
              />
              <FieldError id="dn-err" messages={fieldErrors.display_name} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="username">
                Username <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="username"
                name="username"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="lowercase_handle"
                aria-invalid={!!fieldErrors.username}
                aria-describedby="un-err"
              />
              <FieldError id="un-err" messages={fieldErrors.username} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email-ro">Email</Label>
            <div className="flex items-center gap-2">
              <Input id="email-ro" value={email} readOnly disabled className="max-w-sm" />
              {verified ? (
                <Badge variant="outline" className="text-success">
                  <BadgeCheck aria-hidden /> Verified
                </Badge>
              ) : (
                <Badge variant="outline" className="text-warning">
                  <CircleAlert aria-hidden /> Unverified
                </Badge>
              )}
            </div>
            <p className="text-[12px] text-muted-foreground">Never shown to classmates or teachers.</p>
          </div>

          <div className="flex justify-end gap-2 border-t pt-4">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!dirty || pending}
              onClick={() => {
                setName(displayName);
                setHandle(username ?? "");
                setFieldErrors({});
                setFormError(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={!dirty || pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
          </div>
        </form>
      </Panel>
    </div>
  );
}
