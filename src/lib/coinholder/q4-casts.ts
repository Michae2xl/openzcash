import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { readBoundedJson } from "@/lib/zarvis/request-body";
import { ACTIVE_CYCLE, Q4_ANNOUNCED_AT } from "./cycles";
import type { CoinholderActivitySeries } from "./analytics/model";
import { Q4_PARTS, Q4_QUESTIONS } from "./q4-live";
import { decodeQ4Casts } from "./q4-casts-wire";

const PROVIDER = "https://zvote.zfnd.org";
const API = "/shielded-vote/v1";
const BLOCKS = "/cosmos/base/tendermint/v1beta1/blocks";
const chain = "zvote-1";
const number = z.union([z.int(), z.string().regex(/^\d+$/).transform(Number)]).pipe(z.int().nonnegative());
const hash = z.string().length(44).base64().refine(v => Buffer.from(v, "base64").length === 32);
const treeSchema = z.object({ tree: z.object({ height: number, root: hash, next_index: number }) });
const roundSchema = z.object({ round: z.object({
  vote_round_id: hash, created_at_height: number, vote_end_time: number, status: z.union([z.literal(1), z.literal(2), z.literal(3)]),
}) });
const leafBlock = z.object({ height: number, start_index: number.default(0), leaves: z.array(hash).min(1), root: hash });
const page = z.object({ blocks: z.array(leafBlock).min(1), next_from_height: number.default(0) });
const rawBlock = z.object({ block: z.object({
  header: z.object({ chain_id: z.literal(chain), height: number, time: z.iso.datetime() }),
  data: z.object({ txs: z.array(z.string().base64()).min(1).max(4096) }),
}) });
const execution = z.object({ height: number, code: number, tx_hash: z.string().optional() });
type LeafBlock = z.infer<typeof leafBlock>;
type Part = typeof Q4_PARTS[number];
type RecordOfCasts = { at: number; hash: string; proposals: number[] };
type Get = (path: string, limit?: number) => Promise<unknown>;

function boundedReader(signal: AbortSignal): Get {
  let remaining = 64;
  return async (path, limit = 256 * 1024) => {
    if (--remaining < 0) throw new Error("Cast index batch limit");
    const response = await fetch(PROVIDER + path, {
      headers: { accept: "application/json" }, cache: "no-store", redirect: "error", signal,
    });
    // The vote API returns HTTP 422 for a confirmed, failed transaction.
    const rejectedTx = response.status === 422 && path.startsWith(API + "/tx/");
    if (!response.ok && !rejectedTx) {
      void response.body?.cancel().catch(() => {});
      throw new Error("Unavailable cast evidence");
    }
    const data = await readBoundedJson({ headers: response.headers, body: response.body, signal }, limit);
    if (rejectedTx && execution.parse(data).code === 0) throw new Error("Inconsistent transaction status");
    return data;
  };
}

async function reconcile(part: Part, indexed: LeafBlock, get: Get) {
  const { block } = rawBlock.parse(await get(BLOCKS + "/" + indexed.height, 16 * 1024 * 1024));
  const at = Date.parse(block.header.time);
  if (block.header.height !== indexed.height || at < Date.parse(ACTIVE_CYCLE.voteOpen) ||
      at > Date.now() || at > Date.parse(ACTIVE_CYCLE.voteClose)) throw new Error("Wrong activity block");
  const remaining = new Map<string, number>();
  for (const leaf of indexed.leaves) remaining.set(leaf, (remaining.get(leaf) ?? 0) + 1);
  const records: RecordOfCasts[] = [];
  for (const tx of block.data.txs) {
    const raw = Buffer.from(tx, "base64");
    const decoded = decodeQ4Casts(raw, part.part, part.roundId);
    if (!decoded) continue;
    const txHash = createHash("sha256").update(raw).digest("hex").toUpperCase();
    const status = execution.parse(await get(API + "/tx/" + txHash));
    if (status.height !== indexed.height || (status.tx_hash && status.tx_hash.toUpperCase() !== txHash))
      throw new Error("Wrong transaction record");
    if (status.code !== 0) continue;
    for (const leaf of decoded.leaves) {
      const n = remaining.get(leaf);
      if (!n) throw new Error("Successful transaction absent from commitment index");
      if (n === 1) remaining.delete(leaf);
      else remaining.set(leaf, n - 1);
    }
    if (decoded.proposals.length) records.push({ at, hash: txHash, proposals: decoded.proposals });
  }
  if (remaining.size) throw new Error("Unreconciled Q4 commitments");
  return records;
}

