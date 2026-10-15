import type { Metadata } from "next";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { PageHeader, Panel } from "@/components/shell/page-header";
import { Palette } from "@/components/icons";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Appearance · Settings" };

export default function AppearanceSettingsPage() {
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Settings" }, { label: "Appearance" }]}
        title="Appearance"
        description={`How ${BRAND.name} looks on this device.`}
        icon={Palette}
        tone="tone-brand"
      />
      <Panel title="Theme" description="A fixed theme, or follow your device" tone="tone-brand" icon={Palette}>
        <ThemeToggle />
        <p className="mt-3 text-[13px] text-muted-foreground">
          Saved in this browser only, so a shared classroom computer won&apos;t change anyone else&apos;s.
        </p>
      </Panel>
    </>
  );
}
