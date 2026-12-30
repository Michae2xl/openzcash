import "server-only";
import snapshot from "../../../data/coinholder/activity-q4-2026.json";
import { ACTIVE_CYCLE } from "./cycles";
import type { CoinholderActivitySeries } from "./analytics/model";
import { Q4_QUESTIONS } from "./q4-live";
import { readQ4Archive } from "./q4-tally-archive";
import { revealSeries } from "./q4-reveals";

const start = Date.parse(snapshot.startAt);
const close = Date.parse(snapshot.endAt);
const DAY = 86_400_000;

// OpenZcash's completed index retains non-empty UTC minutes and daily cumulative
// counters. Rebuild the chart buckets without replaying the vote chain on visits.
function castBuckets(entries: number[][], total: number) {
  let prior = -1;
  const hours = new Map<number, number>();
  const minutes = new Map<number, number>();
  for (const [offset, count] of entries) {
    const time = start + offset * 60_000;
    if (!Number.isSafeInteger(offset) || offset <= prior || time >= close ||
        !Number.isSafeInteger(count) || count < 1) throw new Error("Invalid Q4 cast bucket");
    prior = offset;
    const hour = time - time % 3_600_000;
    hours.set(hour, (hours.get(hour) ?? 0) + count);
    minutes.set(time, count);
  }
  function expand(series: Map<number, number>) {
    let cumulative = 0;
    const buckets = [...series].map(([time, count]) => {
      cumulative += count;
      return { at: new Date(time).toISOString(), count, cumulative };
    });
    if (cumulative !== total) throw new Error("Q4 cast total mismatch");
    return buckets;
  }
  return { minutes: expand(minutes), hours: expand(hours) };
}

function archivedCasts(): CoinholderActivitySeries {
  const { roundId, chainId, sourceUrls, fetchedAt, coverage, totals, unit } = snapshot;
  if (!snapshot.complete || roundId !== "q4-2026" || chainId !== "zvote-1" ||
      !Number.isFinite(Date.parse(fetchedAt)) || Date.parse(fetchedAt) < close)
    throw new Error("Incomplete Q4 cast archive");
  const all = new Map<number, number>();
  const proposals = snapshot.proposals.map(({ minutes, transactions, castMessages }, i) => {
    const series = castBuckets(minutes, castMessages);
    for (const [offset, count] of minutes) all.set(offset, (all.get(offset) ?? 0) + count);
    return { id: i + 1, transactions, castMessages, ...series };
  });
  if (all.size !== snapshot.minutes.length || snapshot.minutes.some(([offset, count]) => all.get(offset) !== count))
    throw new Error("Q4 proposal minutes do not reconcile");
  return {
    schemaVersion: 1, roundId, chainId, sourceUrls, fetchedAt, unit, coverage, totals, complete: true,
    ...castBuckets(snapshot.minutes, totals.castMessages), proposals,
  };
}

function archivedReveals(parts: ReturnType<typeof readQ4Archive>) {
  const fetchedAt = Date.parse(snapshot.revealsFetchedAt);
  if (!Number.isFinite(fetchedAt) || fetchedAt < close ||
      snapshot.revealOptions.join() !== "accept,reject,lower,abstain") throw new Error("Invalid Q4 reveal source");
  const days = Math.ceil((close - start) / DAY);
  const cutoffs = new Map<number, number[][]>();
  for (let i = 0; i < days; i++) {
    const rows = snapshot.proposals.map(({ reveals, part, question }) => {
      const counts = parts.find(p => p.part === part)?.counts?.[question];
      if (!counts || reveals.length !== days || reveals[i].length !== counts.length ||
          reveals[i].some((n, j) => n > counts[j] || (i === days - 1 && n !== counts[j])))
        throw new Error("Q4 reveal counters do not match the finalized ballot");
      return reveals[i];
    });
    if (i === days - 1) return revealSeries(close, fetchedAt, rows, cutoffs);
    cutoffs.set(start + (i + 1) * DAY, rows);
  }
  return null;
}

function loadArchive() {
  const parts = readQ4Archive();
  // A damaged history must never erase the final weights or create fake zeros.
  const matches = start === Date.parse(ACTIVE_CYCLE.voteOpen) && close === Date.parse(ACTIVE_CYCLE.voteClose)
    && snapshot.proposals.length === Q4_QUESTIONS.length && Q4_QUESTIONS.every((q, i) => {
      const row = snapshot.proposals[i];
      return q.issue === row.issue && q.id === row.question && q.part === row.part;
    });
  let casts = null, history = null;
  if (matches) {
    try { casts = archivedCasts(); } catch { console.warn("Q4 cast history failed validation."); }
    try { history = archivedReveals(parts); } catch { console.warn("Q4 reveal history failed validation."); }
  }
  return { parts, casts, history };
}

let archive: ReturnType<typeof loadArchive> | undefined;
export function readQ4ActivityArchive() {
  return archive ??= loadArchive();
}
