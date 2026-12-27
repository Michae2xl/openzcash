import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  findUniqueInviteMock,
  updateInviteManyMock,
  updatePollVoterAccessMock,
  readSessionMock,
  writeSessionCookieMock
} = vi.hoisted(() => ({
  findUniqueInviteMock: vi.fn(),
  updateInviteManyMock: vi.fn(),
  updatePollVoterAccessMock: vi.fn(),
  readSessionMock: vi.fn(),
  writeSessionCookieMock: vi.fn()
}));

vi.mock("@/lib/db", () => ({
  db: {
    pollInvite: {
      findUnique: findUniqueInviteMock,
      updateMany: updateInviteManyMock
    },
    pollVoterAccess: {
      update: updatePollVoterAccessMock
    }
  }
}));

vi.mock("@/lib/auth/session", () => ({
  readSession: readSessionMock,
  writeSessionCookie: writeSessionCookieMock
}));

import * as inviteOpenRoute from "@/app/invites/[inviteToken]/open/route";
import { inviteSessionKey } from "@/lib/domain/invites";

const { POST } = inviteOpenRoute;

function voterInvite(overrides: Record<string, unknown> = {}) {
  return {
    id: "invite_1",
    pollId: "poll_1",
    poll: { communityId: "community_1" },
    openedAt: null,
    pollVoterAccessId: "access_1",
    pollVoterAccess: {
      id: "access_1",
      pollId: "poll_1",
      nick: "michae2xl",
      status: "ACTIVE",
      inviteToken: "token_1",
      expiresAt: new Date(Date.now() + 60_000)
    },
    ...overrides
  };
}

function openInvite(inviteToken = "token_1", headers: Record<string, string> = { origin: "http://localhost" }) {
  return POST(
    new Request(`http://localhost/invites/${inviteToken}/open`, { method: "POST", headers }) as never,
    { params: Promise.resolve({ inviteToken }) }
  );
}

beforeEach(() => {
  findUniqueInviteMock.mockReset();
  updateInviteManyMock.mockReset();
  updatePollVoterAccessMock.mockReset();
  readSessionMock.mockReset();
  writeSessionCookieMock.mockReset();
  readSessionMock.mockResolvedValue(null);
});

