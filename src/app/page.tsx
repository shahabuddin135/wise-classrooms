import Link from "next/link";
import { LayoutDashboard, Send, Trophy, ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TopBar } from "@/components/ui/top-bar";
import { LogoMark } from "@/components/ui/brand";
import { SiteFooter } from "@/components/ui/site-footer";
import { getUser } from "@/lib/auth/permissions";

const FEATURES = [
  {
    Icon: LayoutDashboard,
    title: "One clear page",
    body: "Announcements, assignments, resources, and media — all in one friendly place.",
    tile: "bg-blue-50 text-blue-600",
  },
  {
    Icon: Send,
    title: "Simple submissions",
    body: "Students submit in a tap, see their status, and get feedback that helps.",
    tile: "bg-emerald-50 text-emerald-600",
  },
  {
    Icon: Trophy,
    title: "Motivating, not noisy",
    body: "XP, levels, and badges that reward real work — never shame or pressure.",
    tile: "bg-amber-50 text-amber-600",
  },
];

export default async function LandingPage() {
  const user = await getUser();
  return (
    <>
      <TopBar />

      <main className="relative overflow-hidden">
        {/* Soft brand wash behind the hero */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[26rem] bg-gradient-to-b from-blue-50 via-blue-50/40 to-transparent"
        />

        <section className="mx-auto flex max-w-3xl flex-col items-center gap-6 px-6 pb-16 pt-16 text-center sm:pt-24">
          <LogoMark className="h-16 w-16 animate-pop-in sm:h-20 sm:w-20" />

          <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-sm font-medium text-muted-foreground shadow-sm">
            <Sparkles className="h-4 w-4 text-amber-500" aria-hidden /> Classrooms made simple
          </span>

          <div className="space-y-4">
            <h1 className="text-balance text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
              A friendly classroom{" "}
              <span className="bg-gradient-to-r from-g-blue via-g-green to-g-red bg-clip-text text-transparent">
                for every class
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
                  <Link href="/me">
                    Go to your classrooms <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href="/portals/new">Create a classroom</Link>
                </Button>
              </>
            ) : (
              <>
                <Button asChild size="lg">
                  <Link href="/signup">Create a classroom</Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href="/login">I have an account</Link>
                </Button>
              </>
            )}
          </div>

          <p className="text-xs text-muted-foreground">Free to start · works great on phones</p>
        </section>

        <section className="mx-auto grid max-w-5xl gap-4 px-6 pb-24 sm:grid-cols-3">
          {FEATURES.map(({ Icon, title, body, tile }) => (
            <div
              key={title}
              className="rounded-2xl border bg-card p-6 shadow-elev1 transition-shadow hover:shadow-elev2"
            >
              <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${tile}`}>
                <Icon className="h-6 w-6" aria-hidden />
              </div>
              <h2 className="mt-4 font-semibold">{title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{body}</p>
            </div>
          ))}
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
