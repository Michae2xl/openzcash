import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  findUniqueInviteMock,
  updateInviteManyMock,
  updateInviteMock,
  findManyAccessMock,
  updateAccessMock,
  transactionMock,
  emailConfiguredMock,
  signalConfiguredMock,
  generateReplacementInviteTokenMock
} = vi.hoisted(() => ({
  findUniqueInviteMock: vi.fn(),
  updateInviteManyMock: vi.fn(),
  updateInviteMock: vi.fn(),
  findManyAccessMock: vi.fn(),
  updateAccessMock: vi.fn(),
  transactionMock: vi.fn(),
  emailConfiguredMock: vi.fn(),
  signalConfiguredMock: vi.fn(),
  generateReplacementInviteTokenMock: vi.fn()
}));

vi.mock("@/lib/db", () => ({
  db: {
    $transaction: transactionMock,
    pollInvite: {
      findUnique: findUniqueInviteMock,
      updateMany: updateInviteManyMock,
      update: updateInviteMock
    },
    pollVoterAccess: {
      findMany: findManyAccessMock,
      update: updateAccessMock
    }
  }
}));

vi.mock("@/lib/email/resend", () => ({
  isEmailDeliveryConfigured: emailConfiguredMock
}));

vi.mock("@/lib/signal/client", () => ({
  isSignalDeliveryConfigured: signalConfiguredMock
}));

vi.mock("@/lib/domain/invites", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/domain/invites")>()),
  generateReplacementInviteToken: generateReplacementInviteTokenMock
}));

import { inviteSessionKey } from "@/lib/domain/invites";
import {
  findReissuableVoterAccessIds,
  openInviteLink,
  readInviteLink,
  reissueInviteLinks
} from "@/lib/services/invite-links";

const activeAccess = {
  id: "access_1",
  pollId: "poll_1",
  nick: "michae2xl",
  status: "ACTIVE",
  inviteToken: "access_link",
  expiresAt: new Date(Date.now() + 60_000)
};

function voterInvite(overrides: Record<string, unknown> = {}) {
  return {
    id: "invite_1",
    pollId: "poll_1",
    poll: { communityId: "community_1" },
    openedAt: null,
    userId: null,
    pollVoterAccessId: "access_1",
    pollVoterAccess: activeAccess,
    ...overrides
  };
}

beforeEach(() => {
  findUniqueInviteMock.mockReset();
  updateInviteManyMock.mockReset();
  updateInviteMock.mockReset();
  findManyAccessMock.mockReset();
  updateAccessMock.mockReset();
  transactionMock.mockReset();
  emailConfiguredMock.mockReset();
  signalConfiguredMock.mockReset();
  generateReplacementInviteTokenMock.mockReset();
  transactionMock.mockImplementation(async (operations: unknown[]) => Promise.all(operations));
  emailConfiguredMock.mockReturnValue(true);
  signalConfiguredMock.mockReturnValue(false);
});

describe("readInviteLink", () => {
  it("reports every state of a link without changing the invite", async () => {
    const cases: Array<[unknown, string]> = [
      [null, "not_found"],
      [voterInvite({ poll: { communityId: null } }), "not_found"],
      [voterInvite({ userId: "user_1", pollVoterAccessId: null, pollVoterAccess: null }), "member"],
      [voterInvite({ pollVoterAccess: null }), "expired"],
      [voterInvite({ pollVoterAccess: { ...activeAccess, pollId: "poll_2" } }), "expired"],
      [voterInvite({ pollVoterAccess: { ...activeAccess, status: "REVOKED" } }), "expired"],
      [voterInvite({ pollVoterAccess: { ...activeAccess, expiresAt: new Date(Date.now() - 1) } }), "expired"],
      [voterInvite(), "ready"],
      [voterInvite({ openedAt: new Date() }), "opened"]
    ];

    for (const [invite, kind] of cases) {
      findUniqueInviteMock.mockResolvedValueOnce(invite);
      await expect(readInviteLink("token_1")).resolves.toMatchObject({ kind });
    }

    expect(findUniqueInviteMock).toHaveBeenCalledWith(
      expect.objectContaining({ where: { inviteToken: "token_1" } })
    );
    expect(updateInviteManyMock).not.toHaveBeenCalled();
    expect(updateInviteMock).not.toHaveBeenCalled();
    expect(updateAccessMock).not.toHaveBeenCalled();
  });

  it("returns the voter access a ready link opens, keyed to the voter's current link", async () => {
    findUniqueInviteMock.mockResolvedValue(voterInvite());

    await expect(readInviteLink("token_1")).resolves.toEqual({
      kind: "ready",
      inviteId: "invite_1",
      pollId: "poll_1",
      access: {
        id: "access_1",
        pollId: "poll_1",
        nick: "michae2xl",
        inviteKey: inviteSessionKey("access_link")
      }
    });
  });
});

