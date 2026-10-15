import type { Metadata } from "next";
import { listCategories, pageResources } from "@/lib/data/content";
import { listClassOptions } from "@/lib/data/schedule";
import { parsePage } from "@/lib/data/paging";
import { portalHref } from "@/lib/portal-nav";
import { PageHeader } from "@/components/shell/page-header";
import { ResourceGrid } from "@/components/content/library-grid";
import { NewContentButton } from "@/components/content/content-sheet";
import { Pagination } from "@/components/content/pagination";
import { CategoryFilter } from "@/components/content/category-filter";
import { portalContext } from "../portal-context";

export const metadata: Metadata = { title: "Resources" };

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ResourcesPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const category = typeof sp.category === "string" && sp.category ? sp.category.slice(0, 60) : null;
  const ctx = await portalContext(slug);
  const [list, categories, classes] = await Promise.all([
    pageResources(ctx.portal.id, { ghost: ctx.isGhost, page, category }),
    listCategories(ctx.portal.id, "resources", ctx.isGhost),
    listClassOptions(ctx.portal.id),
  ]);
  const base = portalHref(slug, "resources");

  return (
    <>
      <PageHeader
        crumbs={ctx.crumbs([{ label: "Resources" }])}
        section="resources"
        title="Resources"
        description="Links, documents and tools for the class."
        actions={ctx.isAdmin ? <NewContentButton kind="resource" portalId={ctx.portal.id} classes={classes} /> : null}
      />
      <CategoryFilter basePath={base} categories={categories} active={category} />
      <ResourceGrid portalId={ctx.portal.id} slug={slug} items={list.items} isAdmin={ctx.isAdmin} classes={classes} />
      <Pagination
        page={list.page}
        pageCount={list.pageCount}
        total={list.total}
        basePath={base}
        params={{ category: category ?? undefined }}
        noun="resources"
      />
    </>
  );
}
