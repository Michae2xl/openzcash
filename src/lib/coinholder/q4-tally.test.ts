import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACTIVE_CYCLE, COINHOLDER_REPOSITORY } from "./cycles";
import { Q4_PARTS } from "./q4-live";

vi.mock("server-only", () => ({}));

const close = Date.parse(ACTIVE_CYCLE.voteClose);
const fetchMock = vi.fn();

function summary(part: number, status = 3) {
  const { roundId, questions } = Q4_PARTS[part - 1];
  return {
    vote_round_id: Buffer.from(roundId, "hex").toString("base64"),
    status,
    vote_end_time: close / 1000,
    proposals: questions.map(({ id, title, issue, applicant, usd }) => ({
      id,
      title: `${title} — ${applicant} — $${usd.toLocaleString("en-US")} USD`,
      description: issue === null ? "- Category: Program Administration (2027)" :
        `- GitHub: [Issue ${issue}](https://github.com/${COINHOLDER_REPOSITORY}/issues/${issue})`,
      options: [
        { label: "Accept", ballot_count: 7, total_value: part * 8 + 1 },
        ...issue === null ? [{ index: 1, label: "Reject" }] : [
          { index: 1, label: "Reject - Do Not Support the Proposed Project" },
          { index: 2, label: "Reject - Would Reconsider in a Future Round at a Lower Amount" },
          { index: 3, label: "Abstain", ballot_count: 1, total_value: "23" },
        ],
      ],
    })),
  };
}

const ballot = (url: string) => url.endsWith(Q4_PARTS[0].roundId) ? 1 : 2;

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.setSystemTime(close);
  fetchMock.mockReset().mockImplementation((url: string) => Response.json(summary(ballot(url))));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Q4 vote-chain tally", () => {
  it("makes no requests before close, then keeps each ballot and its weights separate", async () => {
    const { readQ4Tally } = await import("./q4-tally");
    vi.setSystemTime(close - 1);
    expect((await readQ4Tally()).every((p) => !p.counts && !p.weights)).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
    vi.setSystemTime(close);
    const [[one, two]] = await Promise.all([readQ4Tally(), readQ4Tally()]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(one.counts?.[1]).toEqual([7, 0, 0, 1]);
    expect(one.weights?.[1]).toEqual([1.125, 0, 0, 2.875]);
    expect(two.weights?.[1]).toEqual([2.125, 0, 0, 2.875]);
    expect(two.weights?.[32]).toEqual([2.125, 0]);
    expect(Object.keys(one.weights!)).toHaveLength(23);
    expect(Object.keys(two.weights!)).toHaveLength(32);
    expect(JSON.stringify([one, two])).not.toMatch(/funded|verdict|approved|verified/i);
    vi.setSystemTime(close - 1);
    expect((await readQ4Tally()).every((p) => !p.weights)).toBe(true);
  });

  it("keeps weights hidden in tallying, admits them on finalization, and survives a lagging source", async () => {
    const { readQ4Tally } = await import("./q4-tally");
    let status = 2;
    fetchMock.mockImplementation((url: string) => Response.json(summary(ballot(url), status)));
    const [pending] = await readQ4Tally();
    expect(pending.counts?.[1]).toEqual([7, 0, 0, 1]);
    expect(pending.weights).toBeNull();
    status = 3;
    vi.advanceTimersByTime(60_000);
    const [final] = await readQ4Tally();
    expect(final.weights?.[1][0]).toBe(1.125);
    status = 2;
    vi.advanceTimersByTime(60_000);
    expect((await readQ4Tally())[0]).toEqual({ ...final, status: "stale" });
  });

  const invalid: [string, (sample: ReturnType<typeof summary>) => void][] = [
    ["active", (s) => { s.status = 1; }],
    ["unexpected status", (s) => { s.status = 9; }],
    ["time mismatch", (s) => { s.vote_end_time--; }],
    ["wrong ballot", (s) => { s.vote_round_id = summary(1).vote_round_id; }],
    ["wrong question", (s) => { s.proposals[1].id = 1; }],
    ["weight without shares", (s) => { s.proposals[0].options[0].ballot_count = 0; }],
    ["wrong label", (s) => { s.proposals[0].options[0].label = "Reject"; }],
    ["wrong FPF mapping", (s) => { s.proposals[31].description = s.proposals[0].description; }],
    ["absent weights on finalization", (s) => {
      s.proposals.forEach((p) => p.options.forEach((o) => Reflect.deleteProperty(o, "total_value")));
    }],
    ["missing proposal tally", (s) => {
      s.proposals[0].options.forEach((o) => Reflect.deleteProperty(o, "total_value"));
    }],
    ...[-1, 1.25, "1e3", "0001", null, 168_000_000].map((value): [string, (s: ReturnType<typeof summary>) => void] =>
      [`invalid units ${value}`, (s) => { Object.assign(s.proposals[0].options[0], { total_value: value }); }]),
  ];
  it.each(invalid)("rejects %s without dropping the unaffected ballot", async (_, corrupt) => {
    const { readQ4Tally } = await import("./q4-tally");
    const broken = summary(2);
    corrupt(broken);
    fetchMock.mockImplementation((url: string) => Response.json(ballot(url) === 1 ? summary(1) : broken));
    const [one, two] = await readQ4Tally();
    expect(one.weights?.[1][0]).toBe(1.125);
    expect(two).toMatchObject({ status: "unavailable", counts: null, weights: null, fetchedAt: null });
    expect(fetchMock.mock.calls[2][0]).toContain("https://zvote.zfnd.org/");
  });
});