function ballotIndex(part: Part) {
  const path = API + "/commitment-tree/" + part.roundId;
  const metadata = API + "/round/" + part.roundId;
  const records = new Map<string, RecordOfCasts>();
  let height = 0, root = "", index = 0;
  return async (signal: AbortSignal) => {
    const get = boundedReader(signal);
    const { round } = roundSchema.parse(await get(metadata));
    const fromHeight = round.created_at_height;
    if (round.vote_round_id !== Buffer.from(part.roundId, "hex").toString("base64") ||
        round.vote_end_time !== Date.parse(ACTIVE_CYCLE.voteClose) / 1000 || !fromHeight)
      throw new Error("Unexpected cast round");
    // Pin the boundary before pagination so new casts can wait for the next check.
    const { tree } = treeSchema.parse(await get(path + "/latest"));
    if (!tree.next_index || tree.next_index > 500_000 || tree.height < fromHeight || tree.height < height)
      throw new Error("Unexpected commitment tree");
    // A resumed scan includes its last checked root for continuity. Do not
    // re-download that block or count its transactions twice.
    let cursor = height;
    while (height < tree.height) {
      const { blocks, next_from_height: next } = page.parse(await get(
        path + "/leaves?from_height=" + cursor + "&to_height=" + tree.height, 4 * 1024 * 1024,
      ));
      if (height && cursor === height) {
        const anchor = blocks.shift()!;
        if (anchor.height !== height || anchor.root !== root || anchor.start_index + anchor.leaves.length !== index)
          throw new Error("Changed cast index checkpoint");
      }
      let expected = index, last = height;
      for (const block of blocks) {
        if (block.height <= last || block.height < fromHeight || block.height < cursor ||
            block.height > tree.height || block.start_index !== expected) throw new Error("Cast index gap");
        expected += block.leaves.length;
        last = block.height;
      }
      if (next ? next <= last || next > tree.height || expected >= tree.next_index
        : last !== tree.height || expected !== tree.next_index || blocks[blocks.length - 1].root !== tree.root)
        throw new Error("Incomplete commitment index");
      // At most two concurrent block readers per ballot. Advance the cursor
      // only through contiguous, fully reconciled blocks, even on timeout.
      for (let i = 0; i < blocks.length; i += 2) {
        const chunk = blocks.slice(i, i + 2);
        const checked = await Promise.allSettled(chunk.map(block => reconcile(part, block, get)));
        for (const [j, result] of checked.entries()) {
          if (result.status === "rejected") throw result.reason;
          const ids = new Set(result.value.map(r => r.hash));
          if (ids.size !== result.value.length || result.value.some(r => records.has(r.hash)))
            throw new Error("Duplicate cast transaction");
          for (const record of result.value) records.set(record.hash, record);
          index += chunk[j].leaves.length;
          height = chunk[j].height;
          root = chunk[j].root;
        }
      }
      cursor = next;
    }
    if (root !== tree.root || index !== tree.next_index) throw new Error("Unmatched Q4 tree tip");
    return { fromHeight, height, records: [...records.values()], sources: [metadata, path + "/leaves", path + "/latest"] };
  };
}

function series(records: RecordOfCasts[], id?: number) {
  const minutes = new Map<number, number>(), hours = new Map<number, number>();
  let transactions = 0, castMessages = 0;
  for (const record of records) {
    const n = id ? record.proposals.filter(value => value === id).length : record.proposals.length;
    if (!n) continue;
    transactions++;
    castMessages += n;
    const minute = Math.floor(record.at / 60_000) * 60_000;
    const hour = Math.floor(record.at / 3_600_000) * 3_600_000;
    minutes.set(minute, (minutes.get(minute) ?? 0) + n);
    hours.set(hour, (hours.get(hour) ?? 0) + n);
  }
  function buckets(map: Map<number, number>) {
    let cumulative = 0;
    return [...map].map(([time, count]) => {
      cumulative += count;
      return { at: new Date(time).toISOString(), count, cumulative };
    });
  }
  return { transactions, castMessages, hours: buckets(hours), minutes: buckets(minutes) };
}

const indexes = Q4_PARTS.map(ballotIndex);
async function refresh(): Promise<CoinholderActivitySeries | null> {
  const signal = AbortSignal.timeout(12_000);
  const checks = await Promise.allSettled(indexes.map(read => read(signal)));
  const ballots = checks.flatMap(check => check.status === "fulfilled" ? [check.value] : []);
  if (ballots.length !== indexes.length) return null;
  const records = ballots.flatMap(b => b.records).sort((a, b) => a.at - b.at);
  if (!records.length || new Set(records.map(r => r.hash)).size !== records.length) return null;
  const { hours, minutes, transactions, castMessages } = series(records);
  return {
    schemaVersion: 1, roundId: "q4-2026", chainId: chain, fetchedAt: new Date().toISOString(),
    sourceUrls: ballots.flatMap(b => b.sources.map(path => PROVIDER + path)),
    unit: "Encrypted vote commitments", complete: true,
    coverage: {
      fromHeight: Math.min(...ballots.map(b => b.fromHeight)), toHeight: Math.max(...ballots.map(b => b.height)),
      firstAt: new Date(records[0].at).toISOString(), lastAt: new Date(records[records.length - 1].at).toISOString(),
    },
    totals: { transactions, castMessages }, hours, minutes,
    proposals: Q4_QUESTIONS.map((_, i) => ({ id: i + 1, ...series(records, i + 1) })),
  };
}

let cached: CoinholderActivitySeries | null = null;
let pending: Promise<CoinholderActivitySeries | null> | null = null;
let nextCheck = 0;

/** Cold starts and gaps leave the panel blank while bounded batches catch up. */
export async function readQ4Casts(): Promise<CoinholderActivitySeries | null> {
  if (Date.now() < Date.parse(Q4_ANNOUNCED_AT)) return null;
  if (Date.now() < nextCheck) return cached;
  pending ??= refresh().catch(() => null).then(value => {
    cached = value;
    nextCheck = Date.now() + (value ? 55_000 : 15_000);
    pending = null;
    return value;
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([pending, new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), 1_500); })]);
  } finally {
    clearTimeout(timer);
  }
}
