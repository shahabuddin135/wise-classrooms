import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";

export const metadata: Metadata = { title: "Check your email" };

export default function VerifyNoticePage() {
  return (
    <AuthShell
      title="Check your email"
      subtitle="We sent you a link to verify your address."
      footer={
        <>
          Already verified?{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <div className="space-y-3 text-sm text-muted-foreground">
        <p>
          Open the email and tap the verification link. Once verified, you can sign
          in, join a class, and submit assignments.
        </p>
        <p>Didn&apos;t get it? Check your spam folder, or try signing up again.</p>
      </div>
    </AuthShell>
  );
}
