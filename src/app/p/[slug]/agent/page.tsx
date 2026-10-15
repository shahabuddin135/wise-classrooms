import type { Metadata } from "next";
import Link from "next/link";
import { Assistant } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Panel, EmptyState } from "@/components/shell/page-header";
import { AgentChat } from "@/components/assistant/agent-chat";
import { assistantConfigured } from "@/lib/assistant/config";
import { getUser, isGuest } from "@/lib/auth/permissions";
import { portalHref } from "@/lib/portal-nav";
import { portalContext } from "../portal-context";

export const metadata: Metadata = { title: "Course agent" };

type Props = { params: Promise<{ slug: string }> };

/**
 * The course agent, on a page instead of in a slide-over panel.
 *
 * A panel was the wrong shape for it. Answers here are long, they contain
 * tables and code, and on a phone a half-width sheet left about four words per
 * line. A page gets the whole screen at every size, and it is a place you can
 * link to and come back to.
 *
 * The page enforces nothing the API does not: /api/assistant checks membership
 * and rate limits on every message. What happens here is only that a visitor
 * who cannot use it is told why rather than shown an input that will fail.
 */
export default async function AgentPage({ params }: Props) {
  const { slug } = await params;
  const [ctx, user] = await Promise.all([portalContext(slug), getUser()]);
  const allowed = ctx.activeMember || ctx.isAdmin;

  // A guest is told what saving gets them, not shown an input that will fail.
  if (allowed && assistantConfigured() && isGuest(user)) {
    return (
      <div className="mx-auto max-w-2xl">
        <Panel>
          <EmptyState
            icon={<Assistant />}
            tone="tone-brand"
            title="Save your account to use the course agent"
            description="The agent can answer questions about this course and, for teachers, set up work and classes for you. It's for saved accounts because every answer costs something to make. Saving takes a minute and keeps everything you've done."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button asChild>
                  <Link href="/settings/account">Save your account</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href={portalHref(slug)}>Back to the classroom</Link>
                </Button>
              </div>
            }
          />
        </Panel>
      </div>
    );
  }

  if (!assistantConfigured() || !allowed) {
    return (
      <div className="mx-auto max-w-2xl">
        <Panel>
          <EmptyState
            icon={<Assistant />}
            tone="tone-brand"
            title={allowed ? "The course agent isn't set up yet" : "Join this classroom to use its agent"}
            description={
              allowed
                ? "It appears here as soon as the classroom owner adds a model key."
                : "The agent answers from this classroom's classes, assignments and course content, so it only talks to members."
            }
            action={
              <Button asChild variant="outline">
                <Link href={portalHref(slug)}>Back to the classroom</Link>
              </Button>
            }
          />
        </Panel>
      </div>
    );
  }

  return <AgentChat portalId={ctx.portal.id} portalName={ctx.portal.name} isTeacher={ctx.isAdmin} />;
}
