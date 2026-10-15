import Link from "next/link";
import { Poppins, Playfair_Display } from "next/font/google";
import {
  ArrowRight,
  Assistant,
  BookOpen,
  CalendarClock,
  Check,
  ClipboardList,
  Link2,
  NotePen,
  Presentation,
  Users,
  Wallet,
  WhatsApp,
  X,
  type AppIcon,
} from "@/components/icons";
import { SiteFooter } from "@/components/ui/site-footer";
import { NotePhone } from "@/components/landing/note-phone";
import { getUser } from "@/lib/auth/permissions";
import { draftNote } from "@/lib/week/note";
import { formatMoney } from "@/lib/fees/money";
import { BRAND } from "@/lib/brand";

const CLOUDINARY = "https://res.cloudinary.com/dqkt0g0he/image/upload";
// f_auto,q_auto lets Cloudinary send WebP/AVIF at a sensible quality, sized per
// screen: a cheap phone downloads a fraction of the original PNG.
const LOGO = `${CLOUDINARY}/f_auto,q_auto,w_120/v1784624940/wise-classrooms-logo_n3rt8x.png`;
const BG_DESKTOP = `${CLOUDINARY}/f_auto,q_auto,w_1920/v1784625872/bg-desktop-view_gzxtnv.png`;
const BG_MOBILE = `${CLOUDINARY}/f_auto,q_auto,w_900/v1784625869/bg-mobile-view_ksslhu.png`;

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

// Frosted-glass button, for the hero only (it sits on a photograph).
const glass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/40 px-6 py-3 text-sm font-medium text-white backdrop-blur-md transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/60";

/** Research and comparison claims, each with where it comes from (MEMORY D45). */
const SOURCES = {
  bergman: "https://povertyactionlab.org/media/file-research-paper/leveraging-parents-impact-high-frequency-information-student-achievement",
  kraft: "https://annenberg.brown.edu/publications/underutilized-potential-teacher-parent-communication-evidence-field-experiment",
  rogers: "https://toddrogers.scholars.harvard.edu/publications/reducing-student-absences-scale-targeting-parents-misbeliefs",
  guardian: "https://support.google.com/edu/classroom/answer/6388136",
  analytics: "https://workspaceupdates.googleblog.com/2025/06/new-class-analytics-and-insights-in-google-classroom.html",
  attendance: "https://workspace.google.com/marketplace/app/attendance_taker_for_classroom/1023146265808",
};

/** A sample week, run through the same drafting the teacher's page uses. */
const SAMPLE_NOTE = draftNote({
  signals: {
    userId: "sample",
    name: "Ayesha",
    isGuest: false,
    classes: { held: 3, attended: 2, late: 0, absent: 1, excused: 0 },
    work: { due: 2, handedIn: 1, missingThisWeek: [{ title: "Build your first tool call", dueAt: "" }], stillMissing: [], sentBack: [] },
    quizzes: { passed: 1, notPassed: [] },
    lastSeenDays: 1,
    fee: { state: "paid", label: "October", leftMinor: 0, currency: "PKR", dueOn: "" },
    lastNoteDays: 7,
  },
  classroom: "AI Agents, Batch 4",
  teacherName: "Ms Hina",
  from: "2026-10-05",
  to: "2026-10-11",
  nextClass: null,
  familyUrl: null,
  money: formatMoney,
});

const STEPS: { title: string; body: string; Icon: AppIcon }[] = [
  {
    title: "Start in a minute",
    body: "Create your classroom without signing up. Share its link in your class WhatsApp group, and students join with just their name.",
    Icon: Presentation,
  },
  {
    title: "Teach as usual",
    body: "Schedule classes with a join link. Students tap I'm here, hand in work, take quizzes and tell you when they've paid.",
    Icon: Users,
  },
  {
    title: "Send the week home",
    body: "On Monday, see who needs you first. Read each family's note, change anything you like, and send it.",
    Icon: NotePen,
  },
];

const FEATURES: { title: string; body: string; Icon: AppIcon }[] = [
  { title: "Classes and attendance", body: "A join link for every class. Students tap I'm here, and you confirm the register in one go.", Icon: CalendarClock },
  { title: "Assignments", body: "Screenshots, PDFs and Word files, checked before they're saved. Feedback, and a second try.", Icon: ClipboardList },
  { title: "Course and quizzes", body: "Lessons with a short Urdu recap at the end, and quizzes that earn XP.", Icon: BookOpen },
  { title: "Fees and receipts", body: "A monthly or course fee. Students send a payment screenshot, you confirm, and a numbered receipt is made.", Icon: Wallet },
  { title: "Family links", body: "A private page for each family with classes, work and fees. No account, no app to install.", Icon: Link2 },
  { title: "Course agent", body: "Ask it to set work or move a class. Nothing changes until you approve the card it shows you.", Icon: Assistant },
];

