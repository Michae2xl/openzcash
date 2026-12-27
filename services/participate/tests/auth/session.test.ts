import { beforeEach, describe, expect, it, vi } from "vitest";

const { cookiesMock, findUniqueMock, pollVoterAccessFindUniqueMock } = vi.hoisted(() => ({
  cookiesMock: vi.fn(),
  findUniqueMock: vi.fn(),
  pollVoterAccessFindUniqueMock: vi.fn()
}));

vi.mock("next/headers", () => ({
  cookies: cookiesMock
}));

vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: findUniqueMock
    },
    pollVoterAccess: {
      findUnique: pollVoterAccessFindUniqueMock
    }
  }
}));

import { readSession } from "@/lib/auth/session";
import { generateReplacementInviteToken, inviteSessionKey } from "@/lib/domain/invites";
import {
  createSessionToken,
  verifySessionToken
} from "@/lib/auth/session-token";

beforeEach(() => {
  cookiesMock.mockReset();
  findUniqueMock.mockReset();
  pollVoterAccessFindUniqueMock.mockReset();
});

describe("session helpers", () => {
  it("issues distinct sessions for the same account in the same second", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-12T23:00:00Z"));
    try {
      const account = { subjectType: "user" as const, userId: "user_1", nick: "alice", role: "USER" as const };
      const [first, second] = await Promise.all([createSessionToken(account), createSessionToken(account)]);
      expect(first).not.toBe(second);
      await expect(verifySessionToken(first)).resolves.toEqual(account);
      await expect(verifySessionToken(second)).resolves.toEqual(account);
    } finally { vi.useRealTimers(); }
  });
  it("rejects weak production signing secrets", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ZCAP_SESSION_SECRET", "weak");
    try {
      await expect(createSessionToken({ subjectType: "user", userId: "user_1", nick: "alice", role: "USER" })).rejects.toThrow("at least 32 bytes");
    } finally { vi.unstubAllEnvs(); }
  });
  it("verifies signed session tokens", async () => {
    const token = await createSessionToken({
      subjectType: "user",
      userId: "user_1",
      nick: "alice",
      role: "ADMIN"
    });

    await expect(verifySessionToken(token)).resolves.toEqual({
      subjectType: "user",
      userId: "user_1",
      nick: "alice",
      role: "ADMIN"
    });
    await expect(verifySessionToken("bad-token")).resolves.toBeNull();
  });

  it("returns null for disabled users when reading sessions", async () => {
    const token = await createSessionToken({
      subjectType: "user",
      userId: "user_1",
      nick: "alice",
      role: "ADMIN"
    });

    cookiesMock.mockResolvedValue({
      get: vi.fn().mockReturnValue({ value: token })
    });
    findUniqueMock.mockResolvedValue({
      id: "user_1",
      nick: "alice",
      role: "ADMIN",
      status: "DISABLED"
    });

    await expect(readSession()).resolves.toBeNull();
  });

  it("reads active temporary poll voter sessions", async () => {
    const token = await createSessionToken({
      subjectType: "poll_voter_access",
      userId: "",
      pollVoterAccessId: "access_1",
      pollId: "poll_1",
      nick: "michae2xl",
      role: "VOTER_TEMP"
    });

    cookiesMock.mockResolvedValue({
      get: vi.fn().mockReturnValue({ value: token })
    });
    pollVoterAccessFindUniqueMock.mockResolvedValue({
      id: "access_1",
      pollId: "poll_1",
      nick: "michae2xl",
      status: "ACTIVE",
      inviteToken: "0f".repeat(24),
      poll: { communityId: "community_a" },
      expiresAt: new Date("2099-04-22T22:56:36.000Z")
    });

    await expect(readSession()).resolves.toEqual({
      subjectType: "poll_voter_access",
      userId: "",
      pollVoterAccessId: "access_1",
      pollId: "poll_1",
      nick: "michae2xl",
      role: "VOTER_TEMP"
    });
  });

  it("returns null for expired temporary poll voter sessions", async () => {
    const token = await createSessionToken({
      subjectType: "poll_voter_access",
      userId: "",
      pollVoterAccessId: "access_1",
      pollId: "poll_1",
      nick: "michae2xl",
      role: "VOTER_TEMP"
    });

    cookiesMock.mockResolvedValue({
      get: vi.fn().mockReturnValue({ value: token })
    });
    pollVoterAccessFindUniqueMock.mockResolvedValue({
      id: "access_1",
      pollId: "poll_1",
      nick: "michae2xl",
      status: "ACTIVE",
      expiresAt: new Date("2020-04-22T22:56:36.000Z")
    });

    await expect(readSession()).resolves.toBeNull();
  });

  it("rejects a signed temporary session for an unassigned legacy poll", async () => {
    const token = await createSessionToken({
      subjectType: "poll_voter_access", userId: "", pollVoterAccessId: "access_1",
      pollId: "poll_1", nick: "alice", role: "VOTER_TEMP"
    });
    cookiesMock.mockResolvedValue({ get: vi.fn().mockReturnValue({ value: token }) });
    pollVoterAccessFindUniqueMock.mockResolvedValue({
      id: "access_1", pollId: "poll_1", nick: "alice", status: "ACTIVE",
      poll: { communityId: null }, expiresAt: new Date("2099-04-22T22:56:36.000Z")
    });
    await expect(readSession()).resolves.toBeNull();
  });

  it("keeps a temporary session opened from the voter's current invite link", async () => {
    const token = await createSessionToken({
      subjectType: "poll_voter_access", userId: "", pollVoterAccessId: "access_1",
      pollId: "poll_1", nick: "alice", role: "VOTER_TEMP", inviteKey: inviteSessionKey("current_link")
    });
    cookiesMock.mockResolvedValue({ get: vi.fn().mockReturnValue({ value: token }) });
    pollVoterAccessFindUniqueMock.mockResolvedValue({
      id: "access_1", pollId: "poll_1", nick: "alice", status: "ACTIVE", inviteToken: "current_link",
      poll: { communityId: "community_a" }, expiresAt: new Date("2099-04-22T22:56:36.000Z")
    });
    await expect(readSession()).resolves.toEqual({
      subjectType: "poll_voter_access", userId: "", pollVoterAccessId: "access_1",
      pollId: "poll_1", nick: "alice", role: "VOTER_TEMP"
    });
  });

  it("ends a temporary session once the organizer replaces the voter's invite link", async () => {
    const token = await createSessionToken({
      subjectType: "poll_voter_access", userId: "", pollVoterAccessId: "access_1",
      pollId: "poll_1", nick: "alice", role: "VOTER_TEMP", inviteKey: inviteSessionKey("earlier_link")
    });
    cookiesMock.mockResolvedValue({ get: vi.fn().mockReturnValue({ value: token }) });
    pollVoterAccessFindUniqueMock.mockResolvedValue({
      id: "access_1", pollId: "poll_1", nick: "alice", status: "ACTIVE", inviteToken: "new_link",
      poll: { communityId: "community_a" }, expiresAt: new Date("2099-04-22T22:56:36.000Z")
    });
    await expect(readSession()).resolves.toBeNull();
  });

  it("ends a temporary session that carries no link key once the voter's link is replaced", async () => {
    const token = await createSessionToken({
      subjectType: "poll_voter_access", userId: "", pollVoterAccessId: "access_1",
      pollId: "poll_1", nick: "alice", role: "VOTER_TEMP"
    });
    cookiesMock.mockResolvedValue({ get: vi.fn().mockReturnValue({ value: token }) });
    pollVoterAccessFindUniqueMock.mockResolvedValue({
      id: "access_1", pollId: "poll_1", nick: "alice", status: "ACTIVE",
      inviteToken: generateReplacementInviteToken(),
      poll: { communityId: "community_a" }, expiresAt: new Date("2099-04-22T22:56:36.000Z")
    });
    await expect(readSession()).resolves.toBeNull();
  });
});
