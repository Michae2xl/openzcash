import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  readSessionMock,
  findOwnedPollMock,
  pollVoterAccessFindManyMock,
  issueTicketForVoterMock,
  sendPollInvitesMock,
  findReissuableVoterAccessIdsMock,
  reissueInviteLinksMock
} = vi.hoisted(() => ({
  readSessionMock: vi.fn(),
  findOwnedPollMock: vi.fn(),
  pollVoterAccessFindManyMock: vi.fn(),
  issueTicketForVoterMock: vi.fn(),
  sendPollInvitesMock: vi.fn(),
  findReissuableVoterAccessIdsMock: vi.fn(),
  reissueInviteLinksMock: vi.fn()
}));

vi.mock("@/lib/auth/session", () => ({
  readSession: readSessionMock
}));

vi.mock("@/lib/auth/poll-ownership", () => ({
  findOwnedPoll: findOwnedPollMock
}));

vi.mock("@/lib/db", () => ({
  db: {
    pollVoterAccess: {
      findMany: pollVoterAccessFindManyMock
    }
  }
}));

vi.mock("@/lib/services/tickets", () => ({
  issueTicketForVoter: issueTicketForVoterMock
}));

vi.mock("@/lib/services/poll-invites", () => ({
  InviteServiceError: class InviteServiceError extends Error {},
  sendPollInvites: sendPollInvitesMock
}));

vi.mock("@/lib/services/invite-links", () => ({
  findReissuableVoterAccessIds: findReissuableVoterAccessIdsMock,
  reissueInviteLinks: reissueInviteLinksMock
}));

import { POST } from "@/app/api/admin/polls/[pollId]/invites/send-selected/route";
import { ZcashConfigError } from "@/lib/zcash/runtime";

const ownedPoll = {
  id: "poll_1",
  feeZat: BigInt(10000),
  optionALabel: "Approve",
  optionBLabel: "Reject",
  optionCLabel: null,
  optionDLabel: null,
  optionELabel: null
};

function sendSelected(body: unknown) {
  return POST(
    new Request("http://localhost/api/admin/polls/poll_1/invites/send-selected", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost"
      },
      body: JSON.stringify(body)
    }) as never,
    { params: Promise.resolve({ pollId: "poll_1" }) }
  );
}

beforeEach(() => {
  readSessionMock.mockReset();
  findOwnedPollMock.mockReset();
  pollVoterAccessFindManyMock.mockReset();
  issueTicketForVoterMock.mockReset();
  sendPollInvitesMock.mockReset();
  findReissuableVoterAccessIdsMock.mockReset();
  reissueInviteLinksMock.mockReset();
});

