import "server-only";
import first from "../../../data/coinholder/q4-2026-part1-summary.json";
import second from "../../../data/coinholder/q4-2026-part2-summary.json";
import { Q4_PARTS } from "./q4-live";
import { readCounts } from "./q4-live-server";
import { finalWeights, type Q4TallyPart } from "./q4-tally";
import { VOTE_CHAIN_HOSTS, voteSummaryUrl } from "./verify-sources";

const snapshots = [
  { raw: first, fetchedAt: "2026-12-30T03:57:01.771Z" },
  { raw: second, fetchedAt: "2026-12-30T03:57:02.482Z" },
];

/** Reuse the live reader's checks on each independent, finalized ballot. */
export function readQ4Archive(): Q4TallyPart[] {
  return Q4_PARTS.map((part, i) => {
    const { raw, fetchedAt } = snapshots[i];
    const data = readCounts(raw, part, finalWeights);
    if (!data.weights) throw new Error("Unfinalized Q4 archive");
    return {
      ...data, part: part.part, status: "current", fetchedAt,
      url: voteSummaryUrl(VOTE_CHAIN_HOSTS[0].origin, part.roundId),
    };
  });
}
