"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, LayoutGrid, LogOut, Save, Settings, Terminal } from "@/components/icons";
import { signoutAction } from "@/lib/actions/auth";
import { publicAssetUrl } from "@/lib/storage-url";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

/**
 * Avatar menu: classrooms, settings, developer console, sign out.
 *
 * A guest signing out loses the account for good (it lives in this browser
 * until it is saved), so for them sign-out asks first and offers saving.
 */
export function AccountMenu({
  displayName,
  email,
  avatarPath,
  isDeveloper = false,
  isGuest = false,
}: {
  displayName: string;
  email: string;
  avatarPath?: string | null;
  isDeveloper?: boolean;
  isGuest?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const avatarUrl = publicAssetUrl(avatarPath ?? null);

  const signOut = () =>
    start(async () => {
      await signoutAction();
      router.push("/");
      router.refresh();
    });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Account menu"
          className="group/account flex items-center gap-1 rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Avatar className="size-9">
            {avatarUrl ? <AvatarImage src={avatarUrl} alt="" /> : null}
            <AvatarFallback className="bg-primary text-[11px] font-semibold text-primary-foreground">
              {initials(displayName)}
            </AvatarFallback>
          </Avatar>
          <ChevronDown aria-hidden className="hidden size-4 text-muted-foreground transition-transform group-data-[state=open]/account:rotate-180 sm:block" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="font-normal">
            <p className="truncate text-sm font-semibold">{displayName}</p>
            <p className="truncate text-xs text-muted-foreground">{isGuest ? "Guest account, not saved yet" : email}</p>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            {isGuest ? (
              <DropdownMenuItem asChild>
                <Link href="/settings/account">
                  <Save aria-hidden /> Save your account
                </Link>
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem asChild>
              <Link href="/me">
                <LayoutGrid aria-hidden /> Your classrooms
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/settings/profile">
                <Settings aria-hidden /> Settings
              </Link>
            </DropdownMenuItem>
            {isDeveloper ? (
              <DropdownMenuItem asChild>
                <Link href="/developer">
                  <Terminal aria-hidden /> Developer console
                </Link>
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            disabled={pending}
            onSelect={(event) => {
              event.preventDefault();
              if (isGuest) setConfirming(true);
              else signOut();
            }}
          >
            <LogOut aria-hidden />
            {pending ? "Signing out…" : "Sign out"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out of this guest account?</AlertDialogTitle>
            <AlertDialogDescription>
              A guest account has no email or password, so once you sign out it can&apos;t be opened again. Anything
              you made in it stays behind. Save the account first to keep it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel asChild>
              <Link href="/settings/account">Save it first</Link>
            </AlertDialogCancel>
            <AlertDialogAction className="bg-danger text-white hover:bg-danger/90" onClick={signOut}>
              Sign out anyway
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
