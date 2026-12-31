import type { Round } from "./types";
import { verifyRound } from "./verify";
import { chainReport } from "./verify-export";
import { VOTE_CHAIN_ROUNDS } from "./verify-sources";
import { fetchVoteSummary } from "./vote-chain";

/** The overview, proposal pages and downloads share one source comparison. */
export async function readVerification(round: Round) {
  const ids = VOTE_CHAIN_ROUNDS[round.id] ?? [];
  const results = await Promise.all(ids.map(id => fetchVoteSummary(id)));
  const summaries = results.flatMap(r => r.ok ? [r.summary] : []);
  return {
    check: verifyRound(round, summaries),
    chain: chainReport(round.id, results),
  };
}
