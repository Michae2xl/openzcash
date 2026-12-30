import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACTIVE_CYCLE, Q4_ANNOUNCEMENT, Q4_RESULTS_AT, Q4_RESULTS_URL, cycleDateRange, cycleHref, cycleNote, cyclePhase, cycleWindows } from "@/lib/coinholder/cycles";
import { backOf } from "@/lib/design-routes";
import { CurrentCycle, CycleTimeline, PendingCycle } from "./cycle-view";

const sources = vi.hoisted(() => ({ dashboard: vi.fn(), chain: vi.fn() }));
vi.mock("@/lib/coinholder/analytics/server", () => ({ readCoinholderDashboard: sources.dashboard }));
vi.mock("@/lib/coinholder/vote-chain", () => ({ fetchVoteSummary: sources.chain }));
vi.mock("@/components/coinholder-analytics/dashboard", () => ({ CoinholderDashboardView: () => <div>Archived Q3 voting data</div> }));

import { OverviewView } from "./round-view";
import ResultsPage from "./results/page";
import ActivityPage from "./activity/page";
import VerifyPage from "./verify/page";

const NOW = Date.parse("2026-10-30T12:00:00Z");
const params = (round?: string | string[]) => ({ searchParams: Promise.resolve({ round }) });

beforeEach(() => {
  vi.spyOn(Date, "now").mockReturnValue(NOW);
  sources.dashboard.mockReset().mockResolvedValue({});
  sources.chain.mockReset();
});
afterEach(() => vi.restoreAllMocks());

describe("active cycle across Coinholder pages", () => {
  it.each([ResultsPage, ActivityPage, VerifyPage])("opens the pending cycle by default without fetching historical vote data", async (page) => {
    const html = renderToStaticMarkup(await page(params()));
    expect(html).toMatch(/aria-current="page"[^>]*>Q4 2026/);
    expect(html).toContain("Accepting proposals");
    expect(html).toContain("Awaiting publication");
    expect(html).toContain('href="/coinholders/proposals"');
    expect(html).not.toContain("results check out");
    expect(sources.dashboard).not.toHaveBeenCalled();
    expect(sources.chain).not.toHaveBeenCalled();
  });

  it("accepts explicit current-cycle links and normalizes query arrays", async () => {
    for (const page of [ResultsPage, ActivityPage, VerifyPage]) {
      const html = renderToStaticMarkup(await page(params([" Q4-2026 ", "q3-2026"])));
      expect(html).toMatch(/aria-current="page"[^>]*>Q4 2026/);
    }
    expect(sources.dashboard).not.toHaveBeenCalled();
    expect(sources.chain).not.toHaveBeenCalled();
  });

  it("keeps archived results and their verification links tied to Q3", async () => {
    const html = renderToStaticMarkup(await ResultsPage(params("q3-2026")));
    expect(html).toMatch(/aria-current="page"[^>]*>Q3 2026/);
    expect(html).toContain('href="/coinholders/verify?round=q3-2026"');
    expect(html).toContain('href="/coinholders/activity?round=q3-2026"');
    expect(html).not.toContain("The decision is still ahead");
    expect(backOf("/coinholders/verify/q3-2026/55").href).toBe("/coinholders/verify?round=q3-2026");
  });

  it("only loads the activity archive when its round is selected", async () => {
    const html = renderToStaticMarkup(await ActivityPage(params("q3-2026")));
    expect(sources.dashboard).toHaveBeenCalledOnce();
    expect(html).toContain("Archived Q3 voting data");
    expect(html).not.toContain("Voting activity comes next");
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it("keeps postponed submissions out of the vote totals and the completed state", async () => {
    const html = renderToStaticMarkup(await ResultsPage(params("q2-2026")));
    expect(html).toContain("Postponed");
    expect(html).toContain("Moved to Q3 2026");
    expect(html).not.toMatch(/data-complete|data-open|vote breakdown|Vote bar legend/);
  });

  it("closes Overview, Results, Verify and all-round history at the official publication", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse(Q4_RESULTS_AT));
    sources.chain.mockResolvedValue({ ok: false });
    const home = renderToStaticMarkup(<OverviewView today={null} />);
    expect(home).toContain("Q4 2026 <span");
    expect(home).toContain("$1,771,880");
    expect(home).toContain("$861.49");
    expect(home).toContain("30.2%");
    expect(home).toContain("vs Q3 2026");
    expect(home).toContain(Q4_RESULTS_URL);
    expect(home.match(/data-passed="true"/g)).toHaveLength(4);
    const results = renderToStaticMarkup(await ResultsPage(params()));
    expect(results).toContain("Final results");
    expect(results).toContain('id="part-2-q19"');
    expect(results).toContain('href="/coinholders/verify/q4-2026/105"');
    expect(results).toContain('href="/coinholders/verify/q4-2026/fpf"');
    const verify = renderToStaticMarkup(await VerifyPage(params()));
    expect(sources.chain).toHaveBeenCalledTimes(2);
    for (const html of [results, verify]) {
      expect(html.match(/aria-current="page"/g)).toHaveLength(1);
      expect(html).toMatch(/aria-current="page"[^>]*>Q4 2026/);
      expect(html).not.toMatch(/In progress|Awaiting publication/);
    }
    const all = renderToStaticMarkup(await ResultsPage(params("all")));
    expect(all).toContain("111 verdicts");
    expect(all).toContain("/coinholders/verify/q3-2026/62");
    expect(all).toContain("/coinholders/verify/q4-2026/105");
  });

  it("does not mix pending Q4 into historical aggregate results", async () => {
    const html = renderToStaticMarkup(await ResultsPage(params("all")));
    expect(html).toMatch(/aria-current="page"[^>]*>All rounds/);
    expect(html).toContain("56 verdicts");
    expect(html).toContain("Export CSV");
    expect(html).toContain("Discarded");
    expect(html).not.toContain("Awaiting publication");
    expect(html).not.toContain("The decision is still ahead");
  });
});