const COMPARE: { row: string; ours: string; theirs: string; source?: string }[] = [
  { row: "Reaching parents", ours: "A weekly note on WhatsApp, and a private link", theirs: "Email summaries, off by default, with no grades", source: SOURCES.guardian },
  { row: "Attendance", ours: "Built in: students tap in, you confirm", theirs: "No built-in register", source: SOURCES.attendance },
  { row: "Fees", ours: "Built in, with receipts", theirs: "Not covered" },
  { row: "Students who need you", ours: "Ranked for you every week", theirs: "On the paid Education Plus plan", source: SOURCES.analytics },
  { row: "Getting started", ours: "Try it with no account", theirs: "A Google account for everyone" },
];

const FAQ: { q: string; a: string }[] = [
  {
    q: "Is it free?",
    a: "You can try everything without signing up or paying. When you want to keep your classroom, save your account with your email.",
  },
  {
    q: "Do parents need to download anything?",
    a: "No. The note arrives on WhatsApp from your own number, and the family link opens in any browser.",
  },
  {
    q: "Will the app message parents for me?",
    a: "No. Every note opens in your WhatsApp for you to read and send. The app never sends anything to a family and doesn't store their numbers.",
  },
  {
    q: "What happens to a guest classroom?",
    a: "It stays in your browser until you save your account. A guest account nobody has used for 30 days may be removed.",
  },
  {
    q: "Does it work on a cheap phone?",
    a: "Yes. It's light, works in any modern browser, and can be added to your home screen like an app.",
  },
  {
    q: "Who can see a student's fees and notes?",
    a: "Only the student, their teachers, and whoever you send the family link to. Classmates never see each other's fees or notes.",
  },
];

