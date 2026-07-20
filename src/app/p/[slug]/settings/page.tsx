import { redirect } from "next/navigation";

// Settings now live inside the unified class hub (Manage → Settings tab).
export default async function SettingsRedirect({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  redirect(`/p/${slug}/manage?tab=settings`);
}
