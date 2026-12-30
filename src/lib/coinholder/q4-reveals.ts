import "server-only";
import { z } from "zod";
import { readBoundedJson } from "@/lib/zarvis/request-body";
import { ACTIVE_CYCLE } from "./cycles";
import { COINHOLDER_REVEALS_RPC, type CoinholderRevealHistory, type CoinholderRevealBucket } from "./analytics/reveals";
import { Q4_PARTS, Q4_QUESTIONS, type Q4LivePart } from "./q4-live";
import { historicalQ4Counts } from "./q4-live-server";
import { VOTE_CHAIN_HOSTS, voteSummaryUrl } from "./verify-sources";
import { decodeRevealSummary } from "./q4-reveals-proto";

export type Q4Reveals = Pick<CoinholderRevealHistory, "days" | "proposals" | "fetchedAt"> & { missingFrom?: string };
const START = Date.parse(ACTIVE_CYCLE.voteOpen);
const CLOSE = Date.parse(ACTIVE_CYCLE.voteClose);
const DAY = 86_400_000;
const TIMEOUT = 8_000;
const PAGE_BUDGET = 1_500;
const height = z.union([z.int().positive(), z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.int().positive())]);
const header = z.object({ height, chain_id: z.literal("zvote-1"), time: z.string().datetime() });
const restBlock = z.object({ block: z.object({ header }) });
const headers = z.object({ result: z.object({
  block_metas: z.array(z.object({ header })).min(1).max(20),
}) });
const state = z.object({ result: z.object({
  response: z.object({ height, code: z.literal(0), value: z.string().min(1) }),
}) });

type Header = { height: number; time: number };
type Bracket = { before?: Header; after?: Header };
type Read = (url: string, atHeight?: number) => Promise<unknown>;
type ReadHeaders = (block?: number) => Promise<Header[]>;
const mirror = VOTE_CHAIN_HOSTS[1].origin;

// At most twelve UTC cutoffs. Keep partial search progress for a cold process,
// but publish only days backed by BOTH round IDs at the same bracketed height.
const brackets = new Map<number, Bracket>();
const cutoffs = new Map<number, number[][]>();
let pending: Promise<void> | undefined;
let retryAt = 0;

async function getHeaders(read: Read, block?: number) {
  const query = block ? `?minHeight=${Math.max(1, block - 9)}&maxHeight=${block + 10}` : "";
  const metas = headers.parse(await read(COINHOLDER_REVEALS_RPC + "/blockchain" + query)).result.block_metas;
  const rows = metas.map(({ header }) => ({ height: header.height, time: Date.parse(header.time) }));
  if (rows.some((row) => !Number.isFinite(row.time)) || (block && !rows.some((row) => row.height === block))) {
    throw new Error("Missing vote-chain header");
  }
  return rows;
}

// Estimate only the next height to query. Never estimate the cutoff itself.
// As in scripts/coinholder-reveals.py, require consecutive headers spanning midnight.
async function findCutoff(target: number, latest: Header[], readHeaders: ReadHeaders) {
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
    rows = await readHeaders(probe);
  }
  throw new Error("UTC bracket search exhausted");
}

