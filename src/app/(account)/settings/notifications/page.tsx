import type { Metadata } from "next";
import { Bell, Mail } from "@/components/icons";
import { PageHeader, Panel } from "@/components/shell/page-header";
import { getMyEmailPrefs } from "@/lib/actions/email-prefs";
import { emailConfigured } from "@/lib/email/resend";
import { EmailPrefsForm } from "./email-prefs-form";

export const metadata: Metadata = { title: "Notifications · Settings" };

export default async function NotificationSettingsPage() {
  const prefs = await getMyEmailPrefs();
  const configured = emailConfigured();

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Settings" }, { label: "Notifications" }]}
        title="Notifications"
        description="Everything shows up in the bell. Choose what is worth an email as well."
        icon={Bell}
        tone="tone-brand"
      />

      <Panel
        title="Email notifications"
        description="Sent to the address you signed in with"
        tone="tone-brand"
        icon={Mail}
      >
        {configured ? null : (
          <p className="mb-4 rounded-md border border-dashed px-3 py-2 text-[13px] text-muted-foreground">
            Email is not switched on for this site yet, so nothing is being sent. Your choices here are saved and will be
            used as soon as it is.
          </p>
        )}
        <EmailPrefsForm initial={prefs} />
        <p className="mt-4 text-[12.5px] text-muted-foreground">
          Emails only ever carry the title of the thing that changed and a link to it. Feedback, marks and other
          students&apos; names stay inside the app.
        </p>
      </Panel>
    </>
  );
}