function PrimaryCta({ signedIn, className = "" }: { signedIn: boolean; className?: string }) {
  return (
    <Link
      href={signedIn ? "/me" : "/start"}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-7 py-3 text-[15px] font-semibold text-primary-foreground shadow-lg transition-colors hover:bg-primary/90 focus-visible:outline-hidden focus-visible:ring-[3px] focus-visible:ring-ring/50 ${className}`}
    >
      {signedIn ? "Go to your classrooms" : "Try it free, no sign-up"} <ArrowRight className="size-4" aria-hidden />
    </Link>
  );
}

function SectionHeading({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-primary">{eyebrow}</p>
      <h2 className="mt-2 text-balance text-3xl font-semibold tracking-tight sm:text-4xl" style={{ fontFamily: "var(--font-poppins), system-ui, sans-serif" }}>
        {title}
      </h2>
      {children ? <p className="mt-4 text-pretty text-[16px] leading-relaxed text-muted-foreground">{children}</p> : null}
    </div>
  );
}

export default async function LandingPage() {
  const user = await getUser();
  const signedIn = !!user;

  return (
    <div className={`${poppins.variable} ${playfair.variable} bg-background text-foreground`}>
      {/* ---- Hero --------------------------------------------------------- */}
      <section className="relative isolate flex min-h-[92svh] flex-col overflow-hidden" style={{ fontFamily: "var(--font-poppins), system-ui, sans-serif" }}>
        {/* One picture per screen size; the phone never downloads the desktop art. */}
        <picture>
          <source media="(min-width: 640px)" srcSet={BG_DESKTOP} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={BG_MOBILE} alt="" aria-hidden fetchPriority="high" className="absolute inset-0 -z-20 h-full w-full object-cover" />
        </picture>
        <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-b from-black/45 via-black/25 to-black/60" />

        <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-8 sm:py-6">
          <Link href="/" aria-label={BRAND.name} className="inline-flex items-center gap-2.5 text-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={LOGO} alt="" className="h-9 w-auto drop-shadow-sm sm:h-10" />
            <span className="font-semibold tracking-tight drop-shadow-sm">{BRAND.name}</span>
          </Link>
          <Link href={signedIn ? "/me" : "/login"} className={`${glass} min-h-10 bg-white/10 px-4 py-2 hover:bg-white/20`}>
            {signedIn ? "Your classrooms" : "Sign in"}
          </Link>
        </header>

        <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-4 pb-20 pt-6 text-center text-white sm:px-6">
          <p className="rounded-full border border-white/30 bg-white/10 px-3 py-1 text-[12px] font-medium backdrop-blur-sm">
            For tutors and small academies
          </p>
          <h1 className="mt-5 text-balance text-4xl font-semibold leading-[1.1] tracking-tight sm:text-6xl" style={{ textShadow: "0 2px 24px rgba(0,0,0,0.35)" }}>
            Teach your class.
            <span className="mt-2 block text-[2.6rem] italic leading-[1.08] sm:text-7xl" style={{ fontFamily: "var(--font-playfair), Georgia, serif", fontWeight: 500 }}>
              Every family stays in the loop.
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-pretty text-[16px] leading-relaxed text-white/90 sm:text-lg" style={{ textShadow: "0 1px 12px rgba(0,0,0,0.35)" }}>
            Classes, attendance, fees and coursework in one simple place. Every week, {BRAND.name} drafts a short, honest
            note about each student. You check it, and send it to their family on WhatsApp.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <PrimaryCta signedIn={signedIn} />
            {signedIn ? (
              <Link href="/classrooms/new" className={`${glass} bg-white/10 hover:bg-white/20`}>
                New classroom
              </Link>
            ) : (
              <a href="#the-note" className={`${glass} bg-white/10 hover:bg-white/20`}>
                See the weekly note
              </a>
            )}
          </div>
          {signedIn ? null : (
            <p className="mt-4 text-[13px] text-white/80">Takes a minute. Save your account later, when you want to keep it.</p>
          )}
        </div>
      </section>

      {/* ---- The note ------------------------------------------------------- */}
      <section id="the-note" className="scroll-mt-4 px-4 py-20 sm:px-6 sm:py-28">
        <SectionHeading eyebrow="The one feature" title="The note families actually read">
          Parents don&apos;t open dashboards. They open WhatsApp. So every Monday, {BRAND.name} turns what it already
          knows about each student into one short note you can send in a tap.
        </SectionHeading>
        <div className="mx-auto mt-14 grid max-w-5xl items-center gap-12 md:grid-cols-2">
          <NotePhone note={SAMPLE_NOTE} contact="Ayesha's family" />
          <ol className="space-y-6">
            {[
              {
                title: "The real numbers",
                body: "From the attendance register, the work handed in and the quizzes passed. Nothing is guessed, and a class with no register doesn't count against anyone.",
              },
              {
                title: "One thing to do this week",
                body: "The single most useful next step, like the task still missing. In the trials, saying what to improve worked better than general praise.",
              },
              {
                title: "Sent by you",
                body: "It opens in your own WhatsApp, ready to send. You can change every word. The app never messages anyone itself and stores no phone numbers.",
              },
            ].map((p, i) => (
              <li key={p.title} className="flex gap-4">
                <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[15px] font-semibold text-primary">
                  {i + 1}
                </span>
                <span>
                  <span className="block text-[17px] font-semibold">{p.title}</span>
                  <span className="mt-1 block text-[15px] leading-relaxed text-muted-foreground">{p.body}</span>
                </span>
              </li>
            ))}
            <li className="flex items-center gap-2 pl-[52px] text-[14px] text-muted-foreground">
              <WhatsApp className="size-4 text-[#25d366]" aria-hidden /> Plus a private family link with the details, no account needed.
            </li>
          </ol>
        </div>
      </section>

      {/* ---- Why it works ---------------------------------------------------- */}
      <section className="border-y bg-muted/40 px-4 py-20 sm:px-6 sm:py-24">
        <SectionHeading eyebrow="Why it works" title="Small notes, big effects">
          This isn&apos;t a hunch. Telling families the truth every week is one of the cheapest things randomised trials
          have found to help students.
        </SectionHeading>
        <div className="mx-auto mt-12 grid max-w-5xl gap-4 md:grid-cols-3">
          {[
            {
              big: "28%",
              body: "fewer failed courses when parents got weekly texts about missed work, grades and absences.",
              cite: "Bergman and Chan, 2021",
              href: SOURCES.bergman,
            },
            {
              big: "41%",
              body: "fewer students failed to earn their credit when teachers sent one sentence a week home.",
              cite: "Kraft and Rogers, 2015",
              href: SOURCES.kraft,
            },
            {
              big: "Half",
              body: "as many absences as there really were: that's what parents tend to believe. Telling them the real number cut chronic absence by over 10%.",
              cite: "Rogers and Feller, 2018",
              href: SOURCES.rogers,
            },
          ].map((s) => (
            <figure key={s.cite} className="flex flex-col rounded-2xl border bg-card p-6">
              <p className="text-5xl font-semibold tracking-tight text-primary" style={{ fontFamily: "var(--font-poppins), system-ui, sans-serif" }}>
                {s.big}
              </p>
              <p className="mt-3 flex-1 text-[15px] leading-relaxed">{s.body}</p>
              <figcaption className="mt-4 text-[13px] text-muted-foreground">
                <a href={s.href} target="_blank" rel="noopener noreferrer" className="underline decoration-dotted underline-offset-4 hover:text-foreground">
                  {s.cite}
                </a>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* ---- How it works ---------------------------------------------------- */}
      <section className="px-4 py-20 sm:px-6 sm:py-24">
        <SectionHeading eyebrow="How it works" title="Three steps, and the first takes a minute" />
        <ol className="mx-auto mt-12 grid max-w-5xl gap-4 md:grid-cols-3">
          {STEPS.map(({ title, body, Icon }, i) => (
            <li key={title} className="rounded-2xl border bg-card p-6">
              <span className="flex items-center gap-3">
                <span aria-hidden className="flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <Icon className="size-5" />
                </span>
                <span className="text-[13px] font-semibold text-muted-foreground">Step {i + 1}</span>
              </span>
              <h3 className="mt-4 text-[18px] font-semibold">{title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{body}</p>
            </li>
          ))}
        </ol>
        <div className="mt-10 flex justify-center">
          <PrimaryCta signedIn={signedIn} />
        </div>
      </section>

      {/* ---- What's included --------------------------------------------------- */}
      <section className="border-t px-4 py-20 sm:px-6 sm:py-24">
        <SectionHeading eyebrow="What's included" title="Everything a tuition class needs, nothing it doesn't">
          The weekly note is built from these, so each one is there for a reason.
        </SectionHeading>
        <ul className="mx-auto mt-12 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ title, body, Icon }) => (
            <li key={title} className="flex gap-4 rounded-2xl border bg-card p-5">
              <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                <Icon className="size-5" />
              </span>
              <span>
                <span className="block text-[16px] font-semibold">{title}</span>
                <span className="mt-1 block text-[14px] leading-relaxed text-muted-foreground">{body}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* ---- Compared with Google Classroom ----------------------------------------- */}
      <section className="border-y bg-muted/40 px-4 py-20 sm:px-6 sm:py-24">
        <SectionHeading eyebrow="Compared with Google Classroom" title="Built for tutors, not school districts">
          Google Classroom is excellent for schools on Google Workspace. A tuition class needs different things.
        </SectionHeading>
        <div className="mx-auto mt-12 max-w-4xl overflow-hidden rounded-2xl border bg-card">
          <table className="w-full text-left text-[14px]">
            <caption className="sr-only">{BRAND.name} compared with Google Classroom</caption>
            <thead className="bg-muted/60 text-[13px]">
              <tr>
                <th scope="col" className="w-1/4 px-4 py-3 font-semibold">
                  <span className="sr-only">What you need</span>
                </th>
                <th scope="col" className="px-4 py-3 font-semibold text-primary">
                  {BRAND.name}
                </th>
                <th scope="col" className="px-4 py-3 font-semibold text-muted-foreground">
                  Google Classroom
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {COMPARE.map((c) => (
                <tr key={c.row} className="align-top">
                  <th scope="row" className="px-4 py-3 font-medium">
                    {c.row}
                  </th>
                  <td className="px-4 py-3">
                    <span className="inline-flex gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                      {c.ours}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    <span className="inline-flex gap-2">
                      <X className="mt-0.5 size-4 shrink-0" aria-hidden />
                      <span>
                        {c.theirs}
                        {c.source ? (
                          <>
                            {" "}
                            <a href={c.source} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap underline decoration-dotted underline-offset-4 hover:text-foreground">
                              (source)
                            </a>
                          </>
                        ) : null}
                      </span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ---- FAQ ------------------------------------------------------------- */}
      <section className="px-4 py-20 sm:px-6 sm:py-24">
        <SectionHeading eyebrow="Questions" title="What people ask first" />
        <div className="mx-auto mt-10 max-w-3xl divide-y rounded-2xl border bg-card">
          {FAQ.map((f) => (
            <details key={f.q} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-medium">
                {f.q}
                <span aria-hidden className="text-xl text-muted-foreground transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ---- Closing --------------------------------------------------------------- */}
      <section className="px-4 pb-24 sm:px-6">
        <div className="mx-auto max-w-4xl rounded-3xl bg-primary px-6 py-14 text-center text-primary-foreground sm:px-12">
          <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl" style={{ fontFamily: "var(--font-poppins), system-ui, sans-serif" }}>
            Start your class in a minute
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-[16px] text-primary-foreground/85">
            No sign-up to try. Your first weekly note is one week away.
          </p>
          <Link
            href={signedIn ? "/me" : "/start"}
            className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-7 py-3 text-[15px] font-semibold text-primary shadow-lg transition-colors hover:bg-white/90 focus-visible:outline-hidden focus-visible:ring-[3px] focus-visible:ring-white/60"
          >
            {signedIn ? "Go to your classrooms" : "Try it free, no sign-up"} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
