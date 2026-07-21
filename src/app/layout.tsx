import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Toaster } from "@/components/ui/toast";
import { PwaRegister } from "@/components/pwa-register";
import { Analytics } from "@vercel/analytics/next"

export const metadata: Metadata = {
  title: {
    default: "Wise Classrooms",
    template: "%s · Wise Classrooms",
  },
  description: "Simple, friendly classrooms — announcements, assignments, resources, progress, and badges.",
  applicationName: "Wise Classrooms",
  appleWebApp: { capable: true, title: "Wise Classrooms", statusBarStyle: "default" },
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#1a73e8",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:shadow-elev2"
        >
          Skip to content
        </a>
        <div id="main-content">{children}</div>
        <Toaster />
        <PwaRegister />
        <Analytics/>
      </body>
    </html>
  );
}
