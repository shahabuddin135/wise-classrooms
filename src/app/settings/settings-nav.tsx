"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { User, Palette, ShieldAlert } from "@/components/icons";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { href: "/settings/profile", label: "Profile", Icon: User },
  { href: "/settings/appearance", label: "Appearance", Icon: Palette },
  { href: "/settings/account", label: "Account", Icon: ShieldAlert },
];

/** Section rail: a horizontal scroller on phones, a vertical list from md up. */
export function SettingsNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Settings sections" className="mb-4 md:mb-0">
      <ul className="flex gap-1 overflow-x-auto pb-1 scrollbar-none md:flex-col md:overflow-visible md:pb-0 [&::-webkit-scrollbar]:hidden">
        {SECTIONS.map(({ href, label, Icon }) => {
          const active = pathname === href;
          return (
            <li key={href} className="shrink-0 md:shrink">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-md px-3 py-2 font-medium transition-colors",
                  active
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
