"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LayoutGrid, LogOut, Settings, Terminal } from "@/components/icons";
import { signoutAction } from "@/lib/actions/auth";
import { publicAssetUrl } from "@/lib/storage-url";

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

/** Avatar dropdown: profile, my portals, sign out. Available on every page. */
export function AccountMenu({
  displayName,
  email,
  avatarPath,
  isDeveloper = false,
}: {
  displayName: string;
  email: string;
  avatarPath?: string | null;
  isDeveloper?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  const avatarUrl = publicAssetUrl(avatarPath ?? null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-elev1 ring-2 ring-transparent transition hover:brightness-105 focus-visible:outline-hidden focus-visible:ring-ring"
      >
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          initials(displayName)
        )}
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-60 origin-top-right animate-pop-in overflow-hidden rounded-2xl border bg-card shadow-elev2"
        >
          <div className="border-b px-4 py-3">
            <p className="truncate text-sm font-semibold">{displayName}</p>
            <p className="truncate text-xs text-muted-foreground">{email}</p>
          </div>
          <div className="p-1.5">
            <MenuLink href="/me" onClick={() => setOpen(false)} icon={<LayoutGrid className="h-4 w-4" />}>
              Your classrooms
            </MenuLink>
            <MenuLink href="/settings/profile" onClick={() => setOpen(false)} icon={<Settings className="h-4 w-4" />}>
              Settings
            </MenuLink>
            {isDeveloper ? (
              <MenuLink href="/developer" onClick={() => setOpen(false)} icon={<Terminal className="h-4 w-4" />}>
                Developer console
              </MenuLink>
            ) : null}
            <button
              role="menuitem"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  await signoutAction();
                  setOpen(false);
                  router.push("/");
                  router.refresh();
                })
              }
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-danger hover:bg-danger/10 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" />
              {pending ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function MenuLink({
  href,
  icon,
  children,
  onClick,
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <Link
      role="menuitem"
      href={href}
      onClick={onClick}
      className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-foreground hover:bg-muted"
    >
      {icon}
      {children}
    </Link>
  );
}
