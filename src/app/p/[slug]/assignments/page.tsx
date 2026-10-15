import type { Metadata } from "next";
import { pageAssignments } from "@/lib/data/assignments";
import { listClassOptions } from "@/lib/data/schedule";
import { parsePage } from "@/lib/data/paging";
import { portalHref } from "@/lib/portal-nav";
import { PageHeader } from "@/components/shell/page-header";
import { AssignmentList } from "@/components/content/assignment-list";
import { NewContentButton } from "@/components/content/content-sheet";
import { Pagination } from "@/components/content/pagination";
import { portalContext } from "../portal-context";

export const metadata: Metadata = { title: "Assignments" };

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AssignmentsPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const page = parsePage((await searchParams).page);
  const ctx = await portalContext(slug);
  const [list, classes] = await Promise.all([
    pageAssignments(ctx.portal.id, { ghost: ctx.isGhost, page }),
    listClassOptions(ctx.portal.id),
  ]);

  return (
    <>
      <PageHeader
        crumbs={ctx.crumbs([{ label: "Assignments" }])}
        section="assignments"
        title="Assignments"
        description={ctx.isAdmin ? "Set work, track submissions and review." : "Your work, soonest deadline first."}
        actions={ctx.isAdmin ? <NewContentButton kind="assignment" portalId={ctx.portal.id} classes={classes} /> : null}
      />
      <AssignmentList
        portalId={ctx.portal.id}
        slug={slug}
        items={list.items}
        isAdmin={ctx.isAdmin}
        classes={classes}
        serverNow={Date.now()}
      />
      <Pagination
        page={list.page}
        pageCount={list.pageCount}
        total={list.total}
        basePath={portalHref(slug, "assignments")}
        noun="assignments"
      />
    </>
  );
}
