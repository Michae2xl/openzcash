import { createHash, randomBytes } from "node:crypto";

// A replacement link starts with a letter that the hexadecimal token of a first
// link never contains, so the two can be told apart without a database column.
const REPLACEMENT_TOKEN_MARK = "r";

export function generateInviteToken() {
  return randomBytes(24).toString("hex");
}

export function generateReplacementInviteToken() {
  return `${REPLACEMENT_TOKEN_MARK}${generateInviteToken()}`;
}

// A voter session carries this value in place of the invite link that opened
// it, so the session can be matched to the voter's current link without
// keeping the link itself in the cookie.
export function inviteSessionKey(inviteToken: string) {
  return createHash("sha256").update(inviteToken).digest("hex");
}

// A session issued before sessions carried a key stays valid while the voter
// still has the first link, and ends like any other once that link is replaced.
export function sessionMatchesInviteLink(
  session: { inviteKey?: string },
  inviteToken: string
) {
  if (!session.inviteKey) {
    return !inviteToken.startsWith(REPLACEMENT_TOKEN_MARK);
  }

  return session.inviteKey === inviteSessionKey(inviteToken);
}
