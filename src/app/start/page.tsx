import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { GuestStart } from "@/components/auth/guest-start";
import { getUser } from "@/lib/auth/permissions";
import { safeInternalPath } from "@/lib/safe-redirect";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Try it free" };

function firstParam(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/**
 * Start without an account (MEMORY D46): a name and one choice.
 *
 * Linked from the landing page, the sign-in pages and a class's join and
 * invite pages. Someone already signed in has nothing to start, so they go on
 * to where they were heading.
 */
export default async function StartPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = safeInternalPath(firstParam(params.next), "") || undefined;
  if (await getUser()) redirect(next ?? "/me");

  const intentParam = firstParam(params.intent);
  const intent = intentParam === "teach" || intentParam === "learn" ? intentParam : undefined;
  const loginHref = next ? `/login?next=${encodeURIComponent(next)}` : "/login";
  const signupHref = next ? `/signup?next=${encodeURIComponent(next)}` : "/signup";

  return (
    <AuthShell
      title={`Try ${BRAND.name}`}
      subtitle="Start in seconds. Save your account whenever you want to keep it."
      footer={
        <>
          Have an account?{" "}
          <Link href={loginHref} className="font-medium text-primary hover:underline">
            Sign in
          </Link>{" "}
          or{" "}
          <Link href={signupHref} className="font-medium text-primary hover:underline">
            create one
          </Link>
        </>
      }
    >
      <GuestStart next={next} intent={intent} />
    </AuthShell>
  );
}
