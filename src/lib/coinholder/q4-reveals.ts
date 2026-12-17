import "server-only";
import { z } from "zod";
import { readBoundedJson } from "@/lib/zarvis/request-body";
import { ACTIVE_CYCLE } from "./cycles";
import { COINHOLDER_REVEALS_RPC, type CoinholderRevealHistory, type CoinholderRevealBucket } from "./analytics/reveals";
import { Q4_PARTS, Q4_QUESTIONS, type Q4LivePart } from "./q4-live";
import { decodeRevealSummary } from "./q4-reveals-proto";

export type Q4Reveals = Pick<CoinholderRevealHistory, "days" | "proposals" | "fetchedAt">;
const START = Date.parse(ACTIVE_CYCLE.voteOpen);
const CLOSE = Date.parse(ACTIVE_CYCLE.voteClose);
const DAY = 86_400_000;
const TIMEOUT = 8_000;
const PAGE_BUDGET = 1_500;
const height = z.union([z.int().positive(), z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.int().positive())]);
const headers = z.object({ result: z.object({
  block_metas: z.array(z.object({ header: z.object({
    height, chain_id: z.literal("zvote-1"), time: z.string().datetime(),
  }) })).min(1).max(20),
}) });
const state = z.object({ result: z.object({
  response: z.object({ height, code: z.literal(0), value: z.string().min(1) }),
}) });

type Header = { height: number; time: number };
type Bracket = { before?: Header; after?: Header };
type Read = (path: string) => Promise<unknown>;

// At most twelve UTC cutoffs. Keep partial search progress for a cold process,
// but publish only days backed by BOTH round IDs at the same bracketed height.
const brackets = new Map<number, Bracket>();
const cutoffs = new Map<number, number[][]>();
let pending: Promise<void> | undefined;
let retryAt = 0;

async function getHeaders(read: Read, block?: number) {
  const query = block ? `?minHeight=${Math.max(1, block - 9)}&maxHeight=${block + 10}` : "";
  const metas = headers.parse(await read("/blockchain" + query)).result.block_metas;
  const rows = metas.map(({ header }) => ({ height: header.height, time: Date.parse(header.time) }));
  if (rows.some((row) => !Number.isFinite(row.time)) || (block && !rows.some((row) => row.height === block))) {
    throw new Error("Missing vote-chain header");
  }
  return rows;
}

// Estimate only the next height to query. Never estimate the cutoff itself.
// As in scripts/coinholder-reveals.py, require consecutive headers spanning midnight.
async function findCutoff(target: number, latest: Header[], read: Read) {
  const range = brackets.get(target) ?? { before: brackets.get(target - DAY)?.before };
  brackets.set(target, range);
  let rows = latest;
  for (let i = 0; i < 24; i++) {
    for (const row of rows) {
      if (row.time < target && (!range.before || row.height > range.before.height)) range.before = row;
      if (row.time >= target && (!range.after || row.height < range.after.height)) range.after = row;
    }
    const { before, after } = range;
    if (!after || (before && before.height >= after.height)) {
      brackets.delete(target);
      throw new Error("Invalid UTC bracket");
    }
    if (before && after.height === before.height + 1) return before.height;
    const span = before ? after.height - before.height : after.height - 1;
    const step = before ? span * (after.time - target) / (after.time - before.time)
      : Math.max(DAY / 1000, (after.time - target) / 1000);
    const probe = after.height - Math.max(1, Math.min(span - 1, Math.round(step)));
    if (probe < 1) throw new Error("No earlier block");
    rows = await getHeaders(read, probe);
  }
  throw new Error("UTC bracket search exhausted");
}

