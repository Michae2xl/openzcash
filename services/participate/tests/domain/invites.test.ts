import { describe, expect, it } from "vitest";
import {
  generateInviteToken,
  generateReplacementInviteToken,
  inviteSessionKey,
  sessionMatchesInviteLink
} from "@/lib/domain/invites";

describe("inviteSessionKey", () => {
  it("is the same for one link and different for another", () => {
    const first = generateInviteToken();
    const second = generateInviteToken();

    expect(inviteSessionKey(first)).toBe(inviteSessionKey(first));
    expect(inviteSessionKey(first)).not.toBe(inviteSessionKey(second));
  });

  it("does not carry the link itself", () => {
    const link = generateInviteToken();

    expect(inviteSessionKey(link)).toMatch(/^[0-9a-f]{64}$/);
    expect(inviteSessionKey(link)).not.toContain(link);
  });
});

describe("generateReplacementInviteToken", () => {
  it("returns a different link each time, marked apart from a first link", () => {
    const first = generateReplacementInviteToken();
    const second = generateReplacementInviteToken();

    expect(first).not.toBe(second);
    expect(first).toMatch(/^r[0-9a-f]{48}$/);
    expect(generateInviteToken()).toMatch(/^[0-9a-f]{48}$/);
  });
});

describe("sessionMatchesInviteLink", () => {
  it("accepts a session opened from the voter's current link and rejects one from a replaced link", () => {
    const earlier = generateInviteToken();
    const replacement = generateReplacementInviteToken();

    expect(sessionMatchesInviteLink({ inviteKey: inviteSessionKey(earlier) }, earlier)).toBe(true);
    expect(sessionMatchesInviteLink({ inviteKey: inviteSessionKey(earlier) }, replacement)).toBe(false);
    expect(sessionMatchesInviteLink({ inviteKey: inviteSessionKey(replacement) }, replacement)).toBe(true);
  });

  it("keeps a session that carries no link key while the voter still has the first link", () => {
    expect(sessionMatchesInviteLink({}, generateInviteToken())).toBe(true);
  });

  it("ends a session that carries no link key once the voter's link is replaced", () => {
    expect(sessionMatchesInviteLink({}, generateReplacementInviteToken())).toBe(false);
  });
});
