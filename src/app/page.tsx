import Link from "next/link";
import { LayoutDashboard, Send, Trophy, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TopBar } from "@/components/ui/top-bar";
import { LogoMark } from "@/components/ui/brand";
import { getUser } from "@/lib/auth/permissions";

const FEATURES = [
  { Icon: LayoutDashboard, title: "One clear page", body: "Announcements, assignments, resources, and media — all in one friendly place." },
  { Icon: Send, title: "Simple submissions", body: "Students submit in a tap, see their status, and get feedback that helps." },
  { Icon: Trophy, title: "Motivating, not noisy", body: "XP, levels, and badges that reward real work — never shame or pressure." },
];

export default async function LandingPage() {
  const user = await getUser();
  return (
    <>
      <TopBar />

      <main className="mx-auto max-w-5xl px-6">
        <section className="flex flex-col items-center gap-7 pb-16 pt-16 text-center sm:pt-24">
          <LogoMark className="h-14 w-14 animate-pop-in" />
          <div className="space-y-4">
            <h1 className="text-balance text-4xl font-bold tracking-tight sm:text-6xl">
              A friendly portal for
              <br className="hidden sm:block" />{" "}
              <span className="bg-gradient-to-r from-g-blue via-g-green to-g-red bg-clip-text text-transparent">
                every classroom
              </span>
            </h1>
            <p className="mx-auto max-w-xl text-pretty text-lg text-muted-foreground">
              Teachers run one mobile-friendly page per class. Share a link so anyone
              can read along — students join to submit work, earn XP, and climb the
              leaderboard.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {user ? (
              <>
                <Button asChild size="lg">
                  <Link href="/me">Go to your portals <ArrowRight className="h-4 w-4" /></Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href="/portals/new">Create a portal</Link>
                </Button>
              </>
            ) : (
              <>
                <Button asChild size="lg">
                  <Link href="/signup">Create a portal</Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href="/login">I have an account</Link>
                </Button>
              </>
            )}
          </div>
        </section>

        <section className="grid gap-4 pb-24 sm:grid-cols-3">
          {FEATURES.map(({ Icon, title, body }) => (
            <div key={title} className="rounded-2xl border bg-card p-6 shadow-elev1">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
                <Icon className="h-5 w-5" aria-hidden />
              </div>
              <h2 className="mt-3 font-semibold">{title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{body}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t py-8 text-center text-sm text-muted-foreground">
        <p>Wise Portals — simple to a child, useful to a teacher, safe to an owner.</p>
        <p className="mt-2">
          <Link href="/privacy" className="font-medium text-primary hover:underline">
            Privacy Policy
          </Link>
        </p>
      </footer>
    </>
  );
}
