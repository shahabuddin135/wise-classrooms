import type { Metadata } from "next";
import { pageAnnouncements } from "@/lib/data/content";
import { parsePage } from "@/lib/data/paging";
import { portalHref } from "@/lib/portal-nav";
import { PageHeader } from "@/components/shell/page-header";
import { AnnouncementList } from "@/components/content/announcement-list";
import { NewContentButton } from "@/components/content/content-sheet";
import { Pagination } from "@/components/content/pagination";
import { portalContext } from "../portal-context";

export const metadata: Metadata = { title: "Announcements" };

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AnnouncementsPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const page = parsePage((await searchParams).page);
  const ctx = await portalContext(slug);
  const list = await pageAnnouncements(ctx.portal.id, { ghost: ctx.isGhost, page, pageSize: 15 });

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        crumbs={ctx.crumbs([{ label: "Announcements" }])}
        section="announcements"
        title="Announcements"
        description="Pinned notices first, then the newest."
        actions={ctx.isAdmin ? <NewContentButton kind="announcement" portalId={ctx.portal.id} /> : null}
      />
      <AnnouncementList portalId={ctx.portal.id} items={list.items} isAdmin={ctx.isAdmin} />
      <Pagination
        page={list.page}
        pageCount={list.pageCount}
        total={list.total}
        basePath={portalHref(slug, "announcements")}
        noun="announcements"
      />
    </div>
  );
}
