import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACTIVE_CYCLE } from "./cycles";
import { Q4_PARTS } from "./q4-live";
import { decodeQ4Casts } from "./q4-casts-wire";

vi.mock("server-only", () => ({}));

// Minimal public envelopes following scripts/test_coinholder_activity.py.
const bytes = (n: number) => Buffer.alloc(32, n);
const ids = Q4_PARTS.map(p => Buffer.from(p.roundId, "hex"));
const field = (id: number, value: Buffer) => Buffer.concat([
  Buffer.from([id * 8 + 2, ...value.length < 128 ? [value.length] : [128 + value.length % 128, value.length >> 7]]),
  value,
]);
const cast = (ballot: number, id: number) => Buffer.concat([
  field(2, bytes(id)), field(3, bytes(id + 40)), Buffer.from([32, id]), field(6, ids[ballot]),
]);
const delegation = Buffer.concat([field(6, bytes(4)), field(9, ids[0])]);
const envelope = (tag: number, ...messages: Buffer[]) => Buffer.concat([Buffer.from([tag]), ...messages]);
const batch = Buffer.concat([field(1, cast(0, 1)), field(1, cast(0, 2))]);
const single = envelope(3, cast(1, 1));
const combined = envelope(7, field(1, delegation), field(2, batch));
const provider = "https://zvote.zfnd.org";
const as64 = (n: number) => bytes(n).toString("base64");
const block = (height: number, tx: Buffer) => ({
  block: {
    header: { chain_id: "zvote-1", height: String(height), time: "2026-12-17T" + (height === 10 ? "19:59:59.989898989Z" : "20:00:00Z") },
    data: { txs: [tx.toString("base64")] },
  },
});
const txPath = (tx: Buffer) => "/shielded-vote/v1/tx/" + createHash("sha256").update(tx).digest("hex").toUpperCase();