describe("announced calendar, not inferred outcomes", () => {
  it("shares the same dated stages and UTC deadline", () => {
    const html = renderToStaticMarkup(<CycleTimeline now={NOW} />);
    for (const stage of cycleWindows()) expect(html).toContain(cycleDateRange(stage.start, stage.end));
    expect(html).toContain("Deadlines at 20:00 UTC");
    expect(html).toContain('aria-current="step"');
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
  });

  it("waits for published evidence even after the scheduled voting window", () => {
    const after = Date.parse(ACTIVE_CYCLE.voteClose) + 1;
    expect(cyclePhase(ACTIVE_CYCLE, after).label).toBe("Awaiting published results");
    for (const view of ["results", "activity", "verify"] as const) {
      const html = renderToStaticMarkup(<PendingCycle view={view} now={after} />);
      expect(html).toContain("Awaiting publication");
      expect(html).not.toContain(Q4_ANNOUNCEMENT);
      expect(html).not.toContain("aria-current=\"step\"");
      expect(html).not.toMatch(/<table|results check out|0 ZEC|0 votes/);
    }
  });

  it("links both active ballots and keeps weighted verification pending", () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-17T19:16:00Z"));
    const verify = renderToStaticMarkup(<PendingCycle view="verify" />);
    for (const html of [verify, renderToStaticMarkup(<CurrentCycle />), renderToStaticMarkup(<CurrentCycle fund />)]) {
      expect(html).toContain("Voting open");
      expect(html).toContain(`href="${Q4_ANNOUNCEMENT}"`);
      expect(html).toContain(`href="${cycleHref("results")}"`);
      expect(html).toContain(`href="${cycleHref("activity")}"`);
      expect(html).toContain(`href="${ACTIVE_CYCLE.href}"`);
      expect(html).not.toMatch(/scheduled voting window|results check out|0 ZEC|0 votes/);
    }
    expect(verify).toContain("Awaiting the published tally");
    expect(verify).toContain("ZEC totals");
  });

  it("marks a passed window and points at the next one between windows", () => {
    const closed = Date.parse(ACTIVE_CYCLE.submissionsClose) + 1;
    expect(cyclePhase(ACTIVE_CYCLE, closed)).toMatchObject({ label: "Submissions closed", step: -1, passed: 1 });
    const html = renderToStaticMarkup(<CycleTimeline now={closed} />);
    expect(html.match(/data-passed/g)).toHaveLength(1);
    expect(html).toMatch(/<li data-passed="true">(?:(?!<\/li>).)*Submissions/);
    expect(html).toMatch(/<li data-next="true">(?:(?!<\/li>).)*Review(?:(?!<\/li>).)*>Next</);
    expect(html).toMatch(/Review<span class="sr-only"> · next<\/span>/);
    expect(html).not.toContain('aria-current="step"');
  });

  it("closes each window at its UTC deadline and marks the next one", () => {
    const last = Date.parse(ACTIVE_CYCLE.submissionsClose);
    expect(cyclePhase(ACTIVE_CYCLE, last - 1)).toMatchObject({ label: "Accepting proposals", step: 0, passed: 0 });
    for (const [index, stage] of cycleWindows().entries()) {
      expect(cyclePhase(ACTIVE_CYCLE, Date.parse(stage.end))).toMatchObject({ step: -1, passed: index + 1 });
    }
    const before = Date.parse(ACTIVE_CYCLE.submissionsOpen) - 1;
    expect(cyclePhase(ACTIVE_CYCLE, before)).toMatchObject({ label: "Upcoming round", step: -1, passed: 0 });
    const html = renderToStaticMarkup(<CycleTimeline now={before} />);
    expect(html).toMatch(/<li data-next="true">(?:(?!<\/li>).)*Submissions/);
    expect(html).not.toContain("data-passed");
  });

  it("keeps earlier windows marked while the next one runs", () => {
    const html = renderToStaticMarkup(<CycleTimeline now={Date.parse(ACTIVE_CYCLE.reviewOpen)} />);
    expect(html.match(/data-passed/g)).toHaveLength(1);
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
    expect(html).not.toContain(">Next<");
  });

  it("never points at the results as the next step", () => {
    const after = Date.parse(ACTIVE_CYCLE.voteClose) + 1;
    const html = renderToStaticMarkup(<CycleTimeline outcome now={after} />);
    expect(html.match(/data-passed/g)).toHaveLength(cycleWindows().length);
    expect(html).not.toContain(">Next<");
    expect(html).toContain("Awaiting publication");
  });

  it("says in one sentence where the round stands and poses the zebra to match", () => {
    const at = (now: number) => { vi.spyOn(Date, "now").mockReturnValue(now); return renderToStaticMarkup(<CurrentCycle />); };
    const open = at(Date.parse(ACTIVE_CYCLE.submissionsOpen));
    expect(open).toContain("Submissions are open for the next coinholder vote.");
    expect(open).toContain('data-pose="carry"');
    const closed = at(Date.parse(ACTIVE_CYCLE.submissionsClose) + 1);
    expect(closed).toContain("Submissions are closed. Community review opens Nov 16.");
    expect(closed).toContain('data-pose="stand"');
    const waiting = at(Date.parse(ACTIVE_CYCLE.reviewClose) + 1);
    expect(waiting).toContain("Community review is closed. Voting is scheduled to open Dec 17.");
    expect(at(Date.parse(ACTIVE_CYCLE.voteOpen))).toContain('data-pose="cast"');
    expect(cycleNote(ACTIVE_CYCLE, Date.parse(ACTIVE_CYCLE.voteClose) + 1)).toBe("Follow the announced schedule and published updates for this round.");
  });

  it("keeps unapproved requests separate from the fund's commitments", () => {
    const html = renderToStaticMarkup(<CurrentCycle fund />);
    expect(html).toContain("Current requests are not approved commitments");
    expect(html).toContain(`href="${cycleHref("results")}"`);
  });
});
