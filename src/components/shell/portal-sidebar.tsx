"use client";

import { Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Star } from "@/components/icons";
import { LogoMark } from "@/components/ui/brand";
import { SECTION_ICON } from "@/components/ui/tone";
import { BRAND } from "@/lib/brand";
import { NAV_TONE_CLASSES, SECTION_TONE } from "@/lib/ui/tones";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import { activeSection, portalHref, visibleNav, type PortalAccess } from "@/lib/portal-nav";
import { cn } from "@/lib/utils";

export type SidebarPortal = {
  slug: string;
  name: string;
  iconUrl: string | null;
  emoji: string | null;
};

export function PortalMark({ portal, className }: { portal: SidebarPortal; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-tone-soft text-tone ring-1 ring-tone-line/60",
        className
      )}
    >
      {portal.iconUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={portal.iconUrl} alt="" className="size-full object-cover" />
      ) : portal.emoji ? (
        <span className="text-sm leading-none">{portal.emoji}</span>
      ) : (
        <BookOpen className="size-4" />
      )}
    </span>
  );
}

/**
 * The classroom's navigation rail.
 *
 * The product's mark sits on top (switching classrooms is the chevron beside
 * the classroom's name on its overview, or "All classrooms"); then the
 * sections in labelled groups, the current one a solid blue block. Collapses to
 * icons on desktop (Ctrl+B, or the rail) and becomes a slide-in sheet on
 * phones. Students keep their level at the bottom, the one place it shows on
 * every page.
 */
export function PortalSidebar({
  portal,
  access,
  progress,
}: {
  portal: SidebarPortal;
  access: PortalAccess;
  progress: { level: number; totalXp: number; pct: number } | null;
}) {
  const pathname = usePathname();
  const active = activeSection(pathname, portal.slug);
  const groups = visibleNav(access);
  const { isMobile, setOpenMobile } = useSidebar();
  // Close the mobile sheet once a destination is chosen.
  const onNavigate = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="px-3 pt-4 pb-3 group-data-[collapsible=icon]:px-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg" tooltip={BRAND.name} className="hover:bg-transparent active:bg-transparent">
              <Link href="/me" onClick={onNavigate} aria-label={`${BRAND.name}, all classrooms`}>
                <LogoMark className="h-7 shrink-0 drop-shadow-none" />
                <span className="truncate text-[19px] font-bold tracking-tight">{BRAND.name}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="gap-0 px-1">
        {groups.map((group, i) => (
          <Fragment key={group.label}>
            {i > 0 ? <SidebarSeparator className="my-2" /> : null}
            <SidebarGroup>
              <SidebarGroupLabel className="text-[11px] font-semibold tracking-[0.1em] uppercase">{group.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="gap-1">
                  {group.items.map((item) => {
                    const Icon = SECTION_ICON[item.key];
                    const isActive = item.key === active;
                    return (
                      <SidebarMenuItem key={item.key} className={SECTION_TONE[item.key]}>
                        <SidebarMenuButton
                          asChild
                          isActive={isActive}
                          tooltip={item.label}
                          className={NAV_TONE_CLASSES}
                        >
                          <Link
                            href={portalHref(portal.slug, item.segment)}
                            onClick={onNavigate}
                            aria-current={isActive ? "page" : undefined}
                            data-tour={item.key === "agent" ? "assistant" : `nav-${item.key}`}
                          >
                            <Icon aria-hidden />
                            <span>{item.label}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </Fragment>
        ))}
      </SidebarContent>

      {progress ? (
        <SidebarFooter className="p-3">
          <Link
            href={portalHref(portal.slug, "leaderboard")}
            onClick={onNavigate}
            data-tour="sidebar-progress"
            className={cn(
              SECTION_TONE.leaderboard,
              "group/progress block rounded-lg border bg-card p-3 shadow-xs transition-colors hover:border-tone-line hover:bg-tone-soft/40 group-data-[collapsible=icon]:hidden"
            )}
          >
            <span className="flex items-center justify-between text-[13px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-tone">
                <Star className="size-4" aria-hidden /> Level {progress.level}
              </span>
              <span className="tabular text-muted-foreground">{progress.totalXp} XP</span>
            </span>
            <span
              className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-label="Progress to the next level"
              aria-valuenow={progress.pct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span className="block h-full rounded-full bg-tone-fill" style={{ width: `${progress.pct}%` }} />
            </span>
          </Link>
        </SidebarFooter>
      ) : null}
      <SidebarRail />
    </Sidebar>
  );
}
