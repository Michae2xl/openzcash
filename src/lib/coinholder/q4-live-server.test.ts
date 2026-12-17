import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ballots from "./q4-ballots.json";

vi.mock("server-only", () => ({}));

const rounds = [
  "42e8b4755c261f22c627c10aa3271c6f6553b8af8f939dbbd6d330dc22fb7b2a",
  "079e624335f7f3f79f9ca7cff80453cbd93a8a3b19286bbd6cf7963db708af0f",
];
const primary = "https://prod.vote-chain-primary.valargroup.org/shielded-vote/v1/vote-summary/";
const mirror = "https://zvote.zfnd.org/shielded-vote/v1/vote-summary/";
const start = new Date("2026-12-17T20:00:00Z");
const fetchMock = vi.fn();

function summary(part: number) {
  return {
    vote_round_id: Buffer.from(rounds[part - 1], "hex").toString("base64"),
    status: 1,
    vote_end_time: 1798574400,
    proposals: ballots[part - 1].map(({ id, title, applicant, issue, usd }) => ({
      id,
      title: `${title} — ${applicant} — $${usd.toLocaleString("en-US")} USD`,
      description: issue === null ? "- Category: Program Administration (2027)" :
        `- GitHub: [Issue ${issue}](https://github.com/Financial-Privacy-Foundation/ZcashCoinholderGrantsProgram/issues/${issue})\n`,
      options: [
        { label: "Accept", ballot_count: part * id, total_value: 9999 },
        ...issue === null ? [{ index: 1, label: "Reject" }] : [
          { index: 1, label: "Reject - Do Not Support the Proposed Project" },
          { index: 2, label: "Reject - Would Reconsider in a Future Round at a Lower Amount" },
          { index: 3, label: "Abstain", ballot_count: 3 },
        ],
      ],
    })),
  };
}

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.setSystemTime(start);
  fetchMock.mockReset().mockImplementation((url: string) =>
    Response.json(summary(url.endsWith(rounds[0]) ? 1 : 2)));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("readQ4Live", () => {
  it("reads both parts in parallel, coalesces requests and keeps options local to each ballot", async () => {
    const { readQ4Live } = await import("./q4-live-server");
    const a = readQ4Live(), b = readQ4Live();
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(rounds.map((id) => primary + id));
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      cache: "no-store", redirect: "error", signal: expect.any(AbortSignal),
    });
    const parts = await a;
    expect(await b).toEqual(parts);
    expect(parts.map((p) => Object.keys(p.counts ?? {}).length)).toEqual([23, 32]);
    expect(parts[0].counts?.[1]).toEqual([1, 0, 0, 3]);
    expect(parts[1].counts?.[1]).toEqual([2, 0, 0, 3]);
    expect(parts[1].counts?.[32]).toEqual([64, 0]);
    expect(JSON.stringify(parts)).not.toContain("total_value");
    vi.advanceTimersByTime(50_000);
    expect(await readQ4Live()).toEqual(parts);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(10_000);
    await readQ4Live();
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("separates summaries and categories for both ballots and FPF without sharing tally fields", async () => {
    const { readQ4Live } = await import("./q4-live-server");
    const first = summary(1), second = summary(2);
    first.proposals[0].description = "  Fixed a Zebra issue.\n\n- Category: Security & Disclosures\r\n" + first.proposals[0].description;
    second.proposals[0].description = "Desktop and mobile wallet. - Category: Wallets & Signing " + second.proposals[0].description;
    second.proposals[31].description = "Program administration for 2027. - Category: Program Administration (2027)  ";
    fetchMock.mockResolvedValueOnce(Response.json(first)).mockResolvedValueOnce(Response.json(second));
    const [one, two] = await readQ4Live();
    expect(one.details?.[1]).toEqual({ summary: "Fixed a Zebra issue.", category: "Security & Disclosures" });
    expect(two.details?.[1]).toEqual({ summary: "Desktop and mobile wallet.", category: "Wallets & Signing" });
    expect(two.details?.[32]).toEqual({ summary: "Program administration for 2027.", category: "Program Administration (2027)" });
    expect(two.counts?.[32]).toEqual([64, 0]);
    expect(JSON.stringify([one, two])).not.toMatch(/weights|total_value|9999|- GitHub:|- Category:/);
    vi.advanceTimersByTime(60_000);
    fetchMock.mockRejectedValue(new Error("offline"));
    const [stale] = await readQ4Live();
    expect(stale.status).toBe("stale");
    expect(stale.details).toEqual(one.details);
  });

  it("bounds plain text and preserves counts for missing, incomplete and malformed descriptions", async () => {
    const { readQ4Live } = await import("./q4-live-server");
    const first = summary(1);
    first.proposals[0].description = "A short\n  summary. " + first.proposals[0].description;
    first.proposals[1].description = "A".repeat(800) + " - Category: " + "B".repeat(200) + " " + first.proposals[1].description;
    first.proposals[2].description = "<img src=x> - Category: Security " + first.proposals[2].description;
    fetchMock.mockResolvedValueOnce(Response.json(first));
    const [one, two] = await readQ4Live();
    expect(one.details?.[1]).toEqual({ summary: "A short summary.", category: "" });
    expect(one.details?.[2]?.summary).toBe("A".repeat(599) + "…");
    expect(one.details?.[2]?.category).toBe("B".repeat(99) + "…");
    expect(one.details?.[3]).toEqual({ summary: "", category: "Security" });
    expect(one.details?.[4]).toBeUndefined();
    expect(one.counts?.[4]).toEqual([4, 0, 0, 3]);
    expect(two.details?.[32]).toEqual({ summary: "", category: "Program Administration (2027)" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  const invalid: [string, (body: ReturnType<typeof summary>) => void][] = [
    ["noncanonical round ID", (x) => { x.vote_round_id += "!"; }],
    ["wrong round", (x) => { x.vote_round_id = summary(1).vote_round_id; }],
    ["inactive status", (x) => { x.status = 3; }],
    ["wrong deadline", (x) => { x.vote_end_time--; }],
    ["missing question", (x) => { x.proposals.pop(); }],
    ["duplicate ID", (x) => { x.proposals[1].id = 1; }],
    ["wrong title", (x) => { x.proposals[0].title = x.proposals[1].title; }],
    ["wrong applicant", (x) => { x.proposals[0].title = x.proposals[0].title.replace("(chainapsis)", "X"); }],
    ["wrong amount", (x) => { x.proposals[0].title = x.proposals[0].title.replace("$520,000", "$1"); }],
    ["wrong issue", (x) => { x.proposals[0].description = x.proposals[1].description; }],
    ["missing option", (x) => { x.proposals[0].options.pop(); }],
    ["wrong index", (x) => { Object.assign(x.proposals[0].options[1], { index: 0 }); }],
    ["wrong label", (x) => { x.proposals[0].options[1].label = "Reject"; }],
    ["extra FPF options", (x) => { x.proposals[31].options = x.proposals[0].options; }],
    ["invalid share count", (x) => { Object.assign(x.proposals[0].options[0], { ballot_count: -1 }); }],
  ];
  it.each(invalid)("rejects %s without losing the other part or inventing zeroes", async (_, corrupt) => {
    const { readQ4Live } = await import("./q4-live-server");
    const broken = summary(2);
    corrupt(broken);
    fetchMock.mockImplementation((url: string) =>
      Response.json(url.endsWith(rounds[0]) ? summary(1) : broken));
    const [one, two] = await readQ4Live();
    expect(one.status).toBe("current");
    expect(two).toMatchObject({ status: "unavailable", counts: null, fetchedAt: null });
    expect(fetchMock.mock.calls[2][0]).toBe(mirror + rounds[1]);
  });

  it("retains the original timestamp and mirror URL only for the stale part, then recovers", async () => {
    const { readQ4Live } = await import("./q4-live-server");
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));
    const [one] = await readQ4Live();
    expect(one).toMatchObject({ status: "current", url: mirror + rounds[0], fetchedAt: start.toISOString() });
    vi.advanceTimersByTime(60_000);
    fetchMock.mockImplementation((url: string) => {
      if (url.endsWith(rounds[0])) throw new Error("offline");
      return Response.json(summary(2));
    });
    const [stale, current] = await readQ4Live();
    expect(stale).toEqual({ ...one, status: "stale" });
    expect(current.status).toBe("current");
    expect(current.fetchedAt).not.toBe(stale.fetchedAt);
    fetchMock.mockClear().mockImplementation(() => Response.json(summary(1)));
    vi.advanceTimersByTime(15_000);
    const [restored] = await readQ4Live();
    expect(restored).toMatchObject({ status: "current", url: primary + rounds[0] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("limits both declared and streamed sizes before accepting otherwise valid JSON", async () => {
    const { readQ4Live } = await import("./q4-live-server");
    fetchMock.mockResolvedValueOnce(Response.json(summary(1), { headers: { "content-length": "999999" } }));
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(summary(2)) + " ".repeat(200_000), {
      headers: { "content-type": "application/json" },
    }));
    expect((await readQ4Live()).map((p) => p.url)).toEqual(rounds.map((id) => mirror + id));
  });

  it("aborts a stalled host and uses the mirror within five seconds", async () => {
    const { readQ4Live } = await import("./q4-live-server");
    fetchMock.mockImplementationOnce((_: string, { signal }: { signal: AbortSignal }) =>
      new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason))));
    const pending = readQ4Live();
    await vi.advanceTimersByTimeAsync(5_000);
    const [one, two] = await pending;
    expect(one).toMatchObject({ status: "current", url: mirror + rounds[0] });
    expect(two).toMatchObject({ status: "current", url: primary + rounds[1] });
  });
});
