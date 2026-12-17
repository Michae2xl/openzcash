import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Q4_PARTS, type Q4LivePart } from "./q4-live";
import { decodeRevealSummary } from "./q4-reveals-proto";

vi.mock("server-only", () => ({}));
const rpc = "https://prod.explorer-rpc.valargroup.org";
const midnight = Date.parse("2026-12-18T00:00:00Z");
const height = 100_000;
const fetchMock = vi.fn();

function parts(at: string, count = 20): Q4LivePart[] {
  return Q4_PARTS.map(({ part, questions }) => ({
    status: "current", fetchedAt: at, part, url: "https://example.org",
    counts: Object.fromEntries(questions.map(q => [q.id, q.issue ? [count, 0, 0, 0] : [count, 0]])),
  }));
}

// Only the nested protobuf fields this archive reads. All per-field lengths and
// scalar values in these fixtures fit in one byte, except one two-byte count.
const bytes = (tag: number, body: number[]) => [tag * 8 + 2, body.length, ...body];
function summary(index: number, count: number, mode = "ok") {
  const { roundId, questions } = Q4_PARTS[index];
  return Buffer.from([
    ...bytes(1, [...Buffer.from(roundId, "hex")]), 16, mode === "final" ? 3 : 1,
    ...questions.flatMap(({ id, issue }) => bytes(5, [
      8, mode === "repeat" ? 1 : id,
      ...bytes(4, mode === "multi" ? [24, 130, 1] : [24, count]),
      ...bytes(4, [8, mode === "index" ? 0 : 1]),
      ...issue === null || mode === "missing" ? [] : [...bytes(4, [8, 2]), ...bytes(4, [8, 3])],
    ])),
  ]).toString("base64");
}

function archive(url: string, mode = "") {
  const query = new URL(url);
  if (query.origin !== rpc) throw new Error("Unexpected provider");
  if (query.pathname === "/blockchain") {
    const max = Number(query.searchParams.get("maxHeight")) || height + 1_060_000;
    const block_metas = Array.from({ length: 20 }, (_, i) => ({
      header: {
        height: String(max - i), chain_id: mode === "chain" ? "other" : "zvote-1",
        time: new Date(midnight + (max - i - height) * 1000).toISOString(),
      },
    }));
    return Response.json({ result: { block_metas } });
  }
  const block = Number(query.searchParams.get("height"));
  const index = Q4_PARTS.findIndex(p => query.searchParams.get("data") === "0x0a20" + p.roundId);
  const count = (block + 1 - height) / 86400 + 1 + index;
  const value = summary(mode === "round" ? 0 : index, count);
  return Response.json({ result: { response: { code: 0, height: String(mode === "height" ? block + 1 : block), value } } });
}

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.setSystemTime(midnight + 3600_000);
  fetchMock.mockReset().mockImplementation((url: string) => archive(url));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Q4 revealed shares", () => {
  it("uses both public counters directly on opening day with stable IDs and two FPF options", async () => {
    const { readQ4Reveals } = await import("./q4-reveals");
    const at = "2026-12-17T19:30:00.000Z";
    const live = parts(at, 0);
    live[0].counts![1] = [2, 3, 4, 5];
    live[1].counts![1] = [11, 0, 0, 1];
    live[1].counts![32] = [5, 1];
    const result = await readQ4Reveals(live.reverse());
    expect(result?.days).toHaveLength(1);
    expect(result?.days[0]).toMatchObject({
      until: at, counts: { accept: 18, reject: 4, lower: 4, abstain: 6 }, total: 32, cumulativeTotal: 32,
    });
    expect(result?.proposals[23]).toMatchObject({ id: 24, days: [{ total: 12 }] });
    expect(result?.proposals[54]).toMatchObject({ id: 55, days: [{ total: 6 }] });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("brackets UTC midnight, requests both round states at the preceding block and caches them", async () => {
    const { readQ4Reveals } = await import("./q4-reveals");
    const current = parts("2026-12-18T01:00:00Z", 5);
    const [result, same] = await Promise.all([readQ4Reveals(current), readQ4Reveals(current)]);
    expect(result).toEqual(same);
    expect(result?.days.map(d => [d.total, d.cumulativeTotal])).toEqual([[87, 87], [188, 275]]);
    const urls = fetchMock.mock.calls.map(([url]) => url as string);
    expect(urls.filter(url => url.includes("abci_query"))).toEqual(Q4_PARTS.map(p =>
      rpc + "/abci_query?path=%22%2Fsvote.v1.Query%2FVoteSummary%22&data=0x0a20" + p.roundId + "&height=99999&prove=false"));
    expect((await readQ4Reveals(parts("2026-12-18T02:00:00Z", 6)))?.days[1].total).toBe(243);
    expect(await readQ4Reveals(parts("2026-12-18T02:01:00Z", 1))).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(urls.length);
  });

  it("caps calls and resumes a cold archive at the next refresh, stopping at the deadline", async () => {
    const { readQ4Reveals } = await import("./q4-reveals");
    const current = parts("2027-01-05T01:00:00Z");
    expect(await readQ4Reveals(current)).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(24);
    for (let attempt = 0; attempt < 3; attempt++) {
      vi.advanceTimersByTime(60_000);
      const result = await readQ4Reveals(current);
      if (!result) continue;
      expect(result.days).toHaveLength(13);
      expect(result.days[12]).toMatchObject({ cumulativeTotal: 1100, until: "2026-12-29T20:00:00.000Z" });
      return;
    }
    throw new Error("Missing history");
  });

  it.each(["chain", "round", "height"])("rejects mismatched archive %s", async mode => {
    fetchMock.mockImplementation((url: string) => archive(url, mode));
    const { readQ4Reveals } = await import("./q4-reveals");
    expect(await readQ4Reveals(parts("2026-12-18T00:05:00Z"))).toBeNull();
  });

  it("limits a stalled provider, backs off and keeps unrelated live counts intact", async () => {
    const { readQ4Reveals } = await import("./q4-reveals");
    fetchMock.mockImplementationOnce((_: string, { signal }: { signal: AbortSignal }) =>
      new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason))));
    const current = parts("2026-12-18T00:05:00Z");
    const pending = readQ4Reveals(current);
    await vi.advanceTimersByTimeAsync(1_500);
    expect(await pending).toBeNull();
    await vi.advanceTimersByTimeAsync(6_500);
    expect(await readQ4Reveals(current)).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(30_000);
    expect((await readQ4Reveals(current))?.days).toHaveLength(2);
  });

  it("omits the series if a counter is incomplete, stale or across a different UTC day", async () => {
    const { readQ4Reveals } = await import("./q4-reveals");
    const [a, b] = parts("2026-12-18T00:00:04Z");
    for (const invalid of [{ ...b, fetchedAt: "2026-12-17T23:59:50Z" }, { ...b, status: "stale" as const },
      { ...b, counts: null }, { ...b, counts: { ...b.counts, 32: [1] } }, a]) {
      expect(await readQ4Reveals([a, invalid])).toBeNull();
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("decodes omitted protobuf zeroes and rejects malformed or non-active vote summaries", () => {
    const part = Q4_PARTS[1];
    expect(decodeRevealSummary(summary(1, 1, "multi"), part).at(-1)).toEqual([130, 0]);
    for (const mode of ["final", "index", "repeat", "missing"]) {
      expect(() => decodeRevealSummary(summary(1, 1, mode), part)).toThrow();
    }
    expect(() => decodeRevealSummary("invalid", part)).toThrow();
  });
});
