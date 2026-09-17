import { Fragment } from "react";
import Link from "next/link";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { SECTION_ICON, ToneIcon } from "@/components/ui/tone";
import type { AppIcon } from "@/components/icons";
import type { PortalSectionKey } from "@/lib/portal-nav";
import { SECTION_TONE } from "@/lib/ui/tones";
import { cn } from "@/lib/utils";

export type Crumb = { label: string; href?: string };

/**
 * Top of every page: breadcrumbs, title, one-line description, actions.
 *
 * Breadcrumbs are rendered by the page on the server, so dynamic names (a class
 * or assignment title) are right on first paint instead of flashing a generic
 * label. On phones only the parent crumb shows, as a back link — a full trail
 * wraps badly on a narrow screen.
 */
export function PageHeader({
  crumbs,
  title,
  description,
  actions,
  className,
  section,
  icon,
  tone,
  eyebrow,
}: {
  crumbs: Crumb[];
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  /** Which part of the classroom this is: sets the icon and colour together. */
  section?: PortalSectionKey;
  /** Or set them yourself, for pages that are not a section (a lesson, a class). */
  icon?: AppIcon;
  tone?: string;
  /** A small coloured label above the title, such as "World 3 · Lesson 14". */
  eyebrow?: React.ReactNode;
}) {
  const parent = [...crumbs].reverse().find((c) => c.href);
  const Icon = icon ?? (section ? SECTION_ICON[section] : undefined);
  const hue = tone ?? (section ? SECTION_TONE[section] : undefined);

  return (
    <div className={cn("mb-5 flex flex-col gap-3 sm:mb-6", className)}>
      {crumbs.length > 0 ? (
        <Breadcrumb>
          <BreadcrumbList className="hidden text-[13px] sm:flex">
            {crumbs.map((crumb, i) => {
              const last = i === crumbs.length - 1;
              return (
                <Fragment key={`${crumb.label}-${i}`}>
                  <BreadcrumbItem className="max-w-[16rem]">
                    {last || !crumb.href ? (
                      <BreadcrumbPage className="truncate">{crumb.label}</BreadcrumbPage>
                    ) : (
                      <BreadcrumbLink asChild>
                        <Link href={crumb.href} className="truncate">
                          {crumb.label}
                        </Link>
                      </BreadcrumbLink>
                    )}
                  </BreadcrumbItem>
                  {!last ? <BreadcrumbSeparator /> : null}
                </Fragment>
              );
            })}
          </BreadcrumbList>
          {parent?.href ? (
            <BreadcrumbList className="text-[13px] sm:hidden">
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href={parent.href}>← {parent.label}</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
            </BreadcrumbList>
          ) : null}
        </Breadcrumb>
      ) : null}

      <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", hue)}>
        <div className="flex min-w-0 items-start gap-3">
          {Icon && hue ? <ToneIcon icon={Icon} tone={hue} size="lg" className="mt-0.5 hidden sm:inline-flex" /> : null}
          <div className="min-w-0">
            {eyebrow ? (
              <p className="mb-0.5 text-[11px] font-semibold uppercase tracking-wider text-tone">{eyebrow}</p>
            ) : null}
            <h1 className="truncate text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
            {description ? <p className="mt-1 text-muted-foreground">{description}</p> : null}
          </div>
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

/** A titled panel inside a page — the building block for dashboard sections. */
export function Panel({
  title,
  description,
  actions,
  children,
  className,
  bodyClassName,
  id,
  tone,
  icon,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
  /**
   * Colours the panel's header and top edge, so a page with several panels
   * reads as distinct blocks: work, materials, recordings.
   */
  tone?: string;
  icon?: AppIcon;
}) {
  return (
    <section
      id={id}
      className={cn("overflow-hidden rounded-lg border bg-card", tone && [tone, "border-t-[3px] border-t-tone-fill"], className)}
    >
      {title ? (
        <header className={cn("flex items-center justify-between gap-3 border-b px-4 py-3", tone && "bg-tone-soft/50")}>
          <div className="flex min-w-0 items-center gap-2.5">
            {icon && tone ? <ToneIcon icon={icon} tone={tone} size="sm" /> : null}
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold">{title}</h2>
              {description ? <p className="truncate text-xs text-muted-foreground">{description}</p> : null}
            </div>
          </div>
          {actions ? <div className="flex shrink-0 items-center gap-1.5">{actions}</div> : null}
        </header>
      ) : null}
      <div className={cn(bodyClassName ?? "p-4")}>{children}</div>
    </section>
  );
}

/** Calm empty state: an icon, what's missing, and what to do about it. */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
  tone,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  /** Tint the icon in the colour of what is missing. */
  tone?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-10 text-center", tone, className)}>
      {icon ? (
        <span
          className={cn(
            "flex size-12 items-center justify-center rounded-full [&_svg]:size-6",
            tone ? "bg-tone-soft text-tone ring-4 ring-tone-soft/40" : "bg-muted text-muted-foreground"
          )}
        >
          {icon}
        </span>
      ) : null}
      <p className="mt-3 font-medium">{title}</p>
      {description ? <p className="mt-1 max-w-sm text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
