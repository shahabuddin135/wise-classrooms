import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toast";
import { PwaRegister } from "@/components/pwa-register";
import { InstallPrompt } from "@/components/install-prompt";
import { Analytics } from "@vercel/analytics/next";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Wise Classrooms",
    template: "%s · Wise Classrooms",
  },
  description:
    "Simple, friendly classrooms — classes, announcements, assignments, resources, progress, and badges.",
  applicationName: "Wise Classrooms",
  appleWebApp: { capable: true, title: "Wise Classrooms", statusBarStyle: "black-translucent" },
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#121212" },
  ],
};

/**
 * Applies the saved theme before the first paint. Without this the page renders
 * light and then snaps to dark, which is worse than having no dark mode at all.
 * Kept tiny and dependency-free because it blocks rendering by design.
 */
const THEME_SCRIPT = `
try {
  var t = localStorage.getItem('wp-theme');
  if (t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)) {
    document.documentElement.classList.add('dark');
  }
} catch (e) {}
`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-dvh antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:shadow-elev2"
        >
          Skip to content
        </a>
        <div id="main-content">{children}</div>
        <Toaster />
        <PwaRegister />
        <InstallPrompt />
        <Analytics />
      </body>
    </html>
  );
}
