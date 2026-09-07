"use client";

import { useState, useTransition } from "react";
import { Trash2, UserMinus, Ban, type LucideIcon } from "lucide-react";
import { Button } from "./button";
import { Dialog } from "./dialog";
import { toast } from "./toast";
import { cn } from "@/lib/utils";
import type { ActionResult } from "@/lib/errors";

type Variant = "delete" | "remove" | "suspend";

const VARIANTS: Record<
  Variant,
  { Icon: LucideIcon; trigger: string; confirm: string; confirmLabel: string }
> = {
  delete: {
    Icon: Trash2,
    trigger: "text-danger hover:bg-danger/10",
    confirm: "bg-danger text-danger-foreground shadow-elev1 hover:brightness-105",
    confirmLabel: "Delete",
  },
  remove: {
    Icon: UserMinus,
    trigger: "text-danger hover:bg-danger/10",
    confirm: "bg-danger text-danger-foreground shadow-elev1 hover:brightness-105",
    confirmLabel: "Remove",
  },
  suspend: {
    Icon: Ban,
    trigger: "text-warning hover:bg-warning/10",
    confirm: "bg-warning text-warning-foreground shadow-elev1 hover:brightness-105",
    confirmLabel: "Suspend",
  },
};

/**
 * Destructive button that requires confirmation. Variant sets the icon + colour
 * (delete/remove = red, suspend = amber). Runs the given server action on
 * confirm and surfaces failures via toast; calls onDone (e.g. router.refresh) on
 * success.
 */
export function ConfirmButton({
  action,
  onDone,
  variant = "delete",
  label,
  title,
  body,
  confirmLabel,
  icon,
  iconOnly = false,
  size = "sm",
  disabled,
  className,
}: {
  action: () => Promise<ActionResult<unknown>>;
  onDone?: () => void;
  variant?: Variant;
  label?: string;
  title: string;
  body?: React.ReactNode;
  confirmLabel?: string;
  icon?: LucideIcon;
  iconOnly?: boolean;
  size?: "sm" | "default";
  disabled?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const v = VARIANTS[variant];
  const Icon = icon ?? v.Icon;

  function confirm() {
    start(async () => {
      const res = await action();
      if (res.ok) {
        setOpen(false);
        onDone?.();
      } else {
        toast(res.message, "error");
      }
    });
  }

  return (
    <>
      <Button
        type="button"
        size={size}
        variant="ghost"
        disabled={disabled}
        className={cn(v.trigger, className)}
        onClick={() => setOpen(true)}
        aria-label={iconOnly ? label ?? title : undefined}
      >
        <Icon className="h-4 w-4" aria-hidden />
        {!iconOnly && label ? label : null}
      </Button>

      <Dialog open={open} onClose={() => (pending ? undefined : setOpen(false))} title={title}>
        <div className="space-y-4">
          <div className="text-sm text-muted-foreground">
            {body ?? "This can't be undone."}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={pending} className={v.confirm} onClick={confirm}>
              <Icon className="h-4 w-4" aria-hidden /> {pending ? "Working…" : confirmLabel ?? v.confirmLabel}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
