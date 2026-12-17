import "server-only";
import { z } from "zod";
import { readBoundedJson } from "@/lib/zarvis/request-body";
import { ACTIVE_CYCLE, COINHOLDER_REPOSITORY } from "./cycles";
import { Q4_PARTS, type Q4LivePart } from "./q4-live";
import { voteSummaryUrl, VOTE_CHAIN_HOSTS } from "./verify-sources";

type Part = (typeof Q4_PARTS)[number];
const FRESH_MS = 55_000;
const RETRY_MS = 15_000;
const HOST_TIMEOUT_MS = 2_500;
const MAX_BYTES = 128 * 1024;
const GRANT_OPTIONS = [
  "Accept", "Reject - Do Not Support the Proposed Project",
  "Reject - Would Reconsider in a Future Round at a Lower Amount", "Abstain",
];
const ADMIN_OPTIONS = ["Accept", "Reject"];

// The active vote chain publishes revealed shares. Proto JSON omits zero
// counts and the index of the first option. Never infer a missing option.
const summary = z.object({
  vote_round_id: z.string(),
  status: z.literal(1), // ACTIVE
  vote_end_time: z.literal(Date.parse(ACTIVE_CYCLE.voteClose) / 1000),
  proposals: z.array(z.object({
    id: z.int().positive(),
    title: z.string(),
    description: z.string(),
    options: z.array(z.object({
      label: z.string(),
      index: z.int().nonnegative().default(0),
      ballot_count: z.int().nonnegative().default(0),
    })).max(4),
  })).max(32),
});

function readCounts(raw: unknown, part: Part): Record<number, number[]> {
  const body = summary.parse(raw);
  if (body.vote_round_id !== Buffer.from(part.roundId, "hex").toString("base64") ||
      body.proposals.length !== part.questions.length) {
    throw new Error("Unexpected Q4 ballot");
  }
  const counts: Record<number, number[]> = {};
  for (const [i, question] of part.questions.entries()) {
    const proposal = body.proposals[i];
    const { title, applicant, usd, issue } = question;
    const expectedTitle = `${title} — ${applicant} — $${usd.toLocaleString("en-US")} USD`;
    const description = proposal.description.trimEnd();
    const matchesSource = issue === null
      ? description.endsWith("- Category: Program Administration (2027)")
      : description.endsWith(`- GitHub: [Issue ${issue}](https://github.com/${COINHOLDER_REPOSITORY}/issues/${issue})`);
    if (proposal.id !== question.id || !matchesSource || proposal.title !== expectedTitle) {
      throw new Error("Unexpected Q4 question");
    }
    const labels = issue === null ? ADMIN_OPTIONS : GRANT_OPTIONS;
    if (proposal.options.length !== labels.length ||
        proposal.options.some((option, j) => option.index !== j || option.label !== labels[j])) {
      throw new Error("Unexpected Q4 options");
    }
    counts[question.id] = proposal.options.map((option) => option.ballot_count);
  }
  return counts;
}

async function refresh(part: Part): Promise<Q4LivePart | null> {
  for (const host of VOTE_CHAIN_HOSTS) {
    const url = voteSummaryUrl(host.origin, part.roundId);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), HOST_TIMEOUT_MS);
    try {
      const signal = controller.signal;
      const { ok, headers, body } = await fetch(url, {
        headers: { accept: "application/json" }, cache: "no-store", redirect: "error", signal,
      });
      if (!ok) continue;
      const raw = await readBoundedJson({ headers, body, signal }, MAX_BYTES, HOST_TIMEOUT_MS);
      const counts = readCounts(raw, part);
      return { part: part.part, status: "current", url, counts, fetchedAt: new Date().toISOString() };
    } catch {
      // A malformed or mismatched answer also warrants trying the mirror.
    } finally {
      clearTimeout(timer);
      controller.abort();
    }
  }
  return null;
}

// Each part has its own question IDs, provenance, cache and failure state.
function createReader(part: Part) {
  let snapshot: Q4LivePart = {
    part: part.part, status: "unavailable", url: voteSummaryUrl(VOTE_CHAIN_HOSTS[0].origin, part.roundId),
    counts: null, fetchedAt: null,
  };
  let nextAttempt = 0;
  let pending: Promise<Q4LivePart> | null = null;
  return async () => {
    if (pending) return pending;
    if (Date.now() < nextAttempt) return snapshot;
    pending = refresh(part).then((fresh) => {
      if (fresh) snapshot = fresh;
      else if (snapshot.counts) snapshot = { ...snapshot, status: "stale" };
      nextAttempt = Date.now() + (fresh ? FRESH_MS : RETRY_MS);
      return snapshot;
    }).finally(() => { pending = null; });
    return pending;
  };
}

const readers = Q4_PARTS.map(createReader);
export async function readQ4Live(): Promise<Q4LivePart[]> {
  return Promise.all(readers.map((read) => read()));
}
