import { db } from "@/lib/db";
import {
  generateReplacementInviteToken,
  inviteSessionKey
} from "@/lib/domain/invites";
import { isEmailDeliveryConfigured } from "@/lib/email/resend";
import { InviteServiceError } from "@/lib/services/poll-invites";
import { isSignalDeliveryConfigured } from "@/lib/signal/client";

type VoterInviteLink = {
  inviteId: string;
  pollId: string;
  access: {
    id: string;
    pollId: string;
    nick: string;
    inviteKey: string;
  };
};

export type InviteLink =
  | { kind: "not_found" }
  | { kind: "member"; pollId: string }
  | { kind: "expired" }
  | ({ kind: "ready" | "opened" } & VoterInviteLink);

type VoterAccessSelection = {
  pollId: string;
  pollVoterAccessIds: string[];
};

// Reading a link never changes the invite. Mail scanners, link previews and
// prefetchers follow links, so only openInviteLink may spend one.
export async function readInviteLink(inviteToken: string): Promise<InviteLink> {
  const invite = await db.pollInvite.findUnique({
    where: { inviteToken },
    select: {
      id: true,
      pollId: true,
      openedAt: true,
      poll: { select: { communityId: true } },
      pollVoterAccessId: true,
      pollVoterAccess: {
        select: {
          id: true,
          pollId: true,
          nick: true,
          status: true,
          expiresAt: true,
          inviteToken: true
        }
      }
    }
  });

  if (!invite || !invite.poll.communityId) {
    return { kind: "not_found" };
  }

  if (!invite.pollVoterAccessId) {
    return { kind: "member", pollId: invite.pollId };
  }

  const access = invite.pollVoterAccess;

  if (
    !access ||
    access.pollId !== invite.pollId ||
    access.status !== "ACTIVE" ||
    access.expiresAt.getTime() <= Date.now()
  ) {
    return { kind: "expired" };
  }

  return {
    kind: invite.openedAt ? "opened" : "ready",
    inviteId: invite.id,
    pollId: invite.pollId,
    access: {
      id: access.id,
      pollId: access.pollId,
      nick: access.nick,
      inviteKey: inviteSessionKey(access.inviteToken)
    }
  };
}

// The link is part of the condition, so a link replaced between the read and
// this write cannot be spent by whoever holds the earlier one.
export async function openInviteLink(input: {
  inviteId: string;
  inviteToken: string;
  pollVoterAccessId: string;
}): Promise<boolean> {
  const opened = await db.pollInvite.updateMany({
    where: {
      id: input.inviteId,
      inviteToken: input.inviteToken,
      openedAt: null
    },
    data: {
      status: "OPENED",
      openedAt: new Date(),
      lastError: null
    }
  });

  if (opened.count !== 1) {
    return false;
  }

  await db.pollVoterAccess.update({
    where: { id: input.pollVoterAccessId },
    data: { lastLoginAt: new Date() }
  });

  return true;
}

// A link is replaced only for a voter whose invite was delivered, who can
// still vote and who can be reached, so replacing never leaves a voter without
// a usable link. An invite that is pending or failed is resent as it is. The
// channel rule matches the one sendPollInvites applies when it delivers.
export async function findReissuableVoterAccessIds(
  input: VoterAccessSelection
): Promise<string[]> {
  if (input.pollVoterAccessIds.length === 0) {
    return [];
  }

  const emailDeliveryConfigured = isEmailDeliveryConfigured();
  const signalDeliveryConfigured = isSignalDeliveryConfigured();

  if (!emailDeliveryConfigured && !signalDeliveryConfigured) {
    throw new InviteServiceError(
      "invite delivery is not configured",
      503,
      "DELIVERY_NOT_CONFIGURED"
    );
  }

  const accesses = await db.pollVoterAccess.findMany({
    where: {
      pollId: input.pollId,
      id: { in: input.pollVoterAccessIds },
      status: "ACTIVE",
      expiresAt: { gt: new Date() },
      poll: { communityId: { not: null } },
      invites: {
        some: { pollId: input.pollId, status: { in: ["SENT", "OPENED"] } }
      }
    },
    select: { id: true, email: true, signalUsername: true }
  });

  return accesses
    .filter(
      (access) =>
        (access.signalUsername && signalDeliveryConfigured) ||
        (access.email && emailDeliveryConfigured)
    )
    .map((access) => access.id);
}

// Gives each voter a new unopened link. The earlier link stops resolving and
// the session it opened stops matching the voter's link, so both end here.
export async function reissueInviteLinks(input: VoterAccessSelection): Promise<void> {
  for (const pollVoterAccessId of input.pollVoterAccessIds) {
    const inviteToken = generateReplacementInviteToken();

    await db.$transaction([
      db.pollVoterAccess.update({
        where: { id_pollId: { id: pollVoterAccessId, pollId: input.pollId } },
        data: { inviteToken }
      }),
      db.pollInvite.update({
        where: {
          pollId_pollVoterAccessId: {
            pollId: input.pollId,
            pollVoterAccessId
          }
        },
        data: {
          inviteToken,
          status: "PENDING",
          openedAt: null,
          lastError: null
        }
      })
    ]);
  }
}
