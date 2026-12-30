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
  status: z.literal([1, 2, 3]), // ACTIVE, TALLYING, FINALIZED
  vote_end_time: z.literal(Date.parse(ACTIVE_CYCLE.voteClose) / 1000),
  proposals: z.array(z.object({
    id: z.int().positive(),
    title: z.string(),
    description: z.string(),
    options: z.array(z.object({
      label: z.string(),
      index: z.int().nonnegative().default(0),
      ballot_count: z.int().nonnegative().default(0),
      total_value: z.unknown().optional(), // Only the post-close reader can interpret weights.
    })).max(4),
  })).max(32),
});

export type Q4SummaryProposals = z.infer<typeof summary>["proposals"];
type ReadWeights = (proposals: Q4SummaryProposals) => Record<number, number[]>;
type Snapshot = Q4LivePart & { weights: ReturnType<ReadWeights> | null };

// Descriptions are optional display copy. A missing or malformed excerpt must
// never discard valid counters or turn the source into rendered markup.
function excerpt(value: string, limit: number) {
  if (/<[a-z!/?]/i.test(value)) return "";
  const text = value.replace(/[\s\p{Cc}]+/gu, " ").trim();
  if (text.length <= limit) return text;
  const chars = Array.from(text);
  return chars.length <= limit ? text : chars.slice(0, limit - 1).join("").trimEnd() + "…";
}

function questionDetails(description: string, hasIssue: boolean) {
  // The exact source suffix has already been checked. Valar can place both
  // footer fields on one line or give each field its own line.
  const body = hasIssue ? description.slice(0, description.lastIndexOf("- GitHub:")) : description;
  const marker = "- Category:";
  const at = body.lastIndexOf(marker);
  return {
    summary: excerpt(at < 0 ? body : body.slice(0, at), 600),
    category: at < 0 ? "" : excerpt(body.slice(at + marker.length), 100),
  };
}

export function readCounts(raw: unknown, part: Part, readWeights?: ReadWeights, historical = false) {
  const body = summary.parse(raw);
  const expectedPhase = readWeights ? body.status === 2 || body.status === 3 : body.status === 1;
  if (!expectedPhase ||
      body.vote_round_id !== Buffer.from(part.roundId, "hex").toString("base64") ||
      body.proposals.length !== part.questions.length) {
    throw new Error("Unexpected Q4 ballot");
  }
  const counts: Record<number, number[]> = {};
  const details: NonNullable<Q4LivePart["details"]> = {};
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
    if (historical && proposal.options.some(({ total_value: value }) =>
      value !== undefined && value !== "0" && value !== 0)) throw new Error("Premature historical weight");
    counts[question.id] = proposal.options.map((option) => option.ballot_count);
    const detail = questionDetails(description, issue !== null);
    if (detail.summary || detail.category) details[question.id] = detail;
  }
  const weights = body.status === 3 && readWeights ? readWeights(body.proposals) : null;
  return { counts, weights, details: Object.keys(details).length ? details : undefined };
}

/** Parse a height-pinned, active ballot using the live reader's identity checks. */
export function historicalQ4Counts(raw: unknown, part: Part) {
  const { counts } = readCounts(raw, part, undefined, true);
  return part.questions.map(question => counts[question.id]);
}

async function refresh(part: Part, readWeights?: ReadWeights): Promise<Snapshot | null> {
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
      const data = readCounts(raw, part, readWeights);
      return { part: part.part, status: "current", url, ...data, fetchedAt: new Date().toISOString() };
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
export function createQ4Reader(part: Part, readWeights?: ReadWeights) {
  const unavailable: Snapshot = {
    part: part.part, status: "unavailable", url: voteSummaryUrl(VOTE_CHAIN_HOSTS[0].origin, part.roundId),
    counts: null, weights: null, fetchedAt: null,
  };
  let snapshot = unavailable;
  let nextAttempt = 0;
  let pending: Promise<Snapshot> | null = null;
  return async () => {
    // Don't request or return even cached tally data before the deadline.
    if (readWeights && Date.now() < Date.parse(ACTIVE_CYCLE.voteClose)) return unavailable;
    if (pending) return pending;
    if (Date.now() < nextAttempt) return snapshot;
    pending = refresh(part, readWeights).then((fresh) => {
      // A lagging mirror cannot supersede an already finalized ballot.
      if (fresh && (!snapshot.weights || fresh.weights)) snapshot = fresh;
      else if (snapshot.counts) snapshot = { ...snapshot, status: "stale" };
      nextAttempt = Date.now() + (snapshot.status === "current" ? FRESH_MS : RETRY_MS);
      return snapshot;
    }).finally(() => { pending = null; });
    return pending;
  };
}

const readers = Q4_PARTS.map((part) => createQ4Reader(part));
export async function readQ4Live(): Promise<Q4LivePart[]> {
  const parts = await Promise.all(readers.map((read) => read()));
  // Preserve the live API and never send tally fields while voting is open.
  return parts.map(({ part, status, url, counts, details, fetchedAt }) => ({ part, status, url, counts, details, fetchedAt }));
}