async function fillCutoffs(lastDay: number, live: number[][]) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  let budget = 24;
  const read: Read = async path => {
    if (--budget < 0) throw new Error("Reveal request budget exhausted");
    const { signal } = controller;
    signal.throwIfAborted();
    const { ok, headers, body } = await fetch(COINHOLDER_REVEALS_RPC + path, {
      signal, redirect: "error", cache: "no-store", headers: { accept: "application/json" },
    });
    if (!ok) {
      void body?.cancel().catch(() => {});
      throw new Error("Vote-chain archive unavailable");
    }
    return readBoundedJson({ headers, body, signal }, 256 * 1024, TIMEOUT);
  };
  try {
    const latest = await getHeaders(read);
    for (let target = START + DAY; target <= lastDay; target += DAY) {
      if (cutoffs.has(target)) continue;
      const block = await findCutoff(target, latest, read);
      const halves = await Promise.all(Q4_PARTS.map(async part => {
        const query = new URLSearchParams({
          path: '"/svote.v1.Query/VoteSummary"', data: `0x0a20${part.roundId}`, height: String(block), prove: "false",
        });
        const { response } = state.parse(await read("/abci_query?" + query)).result;
        if (response.height !== block) throw new Error("Wrong historical vote-chain height");
        return decodeRevealSummary(response.value, part);
      }));
      const snapshot = halves.flat();
      const previous = cutoffs.get(target - DAY);
      snapshot.forEach((row, i) => {
        if (row.some((n, option) => n > live[i][option])) throw new Error("Historical count exceeds current count");
        bucket(target - DAY, target, row, previous?.[i]);
      });
      cutoffs.set(target, snapshot);
    }
  } catch {
    retryAt = Date.now() + 30_000;
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

function safe(value: number) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error("Invalid revealed share count");
  return value;
}
const named = ([accept, reject, lower = 0, abstain = 0]: number[]) => ({ accept, reject, lower, abstain });
const sum = (values: number[]) => safe(values.reduce((a, b) => a + b, 0));

function bucket(start: number, end: number, row: number[], previous?: number[]): CoinholderRevealBucket {
  const delta = row.map((n, i) => safe(safe(n) - (previous?.[i] ?? 0)));
  return {
    at: new Date(start).toISOString(), until: new Date(end).toISOString(),
    counts: named(delta), cumulative: named(row), total: sum(delta), cumulativeTotal: sum(row),
  };
}

/** On the opening UTC day the round counters are already the daily totals.
 * Later days need exact archived states. No interpolation, hole filling or
 * weights from encrypted shares. A missing boundary leaves history unavailable. */
export async function readQ4Reveals(parts: Q4LivePart[]): Promise<Q4Reveals | null> {
  try {
    if (parts.length !== Q4_PARTS.length || parts.some(p => p.status !== "current" || !p.counts || !p.fetchedAt)) return null;
    const stamps = parts.map(p => Date.parse(p.fetchedAt!));
    const newest = Math.max(...stamps);
    const until = Math.min(CLOSE, newest);
    const lastDay = Math.floor(until / DAY) * DAY;
    if (!Number.isFinite(until) || lastDay < START || Math.min(...stamps) < lastDay) return null;
    const live = Q4_QUESTIONS.map(q => {
      const row = parts.find(p => p.part === q.part)?.counts?.[q.id];
      if (!row || row.length !== (q.issue === null ? 2 : 4)) throw new Error("Incomplete Q4 question");
      return row;
    });
    if (lastDay > START && !cutoffs.has(lastDay)) {
      if (!pending && Date.now() < retryAt) return null;
      pending ??= fillCutoffs(lastDay, live).finally(() => { pending = undefined; });
      // Cold-start reconstruction can continue in the shared reader while the
      // page displays current totals. Never delay a page for the full RPC budget.
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([pending, new Promise<void>(resolve => { timer = setTimeout(resolve, PAGE_BUDGET); })]);
      } finally {
        clearTimeout(timer);
      }
      if (!cutoffs.has(lastDay)) return null;
    }

    const proposals = Q4_QUESTIONS.map((_, index) => ({ id: index + 1, days: [] as CoinholderRevealBucket[] }));
    const days: CoinholderRevealBucket[] = [];
    let previous: number[][] | undefined;
    let totals: number[] | undefined;
    for (let day = START; day <= lastDay; day += DAY) {
      const end = Math.min(day + DAY, until);
      const current = day === lastDay ? live : cutoffs.get(end);
      if (!current) return null;
      proposals.forEach((p, i) => p.days.push(bucket(day, end, current[i], previous?.[i])));
      const aggregate = [0, 1, 2, 3].map(i => sum(current.map(row => row[i] ?? 0)));
      days.push(bucket(day, end, aggregate, totals));
      totals = aggregate;
      previous = current;
    }
    return { days, proposals, fetchedAt: new Date(newest).toISOString() };
  } catch {
    return null;
  }
}
