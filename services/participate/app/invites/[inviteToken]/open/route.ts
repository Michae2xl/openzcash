import { NextResponse, type NextRequest } from "next/server";
import { readSession, writeSessionCookie } from "@/lib/auth/session";
import { buildRequestUrl } from "@/lib/http/request-url";
import { rejectIfUntrustedWriteOrigin } from "@/lib/http/write-origin";
import { openInviteLink, readInviteLink } from "@/lib/services/invite-links";

// After a POST the browser must fetch the next page with GET.
const SEE_OTHER = 303;

// Only this POST spends an invite. The page at /invites/[inviteToken] answers
// GET and HEAD without changing anything, so following or previewing the link
// leaves it usable; every state the voter can land in is shown by that page.
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ inviteToken: string }> }
) {
  const untrustedOrigin = rejectIfUntrustedWriteOrigin(request);

  if (untrustedOrigin) {
    return untrustedOrigin;
  }

  const { inviteToken } = await context.params;
  const invitePage = buildRequestUrl(
    request,
    `/invites/${encodeURIComponent(inviteToken)}`
  );
  const link = await readInviteLink(inviteToken);

  if (link.kind !== "ready" && link.kind !== "opened") {
    return NextResponse.redirect(invitePage, SEE_OTHER);
  }

  const pollPage = buildRequestUrl(request, `/polls/${link.pollId}`);

  if (link.kind === "opened") {
    const session = await readSession();
    const sameVoter =
      session?.subjectType === "poll_voter_access" &&
      session.pollVoterAccessId === link.access.id;

    return NextResponse.redirect(sameVoter ? pollPage : invitePage, SEE_OTHER);
  }

  const opened = await openInviteLink({
    inviteId: link.inviteId,
    inviteToken,
    pollVoterAccessId: link.access.id
  });

  if (!opened) {
    return NextResponse.redirect(invitePage, SEE_OTHER);
  }

  await writeSessionCookie({
    subjectType: "poll_voter_access",
    userId: "",
    pollVoterAccessId: link.access.id,
    pollId: link.access.pollId,
    nick: link.access.nick,
    role: "VOTER_TEMP",
    inviteKey: link.access.inviteKey
  });

  return NextResponse.redirect(pollPage, SEE_OTHER);
}
