import { redirect } from "next/navigation";
import { portalHref } from "@/lib/portal-nav";

/**
 * The old tabbed "Manage" hub. Its tabs are now real pages — content is edited
 * where it lives (assignments on the assignments page, and so on), and members
 * and settings have their own sections — so this only forwards bookmarks and
 * older notification links to the right place.
 */
type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ManageRedirect({ params, searchParams }: Props) {
  const { slug } = await params;
  const tab = (await searchParams).tab;
  const target = tab === "members" ? "members" : tab === "settings" ? "settings" : "";
  redirect(portalHref(slug, target));
}
