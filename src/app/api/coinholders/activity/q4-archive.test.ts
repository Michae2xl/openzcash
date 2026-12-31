import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Q4_RESULTS_AT } from "@/lib/coinholder/cycles";
import { Q4_QUESTIONS } from "@/lib/coinholder/q4-live";
import { readQ4Activity } from "@/lib/coinholder/q4-activity";
import { GET } from "./route";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/coinholder/analytics/server", () => ({ readCoinholderDashboard: vi.fn() }));

const read = (suffix = "") => GET(new Request("https://openzcash.org/api/coinholders/activity?round=q4-2026" + suffix));

beforeEach(() => {
  vi.spyOn(Date, "now").mockReturnValue(Date.parse(Q4_RESULTS_AT));
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("public Q4 archive", () => {
  it("preserves two ballots and all chart series offline after publication", async () => {
    const response = await read();
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.round.status).toBe("FINALIZED");
    expect(data.parts[0].questions).toHaveLength(23);
    expect(data.parts[1].questions).toHaveLength(32);
    expect(data.parts[0].weights[1][0]).toBe(8359.875);
    expect(data.parts[1].weights[1][0]).toBe(1623925);
    expect(data.parts[1].weights[32]).toEqual([1622818.5, 4595.75]);
    expect(data.activity.totals).toEqual({ transactions: 1775, castMessages: 43917 });
    expect(data.activity.minutes).toHaveLength(958);
    expect(data.activity.hours).toHaveLength(155);
    expect(data.revealHistory.days).toHaveLength(13);
    expect(data.revealHistory.days.at(-1)).toMatchObject({
      until: "2026-12-29T20:00:00.000Z", cumulativeTotal: 429846,
      cumulative: { accept: 113131, reject: 214769, lower: 16743, abstain: 85203 },
    });
    for (const [i, q] of Q4_QUESTIONS.entries()) {
      const row = data.proposals[i];
      const casts = data.activity.proposals[i];
      const reveals = data.revealHistory.proposals[i];
      expect([row.ballot, casts.id, reveals.id]).toEqual(Array(3).fill(q.issue ?? 0));
      expect([row.part, row.question]).toEqual([q.part, q.id]);
      expect(casts.minutes.at(-1).cumulative).toBe(casts.castMessages);
      expect(casts.hours.at(-1).cumulative).toBe(casts.castMessages);
      const final = reveals.days.at(-1).cumulative;
      expect([final.accept, final.reject, final.lower, final.abstain].slice(0, row.counts.length)).toEqual(row.counts);
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it("can omit history and keeps details scoped to the selected proposal", async () => {
    const short = await (await read("&history=omit")).json();
    expect(short.activityOmitted).toBe(true);
    expect(short).not.toHaveProperty("activity");
    expect(short).not.toHaveProperty("revealHistory");
    expect(short.proposals).toHaveLength(55);
    const scoped = await readQ4Activity(0);
    expect(scoped.activity?.proposals.filter(p => p.minutes.length).map(p => p.id)).toEqual([0]);
    expect(scoped.history?.proposals.map(p => p.id)).toEqual([0]);
    expect(fetch).not.toHaveBeenCalled();
  });
});
