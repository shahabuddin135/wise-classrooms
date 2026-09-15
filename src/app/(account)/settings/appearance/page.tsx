import type { Metadata } from "next";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { PageHeader, Panel } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Appearance · Settings" };

export default function AppearanceSettingsPage() {
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Settings" }, { label: "Appearance" }]}
        title="Appearance"
        description="How Wise Classrooms looks on this device."
      />
      <Panel title="Theme" description="A fixed theme, or follow your device">
        <ThemeToggle />
        <p className="mt-3 text-[13px] text-muted-foreground">
          Saved in this browser only, so a shared classroom computer won&apos;t change anyone else&apos;s.
        </p>
      </Panel>
    </>
  );
}