const routes = new Map<string, unknown>();
const get = vi.fn(async (url: string, init: RequestInit) => {
  const path = url.slice(provider.length);
  if (!url.startsWith(provider + "/") || init.redirect !== "error" || init.cache !== "no-store" || !init.signal || !routes.has(path))
    throw new Error("Unexpected request");
  return Response.json(routes.get(path));
});
const tree = (part: number) => "/shielded-vote/v1/commitment-tree/" + Q4_PARTS[part].roundId;
const round = (part: number) => "/shielded-vote/v1/round/" + Q4_PARTS[part].roundId;
const leaves = (part: number, from: number, to: number) => tree(part) + "/leaves?from_height=" + from + "&to_height=" + to;
const raw = (height: number) => "/cosmos/base/tendermint/v1beta1/blocks/" + height;
const first = { height: 10, leaves: [as64(2), as64(41), as64(42)], root: as64(9) };
const second = { height: 11, leaves: [as64(1), as64(41)], root: as64(10) };

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-17T21:00:00Z"));
  get.mockClear();
  vi.stubGlobal("fetch", get);
  routes.clear();
  [first, second].forEach(({ height, root, leaves: hashes }, part) => {
    routes.set(round(part), { round: {
      vote_round_id: ids[part].toString("base64"), created_at_height: 5, status: 1,
      vote_end_time: Date.parse(ACTIVE_CYCLE.voteClose) / 1000,
    } });
    routes.set(tree(part) + "/latest", { tree: { height, root, next_index: hashes.length } });
    routes.set(leaves(part, 0, height), { blocks: [part ? second : first] });
    const tx = part ? single : combined;
    routes.set(raw(height), block(height, tx));
    routes.set(txPath(tx), { height, code: 0 });
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Q4 cast activity", () => {
  it("reconciles single, delegated and batch messages and keeps independent question numbers distinct", async () => {
    const { readQ4Casts } = await import("./q4-casts");
    const [a, b] = await Promise.all([readQ4Casts(), readQ4Casts()]);
    expect(a).toEqual(b);
    expect(get).toHaveBeenCalledTimes(10);
    expect(a?.totals).toEqual({ transactions: 2, castMessages: 3 });
    expect(a?.hours.map(h => [h.count, h.cumulative])).toEqual([[2, 2], [1, 3]]);
    expect(a?.minutes[0].at).toBe("2026-12-17T19:59:00.000Z");
    expect(a?.proposals.filter(p => p.castMessages).map(p => p.id)).toEqual([1, 2, 24]);
    expect(a?.coverage.firstAt).toBe("2026-12-17T19:59:59.989Z");
    expect(a?.proposals).toHaveLength(55);
    expect(JSON.stringify(a)).not.toContain(combined.toString("base64"));
    expect(decodeQ4Casts(envelope(2, delegation), 1, Q4_PARTS[0].roundId)).toEqual({ leaves: [as64(4)], proposals: [] });
    expect(decodeQ4Casts(envelope(6, batch), 1, Q4_PARTS[0].roundId)?.proposals).toEqual([1, 2]);
    expect(decodeQ4Casts(single, 1, Q4_PARTS[0].roundId)).toBeNull();
    expect(decodeQ4Casts(envelope(4), 1, Q4_PARTS[0].roundId)).toBeNull();
  });

  it("rejects mixed batches, invalid local IDs and truncated messages", () => {
    for (const tx of [envelope(6, batch, field(1, cast(1, 1))), envelope(3, cast(0, 24)), Buffer.from([3, 50, 255])])
      expect(() => decodeQ4Casts(tx, 1, Q4_PARTS[0].roundId)).toThrow();
  });

  it.each([
    [round(0), { round: { vote_round_id: as64(2), status: 1, vote_end_time: 1798574400, created_at_height: 5 } }],
    [raw(10), { block: { ...block(10, combined).block, header: { ...block(10, combined).block.header, chain_id: "test" } } }],
    [txPath(combined), { height: 10, code: 5 }],
    [txPath(combined), { height: 21, code: 0 }],
    [leaves(0, 0, 10), { blocks: [{ ...first, start_index: 1 }] }],
    [leaves(0, 0, 10), { blocks: [{ ...first, root: as64(11) }] }],
    [leaves(0, 0, 10), { blocks: [{ ...first, leaves: [as64(2), as64(41), as64(41)] }] }],
    [leaves(0, 0, 10), { blocks: [first], next_from_height: 1 }],
  ] as const)("never exposes counts with invalid evidence from %s", async (path, replacement) => {
    routes.set(path, replacement);
    const { readQ4Casts } = await import("./q4-casts");
    expect(await readQ4Casts()).toBeNull();
  });

  it("keeps fully checked blocks while retrying a later page without showing partial counts", async () => {
    const { readQ4Casts } = await import("./q4-casts");
    routes.set(tree(0) + "/latest", { tree: { height: 14, root: as64(11), next_index: 5 } });
    routes.set(leaves(0, 0, 14), { blocks: [first], next_from_height: 11 });
    routes.set(leaves(0, 11, 14), { blocks: [{ ...second, height: 14, root: as64(11), start_index: 3 }] });
    expect(await readQ4Casts()).toBeNull();
    const extra = envelope(3, cast(0, 1));
    const later = { ...second, height: 14, root: as64(11), start_index: 3 };
    routes.set(raw(14), block(14, extra));
    routes.set(txPath(extra), { height: 14, code: 0 });
    routes.set(leaves(0, 10, 14), { blocks: [{ ...first, root: as64(99) }, later] });
    vi.advanceTimersByTime(16_000);
    expect(await readQ4Casts()).toBeNull();
    routes.set(leaves(0, 10, 14), { blocks: [first, later] });
    vi.advanceTimersByTime(16_000);
    expect((await readQ4Casts())?.totals.castMessages).toBe(4);
    expect(get.mock.calls.filter(([url]) => url === provider + raw(10))).toHaveLength(1);
  });

  it("ignores failed transactions and reconciles delegation leaves without counting them as casts", async () => {
    const { readQ4Casts } = await import("./q4-casts");
    const other = envelope(3, cast(0, 1));
    const delegate = envelope(2, delegation);
    routes.set(tree(0) + "/latest", { tree: { height: 10, root: first.root, next_index: 4 } });
    routes.set(leaves(0, 0, 10), { blocks: [{ ...first, leaves: [...first.leaves, as64(4)] }] });
    const source = block(10, combined);
    source.block.data.txs.push(other.toString("base64"), delegate.toString("base64"));
    routes.set(raw(10), source);
    routes.set(txPath(other), { height: 10, code: 4 });
    routes.set(txPath(delegate), { height: 10, code: 0 });
    expect((await readQ4Casts())?.totals).toEqual({ transactions: 2, castMessages: 3 });
  });

  it("waits for the announcement and caps the page wait on a cold source", async () => {
    const { readQ4Casts } = await import("./q4-casts");
    vi.setSystemTime(new Date("2026-12-17T16:00:00Z"));
    expect(await readQ4Casts()).toBeNull();
    expect(get).not.toHaveBeenCalled();
    vi.setSystemTime(new Date("2026-12-17T21:00:00Z"));
    get.mockImplementationOnce(() => new Promise(() => {}));
    const reading = readQ4Casts();
    await vi.advanceTimersByTimeAsync(1_501);
    expect(await reading).toBeNull();
  });
});