async function fillCutoffs(lastDay: number, live: number[][]) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  let budget = 24;
  let target = START + DAY;
  let stage = "latest";
  let failedPart: number | undefined;
  const read: Read = async (url, atHeight) => {
    if (--budget < 0) throw new Error("Reveal request budget exhausted");
    // A slow primary must leave some of the shared deadline for the mirror.
    controller.signal.throwIfAborted();
    const attempt = new AbortController();
    const signal = AbortSignal.any([controller.signal, attempt.signal]);
    const deadline = url.startsWith(COINHOLDER_REVEALS_RPC + "/")
      ? setTimeout(() => attempt.abort(), 2_500) : undefined;
    try {
      const requestHeaders = new Headers({ accept: "application/json" });
      if (atHeight) requestHeaders.set("x-cosmos-block-height", String(atHeight));
      const { ok, headers, body } = await fetch(url, {
        signal, redirect: "error", cache: "no-store", headers: requestHeaders,
      });
      // A gateway may ignore a historical request and serve today's counts.
      const heights = [headers.get("x-cosmos-block-height"), headers.get("grpc-metadata-x-cosmos-block-height")]
        .filter(value => value !== null);
      if (!ok || (atHeight && (!heights.length || heights.some(value => value !== String(atHeight))))) {
        void body?.cancel().catch(() => {});
        throw new Error("Vote-chain archive unavailable");
      }
      const limit = url.startsWith(mirror + "/cosmos/") ? 16 * 1024 * 1024 : 256 * 1024;
      const data = await readBoundedJson({ headers, body, signal }, limit, TIMEOUT);
      if (data && typeof data === "object" && "error" in data) throw new Error("Archive query failed");
      return data;
    } finally {
      clearTimeout(deadline);
    }
  };
  let useMirror = false;
  const readHeaders: ReadHeaders = async block => {
    if (!useMirror) {
      try { return await getHeaders(read, block); }
      catch { useMirror = true; }
    }
    const url = mirror + "/cosmos/base/tendermint/v1beta1/blocks/" + (block ?? "latest");
    const { header } = restBlock.parse(await read(url)).block;
    if (block && header.height !== block) throw new Error("Unexpected mirror height");
    return [{ height: header.height, time: Date.parse(header.time) }];
  };
  async function readBallot(part: (typeof Q4_PARTS)[number], block: number) {
    try {
      if (!useMirror) {
        const query = new URLSearchParams({
          path: '"/svote.v1.Query/VoteSummary"', data: `0x0a20${part.roundId}`, height: String(block), prove: "false",
        });
        let raw: unknown;
        try { raw = await read(COINHOLDER_REVEALS_RPC + "/abci_query?" + query); }
        catch { useMirror = true; }
        if (raw !== undefined) {
          const { response } = state.parse(raw).result;
          if (response.height !== block) throw new Error("Wrong historical vote-chain height");
          return decodeRevealSummary(response.value, part);
        }
      }
      const raw = await read(voteSummaryUrl(mirror, part.roundId), block);
      return historicalQ4Counts(raw, part);
    } catch (error) {
      failedPart = part.part;
      throw error;
    }
  }
  try {
    while (cutoffs.has(target)) target += DAY;
    const latest = await readHeaders();
    for (; target <= lastDay; target += DAY) {
      if (cutoffs.has(target)) continue;
      stage = "midnight";
      const block = await findCutoff(target, latest, readHeaders);
      stage = "ballot";
      const halves = await Promise.all(Q4_PARTS.map(part => readBallot(part, block)));
      stage = "counts";
      const snapshot = halves.flat();
      const previous = cutoffs.get(target - DAY);
      snapshot.forEach((row, i) => {
        if (row.some((n, option) => n > live[i][option])) throw new Error("Historical count exceeds current count");
        bucket(target - DAY, target, row, previous?.[i]);
      });
      cutoffs.set(target, snapshot);
    }
  } catch {
    if (budget >= 0) console.warn(JSON.stringify({
      event: "coinholders.q4.archive", stage, cutoff: new Date(target).toISOString(),
      part: failedPart, provider: useMirror ? "zf" : "valar", timeout: controller.signal.aborted,
    }));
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
 * weights from encrypted shares. Charts can show a verified prefix with
 * an explicit gap, but only a full series can include today's live count. */
export async function readQ4Reveals(parts: Q4LivePart[], allowPartial = false): Promise<Q4Reveals | null> {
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
    if (lastDay > START && !cutoffs.has(lastDay) && (pending || Date.now() >= retryAt)) {
      pending ??= fillCutoffs(lastDay, live).finally(() => { pending = undefined; });
      // Cold-start reconstruction can continue in the shared reader while the
      // page displays current totals. Never delay a page for the full RPC budget.
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([pending, new Promise<void>(resolve => { timer = setTimeout(resolve, PAGE_BUDGET); })]);
      } finally {
        clearTimeout(timer);
      }
    }
    if (!allowPartial && lastDay > START && !cutoffs.has(lastDay)) return null;

    return revealSeries(until, newest, live, cutoffs, allowPartial);
  } catch {
    return null;
  }
}

/** Live and frozen counters use exactly the same UTC boundaries and deltas. */
export function revealSeries(
  until: number, newest: number, live: number[][], cutoffs: Map<number, number[][]>, allowPartial = false,
): Q4Reveals | null {
  const lastDay = Math.floor(until / DAY) * DAY;
  const proposals = Q4_QUESTIONS.map((_, index) => ({ id: index + 1, days: [] as CoinholderRevealBucket[] }));
  const days: CoinholderRevealBucket[] = [];
  let previous: number[][] | undefined;
  let totals: number[] | undefined;
  for (let day = START; day <= lastDay; day += DAY) {
    const end = Math.min(day + DAY, until);
    const current = day === lastDay ? live : cutoffs.get(end);
    if (!current) {
      if (!allowPartial || !days.length) return null;
      const missingFrom = new Date(day).toISOString();
      return { days, proposals, fetchedAt: missingFrom, missingFrom };
    }
    proposals.forEach((p, i) => p.days.push(bucket(day, end, current[i], previous?.[i])));
    const aggregate = [0, 1, 2, 3].map(i => sum(current.map(row => row[i] ?? 0)));
    days.push(bucket(day, end, aggregate, totals));
    totals = aggregate;
    previous = current;
  }
  return { days, proposals, fetchedAt: new Date(newest).toISOString() };
}