describe("invite open route", () => {
  it("has no GET or HEAD handler, so following or previewing the link cannot use it up", () => {
    expect(inviteOpenRoute).not.toHaveProperty("GET");
    expect(inviteOpenRoute).not.toHaveProperty("HEAD");
  });

  it("rejects a request from another site before reading the invite", async () => {
    for (const headers of [{ origin: "https://evil.example" }, {}] as Record<string, string>[]) {
      const response = await openInvite("token_1", headers);

      expect(response.status).toBe(403);
      await expect(response.json()).resolves.toEqual({ error: "forbidden_origin" });
    }

    expect(findUniqueInviteMock).not.toHaveBeenCalled();
    expect(updateInviteManyMock).not.toHaveBeenCalled();
    expect(writeSessionCookieMock).not.toHaveBeenCalled();
  });

  it("rejects an invite from unassigned legacy history before creating a session", async () => {
    findUniqueInviteMock.mockResolvedValue(voterInvite({ id: "legacy_invite", pollId: "legacy_poll", poll: { communityId: null } }));

    const response = await openInvite("legacy");

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://localhost/invites/legacy");
    expect(writeSessionCookieMock).not.toHaveBeenCalled();
    expect(updateInviteManyMock).not.toHaveBeenCalled();
    expect(updatePollVoterAccessMock).not.toHaveBeenCalled();
  });

  it("sends a member invite back to its page without mutating invite state", async () => {
    findUniqueInviteMock.mockResolvedValue({
      id: "invite_1",
      pollId: "poll_1",
      poll: { communityId: "community_1" },
      openedAt: null
    });

    const response = await openInvite();

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://localhost/invites/token_1");
    expect(updateInviteManyMock).not.toHaveBeenCalled();
    expect(writeSessionCookieMock).not.toHaveBeenCalled();
  });

  it("opens a one-time poll voter access invite directly into the poll session", async () => {
    findUniqueInviteMock.mockResolvedValue(voterInvite());
    updateInviteManyMock.mockResolvedValue({ count: 1 });
    updatePollVoterAccessMock.mockResolvedValue({ id: "access_1" });

    const response = await openInvite();

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://localhost/polls/poll_1");
    expect(updateInviteManyMock).toHaveBeenCalledWith({
      where: {
        id: "invite_1",
        inviteToken: "token_1",
        openedAt: null
      },
      data: expect.objectContaining({
        status: "OPENED",
        lastError: null
      })
    });
    expect(writeSessionCookieMock).toHaveBeenCalledWith({
      subjectType: "poll_voter_access",
      userId: "",
      pollVoterAccessId: "access_1",
      pollId: "poll_1",
      nick: "michae2xl",
      role: "VOTER_TEMP",
      inviteKey: inviteSessionKey("token_1")
    });
  });

  it("rejects reused one-time poll voter access links", async () => {
    findUniqueInviteMock.mockResolvedValue(voterInvite({ openedAt: new Date() }));
    updateInviteManyMock.mockResolvedValue({ count: 0 });

    const response = await openInvite();

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://localhost/invites/token_1");
    expect(writeSessionCookieMock).not.toHaveBeenCalled();
    expect(updatePollVoterAccessMock).not.toHaveBeenCalled();
  });

  it("creates no session when another request opened the invite first", async () => {
    findUniqueInviteMock.mockResolvedValue(voterInvite());
    updateInviteManyMock.mockResolvedValue({ count: 0 });

    const response = await openInvite();

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://localhost/invites/token_1");
    expect(writeSessionCookieMock).not.toHaveBeenCalled();
    expect(updatePollVoterAccessMock).not.toHaveBeenCalled();
  });

  it("rejects an invite whose voter access is no longer active", async () => {
    findUniqueInviteMock.mockResolvedValue(
      voterInvite({
        pollVoterAccess: {
          id: "access_1",
          pollId: "poll_1",
          nick: "michae2xl",
          status: "ACTIVE",
          inviteToken: "token_1",
          expiresAt: new Date(Date.now() - 1)
        }
      })
    );

    const response = await openInvite();

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://localhost/invites/token_1");
    expect(updateInviteManyMock).not.toHaveBeenCalled();
    expect(writeSessionCookieMock).not.toHaveBeenCalled();
  });

  it("allows a reused one-time link when the same browser already has the session", async () => {
    findUniqueInviteMock.mockResolvedValue(voterInvite({ openedAt: new Date() }));
    readSessionMock.mockResolvedValue({
      subjectType: "poll_voter_access",
      pollVoterAccessId: "access_1",
      pollId: "poll_1",
      nick: "michae2xl",
      role: "VOTER_TEMP"
    });

    const response = await openInvite();

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://localhost/polls/poll_1");
    expect(updateInviteManyMock).not.toHaveBeenCalled();
    expect(writeSessionCookieMock).not.toHaveBeenCalled();
  });

  it("does not let another voter's session through a used link", async () => {
    findUniqueInviteMock.mockResolvedValue(voterInvite({ openedAt: new Date() }));
    readSessionMock.mockResolvedValue({
      subjectType: "poll_voter_access",
      pollVoterAccessId: "access_2",
      pollId: "poll_1",
      nick: "someone-else",
      role: "VOTER_TEMP"
    });

    const response = await openInvite();

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://localhost/invites/token_1");
    expect(updateInviteManyMock).not.toHaveBeenCalled();
    expect(writeSessionCookieMock).not.toHaveBeenCalled();
  });

  it("keeps a link with unusual characters inside its own page address", async () => {
    findUniqueInviteMock.mockResolvedValue(null);

    const response = await openInvite("../admin");

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://localhost/invites/..%2Fadmin");
  });
});
