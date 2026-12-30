import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { InviteLinkCard } from "@/components/invite-link-card";
import { InviteOpenForm } from "@/components/invite-open-form";
import { readSession } from "@/lib/auth/session";
import { readInviteLink } from "@/lib/services/invite-links";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Voting invitation",
  robots: { index: false, follow: false }
};

const INVITE_STATES = {
  ready: {
    title: "Open your ballot",
    description:
      "This invitation link works once. Open it on the device you will vote from."
  },
  opened: {
    title: "Link already used",
    description:
      "An invitation link works once. Ask the poll organizer for a new link."
  },
  expired: {
    title: "Invitation no longer valid",
    description: "Ask the poll organizer if you still need access."
  }
} as const;

// Loading this page never spends the invite: it only reads its state. The
// invite is spent by the POST the form below sends to ./open.
export default async function InvitePage({
  params
}: {
  params: Promise<{ inviteToken: string }>;
}) {
  const { inviteToken } = await params;
  const link = await readInviteLink(inviteToken);

  if (link.kind === "not_found") {
    notFound();
  }

  if (link.kind === "member") {
    const next = new URLSearchParams({ next: `/polls/${link.pollId}` });

    redirect(`/login?${next.toString()}`);
  }

  if (link.kind === "opened") {
    const session = await readSession();

    if (
      session?.subjectType === "poll_voter_access" &&
      session.pollVoterAccessId === link.access.id
    ) {
      redirect(`/polls/${link.pollId}`);
    }
  }

  const state = INVITE_STATES[link.kind];

  return (
    <InviteLinkCard title={state.title} description={state.description}>
      {link.kind === "ready" ? (
        <InviteOpenForm action={`/invites/${encodeURIComponent(inviteToken)}/open`} />
      ) : null}
    </InviteLinkCard>
  );
}
