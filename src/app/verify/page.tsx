import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { safeInternalPath } from "@/lib/safe-redirect";
import { ResendVerification } from "./resend-verification";

export const metadata: Metadata = { title: "Check your email" };

function firstParam(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export default async function VerifyNoticePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const email = firstParam(params.email) ?? "";
  const nextParam = firstParam(params.next);
  const safe = safeInternalPath(nextParam, "");
  const next = safe || undefined;
  const signInHref = next ? `/login?next=${encodeURIComponent(next)}` : "/login";

  return (
    <AuthShell
      title="Check your email"
      subtitle="We sent you a link to verify your address."
      footer={
        <>
          Already verified?{" "}
          <Link href={signInHref} className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <div className="space-y-4 text-sm text-muted-foreground">
        <p>
          Open the email and tap the verification link. Once verified, you&rsquo;ll be
          taken straight to your class to submit work and earn XP.
        </p>
        <p>Didn&rsquo;t get it? Check your spam folder, then resend below.</p>
        <ResendVerification initialEmail={email} next={next} />
      </div>
    </AuthShell>
  );
}
