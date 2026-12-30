/** Real archived replies shared by the Q4 route and page tests. */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { Q4_PARTS } from "./q4-live";
import { parseVoteSummary } from "./verify";
import { VOTE_CHAIN_HOSTS, voteSummaryUrl } from "./verify-sources";
import type { LiveSummary } from "./vote-chain";

export const q4Replies = Q4_PARTS.map(({ part, roundId }): LiveSummary => {
  const raw = readFileSync(`data/coinholder/q4-2026-part${part}-summary.json`);
  const host = VOTE_CHAIN_HOSTS[0];
  return {
    ok: true, summary: parseVoteSummary(JSON.parse(raw.toString("utf8"))),
    host, url: voteSummaryUrl(host.origin, roundId), bytes: raw.length,
    sha256: createHash("sha256").update(raw).digest("hex"),
    fetchedAt: "2026-12-30T03:57:03.000Z",
  };
});

export const q4Reply = (id: string) => q4Replies.find(r => r.url.endsWith(id))!;
