import Link from "next/link";
import { Poppins, Playfair_Display } from "next/font/google";
import { ArrowRight } from "@/components/icons";
import { getUser } from "@/lib/auth/permissions";

const LOGO = "https://res.cloudinary.com/dqkt0g0he/image/upload/v1784624940/wise-classrooms-logo_n3rt8x.png";
const BG_DESKTOP = "https://res.cloudinary.com/dqkt0g0he/image/upload/v1784625872/bg-desktop-view_gzxtnv.png";
const BG_MOBILE = "https://res.cloudinary.com/dqkt0g0he/image/upload/v1784625869/bg-mobile-view_ksslhu.png";

// The hero's display faces. Loaded here rather than in the root layout so only
// the landing page pays for them; the app itself runs on Inter.
const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-poppins", display: "swap" });
const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["500"],
  style: ["italic"],
  variable: "--font-playfair",
  display: "swap",
});

// Frosted-glass button.
const glass =
  "inline-flex items-center justify-center gap-2 rounded-full border border-white/40 px-7 py-3 text-sm font-medium text-white backdrop-blur-md transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/60";

export default async function LandingPage() {
  const user = await getUser();
  const primary = user
    ? { href: "/me", label: "Go to your classrooms" }
    : { href: "/signup", label: "Create a classroom" };
  const secondary = user
    ? { href: "/portals/new", label: "New classroom" }
    : { href: "/login", label: "I have an account" };

  return (
    <>
      <section
        className={`${poppins.variable} ${playfair.variable} relative flex min-h-svh flex-col overflow-hidden`}
        style={{ fontFamily: "var(--font-poppins), system-ui, sans-serif" }}
      >
        {/* Background — separate art for phone / desktop */}
        {/* eslint-disable @next/next/no-img-element */}
        <img src={BG_MOBILE} alt="" aria-hidden className="absolute inset-0 -z-20 h-full w-full object-cover sm:hidden" />
        <img src={BG_DESKTOP} alt="" aria-hidden className="absolute inset-0 -z-20 hidden h-full w-full object-cover sm:block" />
        {/* eslint-enable @next/next/no-img-element */}
        {/* Soft scrim so the type stays legible over any artwork */}
        <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-b from-black/35 via-black/15 to-black/45" />

        {/* Transparent header (only on this route) */}
        <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-4 sm:px-8 sm:py-6">
          <div className="flex items-center gap-2.5">
            <Link href="/" aria-label="Wise Classrooms" className="inline-flex items-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={LOGO} alt="Wise Classrooms" className="h-9 w-auto drop-shadow-sm sm:h-11" />
            </Link>
            <div className="flex flex-col leading-tight text-white">
              <span className="font-semibold tracking-tight drop-shadow-sm">Wise Classrooms</span>
              <a
                href="https://github.com/shahabuddin135"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] text-white/75 transition-colors hover:text-white"
              >
                by Shahabuddin
              </a>
            </div>
          </div>
          <Link href={user ? "/me" : "/login"} className={`${glass} bg-white/10 px-4 py-2 hover:bg-white/20`}>
            {user ? "Dashboard" : "Sign in"}
          </Link>
        </header>

        {/* Hero — title + short subtitle + two buttons */}
        <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 pb-24 text-center text-white">
          <h1
            className="max-w-4xl text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-6xl"
            style={{ textShadow: "0 2px 24px rgba(0,0,0,0.35)" }}
          >
            Your Classroom Beautifully,
            <span
              className="mt-2 block text-5xl italic leading-[1.05] sm:text-7xl"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif", fontWeight: 500 }}
            >
             Organized.
            </span>
          </h1>

          <p className="mt-6 max-w-lg text-pretty text-base text-white/90 sm:text-lg" style={{ textShadow: "0 1px 12px rgba(0,0,0,0.35)" }}>
            One calm, friendly place for announcements, assignments, resources, and progress.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <Link href={primary.href} className={`${glass} bg-white/25 shadow-[0_8px_30px_rgba(0,0,0,0.25)] hover:bg-white/35`}>
              {primary.label} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link href={secondary.href} className={`${glass} bg-white/10 hover:bg-white/20`}>
              {secondary.label}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