describe("openInviteLink", () => {
  it("opens only an unopened invite that still carries the same link", async () => {
    updateInviteManyMock.mockResolvedValue({ count: 1 });
    updateAccessMock.mockResolvedValue({ id: "access_1" });

    await expect(
      openInviteLink({ inviteId: "invite_1", inviteToken: "token_1", pollVoterAccessId: "access_1" })
    ).resolves.toBe(true);

    expect(updateInviteManyMock).toHaveBeenCalledWith({
      where: { id: "invite_1", inviteToken: "token_1", openedAt: null },
      data: expect.objectContaining({ status: "OPENED", openedAt: expect.any(Date), lastError: null })
    });
    expect(updateAccessMock).toHaveBeenCalledWith({
      where: { id: "access_1" },
      data: { lastLoginAt: expect.any(Date) }
    });
  });

  it("reports a link that another request opened first and leaves the voter untouched", async () => {
    updateInviteManyMock.mockResolvedValue({ count: 0 });

    await expect(
      openInviteLink({ inviteId: "invite_1", inviteToken: "token_1", pollVoterAccessId: "access_1" })
    ).resolves.toBe(false);

    expect(updateAccessMock).not.toHaveBeenCalled();
  });
});

describe("findReissuableVoterAccessIds", () => {
  it("returns the active voters of this poll whose invite was delivered and that a configured channel can reach", async () => {
    findManyAccessMock.mockResolvedValue([
      { id: "access_1", email: "alice@example.test", signalUsername: null },
      { id: "access_2", email: null, signalUsername: "bob.01" },
      { id: "access_3", email: "", signalUsername: null }
    ]);

    await expect(
      findReissuableVoterAccessIds({ pollId: "poll_1", pollVoterAccessIds: ["access_1", "access_2", "access_3"] })
    ).resolves.toEqual(["access_1"]);

    expect(findManyAccessMock).toHaveBeenCalledWith({
      where: {
        pollId: "poll_1",
        id: { in: ["access_1", "access_2", "access_3"] },
        status: "ACTIVE",
        expiresAt: { gt: expect.any(Date) },
        poll: { communityId: { not: null } },
        invites: { some: { pollId: "poll_1", status: { in: ["SENT", "OPENED"] } } }
      },
      select: { id: true, email: true, signalUsername: true }
    });
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("reaches a voter through Signal when that is the configured channel", async () => {
    emailConfiguredMock.mockReturnValue(false);
    signalConfiguredMock.mockReturnValue(true);
    findManyAccessMock.mockResolvedValue([
      { id: "access_1", email: "alice@example.test", signalUsername: null },
      { id: "access_2", email: null, signalUsername: "bob.01" }
    ]);

    await expect(
      findReissuableVoterAccessIds({ pollId: "poll_1", pollVoterAccessIds: ["access_1", "access_2"] })
    ).resolves.toEqual(["access_2"]);
  });

  it("refuses before reading voters when no delivery channel could carry a new link", async () => {
    emailConfiguredMock.mockReturnValue(false);
    signalConfiguredMock.mockReturnValue(false);

    await expect(
      findReissuableVoterAccessIds({ pollId: "poll_1", pollVoterAccessIds: ["access_1"] })
    ).rejects.toMatchObject({ status: 503, code: "DELIVERY_NOT_CONFIGURED" });

    expect(findManyAccessMock).not.toHaveBeenCalled();
  });

  it("returns nothing for an empty selection", async () => {
    await expect(
      findReissuableVoterAccessIds({ pollId: "poll_1", pollVoterAccessIds: [] })
    ).resolves.toEqual([]);

    expect(findManyAccessMock).not.toHaveBeenCalled();
  });
});

describe("reissueInviteLinks", () => {
  it("gives a voter a new unopened link and ends the earlier one in a single transaction", async () => {
    generateReplacementInviteTokenMock.mockReturnValue("fresh_token");
    updateAccessMock.mockReturnValue("access-update");
    updateInviteMock.mockReturnValue("invite-update");

    await reissueInviteLinks({ pollId: "poll_1", pollVoterAccessIds: ["access_1"] });

    expect(updateAccessMock).toHaveBeenCalledWith({
      where: { id_pollId: { id: "access_1", pollId: "poll_1" } },
      data: { inviteToken: "fresh_token" }
    });
    expect(updateInviteMock).toHaveBeenCalledWith({
      where: { pollId_pollVoterAccessId: { pollId: "poll_1", pollVoterAccessId: "access_1" } },
      data: { inviteToken: "fresh_token", status: "PENDING", openedAt: null, lastError: null }
    });
    expect(transactionMock).toHaveBeenCalledTimes(1);
    expect(transactionMock).toHaveBeenCalledWith(["access-update", "invite-update"]);
  });

  it("gives each voter a different link", async () => {
    generateReplacementInviteTokenMock.mockReturnValueOnce("token_a").mockReturnValueOnce("token_b");

    await reissueInviteLinks({ pollId: "poll_1", pollVoterAccessIds: ["access_1", "access_2"] });

    expect(updateAccessMock).toHaveBeenNthCalledWith(1, {
      where: { id_pollId: { id: "access_1", pollId: "poll_1" } },
      data: { inviteToken: "token_a" }
    });
    expect(updateAccessMock).toHaveBeenNthCalledWith(2, {
      where: { id_pollId: { id: "access_2", pollId: "poll_1" } },
      data: { inviteToken: "token_b" }
    });
    expect(transactionMock).toHaveBeenCalledTimes(2);
  });
});
