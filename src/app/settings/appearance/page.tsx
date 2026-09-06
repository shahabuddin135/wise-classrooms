import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export const metadata: Metadata = { title: "Appearance · Settings" };

export default function AppearanceSettingsPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Theme</CardTitle>
        <CardDescription>
          Choose a fixed theme, or follow whatever your device is set to.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ThemeToggle />
        <p className="mt-3 text-muted-foreground">
          Saved in this browser only, so a shared classroom computer won&apos;t change
          anyone else&apos;s.
        </p>
      </CardContent>
    </Card>
  );
}
