import "server-only";
import { z } from "zod";
import { SUPPLY_ZEC } from "./derive";
import { Q4_PARTS, type Q4LivePart } from "./q4-live";
import { createQ4Reader, type Q4SummaryProposals } from "./q4-live-server";
import { UNITS_PER_ZEC } from "./verify";

export type Q4TallyPart = Q4LivePart & {
  /** Final chain ZEC by source question and option. Null until finalized. */
  weights: Record<number, number[]> | null;
};

// As in Q3, the vote chain counts eighths of a ZEC. Proto JSON can omit
// zeroes. Only accept integers that are exactly representable in this unit.
const units = z.union([
  z.int().nonnegative(),
  z.string().regex(/^(0|[1-9][0-9]{0,8})$/).transform(Number),
]).default(0);

export function finalWeights(proposals: Q4SummaryProposals): Record<number, number[]> {
  // A round can also finalize on timeout. The summary does not carry
  // tally_timed_out, so do not mistake a missing decrypted tally for zero.
  if (!proposals.some(({ options }) => options.some((o) => o.total_value !== undefined))) {
    throw new Error("Q4 summary contains no decrypted weights");
  }
  const weights: Record<number, number[]> = {};
  for (const { id, options } of proposals) {
    // The shared reader has checked the pinned labels, order and identities,
    // including the FPF renewal's two options. Never invent extra answers.
    if (options.some((o) => o.ballot_count > 0) && options.every((o) => o.total_value === undefined)) {
      throw new Error("Missing final Q4 weights");
    }
    const values = options.map((o) => units.parse(o.total_value));
    if (values.some((n, i) => n > 0 && options[i].ballot_count === 0)) {
      throw new Error("Q4 weight without revealed shares");
    }
    if (values.reduce((sum, n) => sum + n, 0) > SUPPLY_ZEC * UNITS_PER_ZEC) {
      throw new Error("Q4 proposal exceeds the available supply");
    }
    weights[id] = values.map((n) => n / UNITS_PER_ZEC);
  }
  return weights;
}

const readers = Q4_PARTS.map((part) => createQ4Reader(part, finalWeights));

/** Read public chain counts during tallying and weights after finalization.
 * Neither establishes an official FPF funding decision. */
export async function readQ4Tally(): Promise<Q4TallyPart[]> {
  return Promise.all(readers.map((read) => read()));
}
