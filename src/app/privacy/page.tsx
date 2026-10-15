import type { Metadata } from "next";
import Link from "next/link";
import { TopBar } from "@/components/ui/top-bar";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `How ${BRAND.name} collects, uses and protects your data.`,
};

const UPDATED = "October 10, 2026";

export default function PrivacyPage() {
  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-3xl px-6 py-12">
        <header className="mb-10">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Privacy Policy</h1>
          <p className="mt-2 text-sm text-muted-foreground">Last updated {UPDATED}</p>
        </header>

        <div className="space-y-8 text-pretty leading-relaxed text-foreground">
          <section className="space-y-3">
            <p className="text-muted-foreground">
              {BRAND.name} (&ldquo;we&rdquo;, &ldquo;us&rdquo;) is an online classroom where teachers run their
              classes and students join to read along, submit work and earn XP. This
              policy explains what we collect, why, and the choices you have. If
              anything here is unclear, email us at{" "}
              <a href="mailto:wewiselabs@gmail.com" className="font-medium text-primary hover:underline">
                wewiselabs@gmail.com
              </a>
              .
            </p>
          </section>

          <Section title="What we collect">
            <ul className="list-disc space-y-2 pl-5 text-muted-foreground">
              <li>
                <strong className="text-foreground">Account details</strong> — your email address and a display
                name, used to sign you in and show who you are inside a class.
              </li>
              <li>
                <strong className="text-foreground">Guest accounts</strong> — if you start without an account, we
                keep only the name you give us. The account lives in that browser until you save it with an email.
              </li>
              <li>
                <strong className="text-foreground">Class activity</strong> — the classrooms you own or join, the
                content you post, assignment submissions, feedback, and gamification
                data (XP, levels, badges).
              </li>
              <li>
                <strong className="text-foreground">Fees</strong> — if your class uses fees: what is due, the payments you or
                your teacher record, and any payment screenshot you choose to send. Only you and your teachers can see them.
              </li>
              <li>
                <strong className="text-foreground">Images you upload</strong> — profile pictures and class
                cover/icon images you choose to add.
              </li>
              <li>
                <strong className="text-foreground">Basic technical data</strong> — standard logs and security
                information (such as timestamps and rate-limit counters) needed to
                keep accounts safe and the service working.
              </li>
            </ul>
          </Section>

          <Section title="How we use it">
            <ul className="list-disc space-y-2 pl-5 text-muted-foreground">
              <li>To run your classes: sign-in, classrooms, submissions and rewards.</li>
              <li>To keep the service secure and prevent abuse (e.g. rate limiting).</li>
              <li>
                To let teachers keep families informed: a weekly note the teacher sends from their own phone, and a
                private family link that shows a student&rsquo;s classes, work, quiz results and fees. Anyone holding
                the link can open that page, so it is never indexed, and the teacher can turn it off at any time. We
                don&rsquo;t store anyone&rsquo;s phone number for this.
              </li>
              <li>
                To send account and service emails you&rsquo;d expect — email
                verification, password resets, and invite links.
              </li>
              <li>
                In the future we may send occasional product updates or classroom
                tips. We&rsquo;ll only do this with an appropriate lawful basis, and
                every such message will include a clear way to opt out. Essential
                account emails are always sent.
              </li>
            </ul>
          </Section>

          <Section title="What we don't do">
            <p className="text-muted-foreground">
              We do not sell your personal data, and we do not use student work to
              advertise to you. We only share data with the infrastructure providers
              needed to operate the service (see below).
            </p>
          </Section>

          <Section title="Where your data lives">
            <p className="text-muted-foreground">
              Data is stored with our infrastructure providers — Supabase (database,
              authentication, and file storage) and Vercel (application hosting).
              These providers process data on our behalf under their own security and
              privacy commitments.
            </p>
          </Section>

          <Section title="Students, teachers & schools">
            <p className="text-muted-foreground">
              {BRAND.name} is designed for classroom use. Where a school or teacher
              invites students, that school or teacher is responsible for obtaining
              any consent required under local law before students create accounts or
              submit work. Teachers and owners can manage members and remove content
              within their classrooms.
            </p>
          </Section>

          <Section title="Your choices & rights">
            <ul className="list-disc space-y-2 pl-5 text-muted-foreground">
              <li>You can view and update your display name and profile picture at any time.</li>
              <li>You can leave a class, and owners can remove members and delete classrooms.</li>
              <li>
                You can request access to, correction of, or deletion of your personal
                data by emailing{" "}
                <a href="mailto:wewiselabs@gmail.com" className="font-medium text-primary hover:underline">
                  wewiselabs@gmail.com
                </a>
                .
              </li>
            </ul>
          </Section>

          <Section title="Data retention">
            <p className="text-muted-foreground">
              We keep your data for as long as your account is active or as needed to
              provide the service. When you delete your account or a classroom is
              deleted, we remove the associated data within a reasonable period,
              except where we must retain it to meet legal obligations.
            </p>
            <p className="text-muted-foreground">
              A guest account nobody has used for 30 days may be removed with what it made, unless it belongs to a
              class run by a saved account, whose records include it.
            </p>
          </Section>

          <Section title="Changes to this policy">
            <p className="text-muted-foreground">
              We may update this policy as the product grows. When we make material
              changes, we&rsquo;ll update the date above and, where appropriate,
              notify you.
            </p>
          </Section>

          <Section title="Contact">
            <p className="text-muted-foreground">
              Questions or requests? Email{" "}
              <a href="mailto:wewiselabs@gmail.com" className="font-medium text-primary hover:underline">
                wewiselabs@gmail.com
              </a>
              .
            </p>
          </Section>
        </div>

        <div className="mt-12 border-t pt-6">
          <Link href="/" className="text-sm font-medium text-primary hover:underline">
            ← Back to home
          </Link>
        </div>
      </main>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}