describe("send-selected invites route", () => {
  it("issues tickets and resends invites only for selected temporary voters", async () => {
    readSessionMock.mockResolvedValue({
      userId: "admin_1",
      role: "ADMIN",
      nick: "admin"
    });
    findOwnedPollMock.mockResolvedValue({
      id: "poll_1",
      feeZat: BigInt(10000),
      optionALabel: "Approve",
      optionBLabel: "Reject",
      optionCLabel: null,
      optionDLabel: null,
      optionELabel: null
    });
    pollVoterAccessFindManyMock.mockResolvedValue([{ id: "access_1" }]);
    sendPollInvitesMock.mockResolvedValue({
      totalEligible: 1,
      sent: 1,
      failed: 0,
      skippedMissingDelivery: 0
    });

    const response = await POST(
      new Request("http://localhost/api/admin/polls/poll_1/invites/send-selected", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost"
        },
        body: JSON.stringify({ pollVoterAccessIds: ["access_1"] })
      }) as never,
      { params: Promise.resolve({ pollId: "poll_1" }) }
    );

    expect(issueTicketForVoterMock).toHaveBeenCalledWith(
      expect.objectContaining({
        pollId: "poll_1",
        pollVoterAccessId: "access_1"
      })
    );
    expect(sendPollInvitesMock).toHaveBeenCalledWith({
      pollId: "poll_1",
      baseUrl: "http://localhost",
      pollVoterAccessIds: ["access_1"]
    });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      totalEligible: 1,
      sent: 1,
      failed: 0,
      skippedMissingDelivery: 0
    });
    expect(findReissuableVoterAccessIdsMock).not.toHaveBeenCalled();
    expect(reissueInviteLinksMock).not.toHaveBeenCalled();
  });

  it("answers 409 and delivers to nobody when none of the selected voters is still active", async () => {
    readSessionMock.mockResolvedValue({ userId: "admin_1", role: "ADMIN", nick: "admin" });
    findOwnedPollMock.mockResolvedValue(ownedPoll);
    pollVoterAccessFindManyMock.mockResolvedValue([]);

    const response = await sendSelected({ pollVoterAccessIds: ["removed_access"] });

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({ error: "NO_ACTIVE_VOTER_SELECTED" });
    expect(issueTicketForVoterMock).not.toHaveBeenCalled();
    expect(sendPollInvitesMock).not.toHaveBeenCalled();
  });

  describe("with a new link requested", () => {
    beforeEach(() => {
      readSessionMock.mockResolvedValue({ userId: "admin_1", role: "ADMIN", nick: "admin" });
      findOwnedPollMock.mockResolvedValue(ownedPoll);
    });

    it("replaces the link only after the ticket is in place, then delivers the new one", async () => {
      findReissuableVoterAccessIdsMock.mockResolvedValue(["access_1"]);
      sendPollInvitesMock.mockResolvedValue({ totalEligible: 1, sent: 1, failed: 0, skippedMissingDelivery: 0 });

      const response = await sendSelected({ pollVoterAccessIds: ["access_1", "access_2"], newLink: true });

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toMatchObject({ sent: 1, failed: 0 });
      expect(findReissuableVoterAccessIdsMock).toHaveBeenCalledWith({
        pollId: "poll_1",
        pollVoterAccessIds: ["access_1", "access_2"]
      });
      expect(pollVoterAccessFindManyMock).not.toHaveBeenCalled();
      expect(issueTicketForVoterMock).toHaveBeenCalledTimes(1);
      expect(reissueInviteLinksMock).toHaveBeenCalledWith({ pollId: "poll_1", pollVoterAccessIds: ["access_1"] });
      expect(sendPollInvitesMock).toHaveBeenCalledWith({
        pollId: "poll_1",
        baseUrl: "http://localhost",
        pollVoterAccessIds: ["access_1"]
      });
      expect(issueTicketForVoterMock.mock.invocationCallOrder[0]).toBeLessThan(
        reissueInviteLinksMock.mock.invocationCallOrder[0]
      );
      expect(reissueInviteLinksMock.mock.invocationCallOrder[0]).toBeLessThan(
        sendPollInvitesMock.mock.invocationCallOrder[0]
      );
    });

    it("answers 409 and leaves every link in place when no selected voter can get a new link", async () => {
      findReissuableVoterAccessIdsMock.mockResolvedValue([]);

      const response = await sendSelected({ pollVoterAccessIds: ["access_1"], newLink: true });

      expect(response.status).toBe(409);
      await expect(response.json()).resolves.toEqual({ error: "NO_INVITE_TO_REISSUE" });
      expect(issueTicketForVoterMock).not.toHaveBeenCalled();
      expect(reissueInviteLinksMock).not.toHaveBeenCalled();
      expect(sendPollInvitesMock).not.toHaveBeenCalled();
    });

    it("keeps the current link when the ticket cannot be issued", async () => {
      findReissuableVoterAccessIdsMock.mockResolvedValue(["access_1"]);
      issueTicketForVoterMock.mockRejectedValue(new ZcashConfigError("zcash is not configured"));

      const response = await sendSelected({ pollVoterAccessIds: ["access_1"], newLink: true });

      expect(response.status).toBe(503);
      await expect(response.json()).resolves.toEqual({ error: "ZCASH_NOT_CONFIGURED" });
      expect(reissueInviteLinksMock).not.toHaveBeenCalled();
      expect(sendPollInvitesMock).not.toHaveBeenCalled();
    });

    it("rejects a request whose new-link flag is not a boolean", async () => {
      const response = await sendSelected({ pollVoterAccessIds: ["access_1"], newLink: "yes" });

      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toMatchObject({ error: "INVALID_RESEND_SELECTION" });
      expect(findReissuableVoterAccessIdsMock).not.toHaveBeenCalled();
      expect(reissueInviteLinksMock).not.toHaveBeenCalled();
    });

    it("stays closed to a voter session", async () => {
      readSessionMock.mockResolvedValue({ userId: "", role: "VOTER_TEMP", nick: "voter" });

      const response = await sendSelected({ pollVoterAccessIds: ["access_1"], newLink: true });

      expect(response.status).toBe(403);
      await expect(response.json()).resolves.toEqual({ error: "forbidden" });
      expect(findReissuableVoterAccessIdsMock).not.toHaveBeenCalled();
      expect(reissueInviteLinksMock).not.toHaveBeenCalled();
    });

    it("refuses an organizer's request that comes from another site before reading the session", async () => {
      const response = await POST(
        new Request("http://localhost/api/admin/polls/poll_1/invites/send-selected", {
          method: "POST",
          headers: { "content-type": "application/json", origin: "https://evil.example" },
          body: JSON.stringify({ pollVoterAccessIds: ["access_1"], newLink: true })
        }) as never,
        { params: Promise.resolve({ pollId: "poll_1" }) }
      );

      expect(response.status).toBe(403);
      await expect(response.json()).resolves.toEqual({ error: "forbidden_origin" });
      expect(readSessionMock).not.toHaveBeenCalled();
      expect(findReissuableVoterAccessIdsMock).not.toHaveBeenCalled();
      expect(reissueInviteLinksMock).not.toHaveBeenCalled();
    });

    it("does not look at another organizer's poll", async () => {
      findOwnedPollMock.mockResolvedValue(null);

      const response = await sendSelected({ pollVoterAccessIds: ["access_1"], newLink: true });

      expect(response.status).toBe(404);
      expect(findReissuableVoterAccessIdsMock).not.toHaveBeenCalled();
      expect(reissueInviteLinksMock).not.toHaveBeenCalled();
    });
  });
});
