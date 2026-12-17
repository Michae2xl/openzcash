// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACTIVE_CYCLE, Q4_ANNOUNCED_AT } from "@/lib/coinholder/cycles";
import { Q4_PARTS, Q4_QUESTIONS, type Q4LivePart } from "@/lib/coinholder/q4-live";
import ResultsPage from "./results/page";
import ActivityPage from "./activity/page";
import Detail from "./proposals/[number]/page";

const mocks = vi.hoisted(() => ({ read: vi.fn(), casts: vi.fn(), tally: vi.fn(), archived: vi.fn(), refresh: vi.fn(), proposals: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/coinholder/q4-casts", () => ({ readQ4Casts: mocks.casts }));
vi.mock("@/lib/coinholder/q4-tally", () => ({ readQ4Tally: mocks.tally }));
vi.mock("next/navigation", async () => {
  const { useSyncExternalStore } = await import("react");
  const subscribe = (callback: () => void) => {
    window.addEventListener("popstate", callback);
    return () => window.removeEventListener("popstate", callback);
  };
  return {
    useRouter: () => ({ refresh: mocks.refresh }), notFound: vi.fn(),
    useSearchParams: () => new URLSearchParams(useSyncExternalStore(subscribe, () => window.location.search)),
  };
});
vi.mock("@/lib/coinholder/q4-live-server", () => ({ readQ4Live: mocks.read }));
vi.mock("@/lib/coinholder/analytics/server", () => ({ readCoinholderDashboard: mocks.archived }));
vi.mock("@/lib/coinholder/q4-server", () => ({ readQ4: mocks.proposals }));
vi.mock("@/components/coinholder-analytics/dashboard", () => ({ CoinholderDashboardView: () => null }));

const params = (round?: string) => ({ searchParams: Promise.resolve({ round }) });
const snapshots: Q4LivePart[] = Q4_PARTS.map(({ part, questions }) => ({
  part, status: "current", fetchedAt: Q4_ANNOUNCED_AT, url: `https://example.org/${part}`,
  counts: Object.fromEntries(questions.map((q) => [q.id, q.issue ? [part, 0, 1, 2] : [7, 3]])),
}));

beforeEach(() => {
  window.history.replaceState(null, "", "/coinholders/activity?round=q4-2026");
  const replace = window.history.replaceState.bind(window.history);
  vi.spyOn(window.history, "replaceState").mockImplementation((...args) => {
    replace(...args);
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.useFakeTimers();
  vi.setSystemTime(new Date(Q4_ANNOUNCED_AT));
  mocks.read.mockResolvedValue(snapshots);
  mocks.casts.mockResolvedValue(null);
  mocks.tally.mockResolvedValue(snapshots.map(part => ({ ...part, weights: null })));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const breakdown = (id: string) =>
  within(document.querySelector<HTMLElement>(id)!).getByRole("button", { name: /vote breakdown/ });

describe("Compact results", () => {
  it("renders one key and no option grids until a bar is inspected", async () => {
    render(await ResultsPage(params()));
    const key = screen.getByRole("list", { name: "Vote bar legend" });
    expect([...key.children].map(el => el.textContent)).toEqual(["Accept", "Reject", "Lower amount", "Abstain"]);
    expect(document.querySelectorAll("li[id^='part-'] dl")).toHaveLength(0);
    expect(screen.getAllByRole("button", { name: /vote breakdown/ })).toHaveLength(55);
    const trigger = breakdown("#part-1-q1");
    const swatches = [...key.querySelectorAll("span")];
    const segments = [...trigger.querySelectorAll<HTMLElement>("span > span")];
    expect(segments.map(el => el.style.width)).toEqual(["25%", "25%", "50%"]);
    expect(segments.every((el, i) => swatches[[0, 2, 3][i]].classList.contains(el.className))).toBe(true);
    fireEvent.pointerEnter(trigger, { pointerType: "mouse" });
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    fireEvent.pointerLeave(trigger);
    act(() => trigger.focus());
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(trigger);
    fireEvent.pointerLeave(trigger);
    expect(document.getElementById(trigger.getAttribute("aria-controls")!)?.querySelectorAll("dt")).toHaveLength(4);
    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    act(() => trigger.blur());
    fireEvent.pointerEnter(trigger, { pointerType: "touch" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(document.body);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Compare" }));
    expect(screen.queryByRole("list", { name: "Vote bar legend" })).toBeNull();
  });

  it("keeps Q3 final weights, the corrected result and both percentage bases accessible", async () => {
    render(await ResultsPage(params("q3-2026")));
    expect(screen.getByRole("list", { name: "Vote bar legend" }).children).toHaveLength(4);
    expect(screen.getAllByRole("button", { name: /vote breakdown/ })).toHaveLength(37);
    expect(document.querySelectorAll('a[href="/coinholders/verify/q3-2026/55"]')).toHaveLength(1);
    expect(screen.getByText("Result corrected.")).toBeTruthy();
    const bar = screen.getByRole("button", { name: /Connaugh Zcash Videos.*2,179,248.125 ZEC/ });
    fireEvent.click(bar);
    const panel = within(document.getElementById(bar.getAttribute("aria-controls")!)!);
    expect(panel.getByText("757,044.25")).toBeTruthy();
    expect(panel.getByText("34.7%")).toBeTruthy();
    expect(panel.getByText("66.4%")).toBeTruthy();
    const notes = screen.getByRole("button", { name: /Notes for ZODL Q1/ });
    fireEvent.click(notes);
    expect(screen.getByText(/Paid October 16, 2026: 1,701/)).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "no match at all" } });
    expect(screen.queryByRole("list", { name: "Vote bar legend" })).toBeNull();
  });
});

describe("Q4 public shares", () => {
  it("sorts all proposals together while keeping ballot-specific anchors and counts", async () => {
    expect(Q4_PARTS.map((p) => p.questions.reduce((sum, q) => sum + q.usd, 0))).toEqual([3451100, 2416255]);
    expect(new Set(Q4_QUESTIONS.map((q) => q.issue)).size).toBe(55);
    const view = render(await ResultsPage(params()));
    const rows = () => [...document.querySelectorAll("li[id^='part-']")];
    expect(rows()).toHaveLength(55);
    expect(new Set(rows().map((row) => row.parentElement)).size).toBe(1);
    expect(view.container.textContent).not.toMatch(/Part [12]\b/i);
    expect(screen.getByText("$5,867,355")).toBeTruthy();
    fireEvent.click(breakdown("#part-1-q1"));
    expect(document.querySelector("#part-1-q1 dd span")?.textContent).toBe("1");
    fireEvent.click(breakdown("#part-2-q1"));
    expect(document.querySelector("#part-2-q1 dd span")?.textContent).toBe("2");
    expect(document.querySelector("#part-1-q1 dl")).toBeNull();
    fireEvent.click(breakdown("#part-2-q32"));
    expect(document.querySelector("#part-1-q1")?.textContent).toContain("4 shares");
    expect(document.querySelector("#part-2-q1")?.textContent).toContain("5 shares");
    expect(document.querySelectorAll("#part-2-q32 dt")).toHaveLength(2);
    expect(view.container.textContent).not.toMatch(/% accept|ZEC for or against|Funded|results check out/);
    const sort = screen.getByRole<HTMLSelectElement>("combobox", { name: /sort/i });
    expect(sort.value).toBe("amount");
    expect(rows().slice(0, 4).map((row) => row.id)).toEqual(["part-1-q16", "part-1-q17", "part-2-q29", "part-2-q1"]);
    fireEvent.change(sort, { target: { value: "name" } });
    expect(rows()[0].textContent).toContain("Any Wallet Kit");
    fireEvent.change(sort, { target: { value: "ballot" } });
    expect(rows()[0].id).toBe("part-1-q1");
    expect(rows()[23].id).toBe("part-2-q1");
  });

  it("shows percentages of one proposal's shares, including both reject options and abstentions", async () => {
    mocks.read.mockResolvedValue([{ ...snapshots[0], counts: { ...snapshots[0].counts,
      1: [3, 1, 1, 2], 2: [0, 0, 0, 0], 3: [10000, 1, 0, 0],
    } }, snapshots[1]]);
    render(await ResultsPage(params()));
    const percentages = (id: string) => {
      fireEvent.click(breakdown(id));
      return [...document.querySelectorAll(id + " dd small")].map(el => el.textContent?.trim());
    };
    expect(percentages("#part-1-q1")).toEqual(["42.9%", "14.3%", "14.3%", "28.6%"]);
    expect(percentages("#part-1-q2")).toEqual([]);
    expect(percentages("#part-1-q3")).toEqual([">99.9%", "<0.1%", "0%", "0%"]);
    expect(percentages("#part-2-q32")).toEqual(["70%", "30%"]);
    expect(document.querySelector("#part-2-q32 a")?.getAttribute("href")).toBe("/coinholders/proposals/fpf");
  });

  it("keeps the selected breakdown current across refresh and dismisses it on filtering", async () => {
    const view = render(await ResultsPage(params()));
    const trigger = breakdown("#part-2-q1");
    fireEvent.click(trigger);
    mocks.read.mockResolvedValueOnce([snapshots[0], { ...snapshots[1], counts: {
      ...snapshots[1].counts, 1: [3, 1, 0, 0],
    } }]);
    view.rerender(await ResultsPage(params()));
    expect(trigger.textContent).toContain("4 shares");
    expect(document.querySelector("#part-2-q1 dd small")?.textContent).toBe("75%");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "#126" } });
    expect(document.querySelector("#part-2-q1")).toBeNull();
    expect(screen.queryByText("75%")).toBeNull();
  });

  it("compares shares with consistent columns and keeps the FPF exception distinct from zero", async () => {
    render(await ResultsPage(params()));
    fireEvent.click(screen.getByRole("button", { name: "Compare" }));
    const table = screen.getByRole("table", { name: /Revealed shares and percentages/ });
    expect(table.querySelectorAll("tbody tr")).toHaveLength(55);
    const row = (id: string) => [...table.querySelectorAll(id + " td")].map(cell => cell.textContent);
    expect(row("#part-1-q1").slice(1, 5)).toEqual(["1 25%", "0 0%", "1 25%", "2 50%"]);
    expect(row("#part-2-q32").slice(1, 5)).toEqual(["7 70%", "3 30%", "N/A", "N/A"]);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "#107" } });
    expect(table.querySelectorAll("tbody tr")).toHaveLength(1);
    expect(within(table).getByRole("link", { name: "Vizor" }).getAttribute("href")).toBe("/coinholders/proposals/107");
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    expect(screen.getByText("1 of 55 proposals")).toBeTruthy();
  });

  it("sorts by revealed volume, filters ballot categories and keeps a summary open through refresh", async () => {
    mocks.read.mockResolvedValue([snapshots[0], { ...snapshots[1], details: {
      1: { category: "Wallets", summary: "Self-custody wallet" },
      32: { category: "Administration", summary: "Administration request" },
    } }]);
    const view = render(await ResultsPage(params()));
    fireEvent.change(screen.getByRole("combobox", { name: /sort/i }), { target: { value: "shares" } });
    expect(document.querySelector("li[id^='part-']")?.id).toBe("part-2-q32");
    fireEvent.change(screen.getByRole("combobox", { name: /category/i }), { target: { value: "Wallets" } });
    expect(screen.getByText("1 of 55 proposals")).toBeTruthy();
    const toggle = screen.getByRole("button", { name: "Ballot summary for #107" });
    fireEvent.click(toggle);
    view.rerender(await ResultsPage(params()));
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Self-custody wallet").closest("[hidden]")).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "FPF" } });
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("list", { name: "Proposals" }).children).toHaveLength(55);
    expect(screen.queryByText("55 proposals")).toBeNull();
  });

  it("makes it possible to open any individual proposal from the Results picker", async () => {
    render(await ResultsPage(params()));
    const picker = screen.getByRole<HTMLSelectElement>("combobox", { name: "View one proposal at a time" });
    expect(picker.options.length).toBe(56);
    for (const value of ["107", "fpf"]) {
      fireEvent.change(picker, { target: { value } });
      expect(screen.getByRole("link", { name: "Open →" }).getAttribute("href")).toBe("/coinholders/proposals/" + value);
    }
  });

  it("steps across the ballot boundary in Activity and links to the FPF reader", async () => {
    render(await ActivityPage(params()));
    const picker = screen.getByRole<HTMLSelectElement>("combobox", { name: "Activity proposal" });
    expect(screen.getByText(/Select a proposal above/)).toBeTruthy();
    fireEvent.change(picker, { target: { value: "85" } });
    fireEvent.click(screen.getByRole("button", { name: "Next →" }));
    expect(picker.value).toBe("107");
    expect(window.location.search).toContain("proposal=107");
    fireEvent.click(screen.getByRole("button", { name: "← Previous" }));
    expect(picker.value).toBe("85");
    fireEvent.change(picker, { target: { value: "0" } });
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Next →" }).disabled).toBe(true);
    expect(screen.getByRole("link", { name: "View proposal →" }).getAttribute("href")).toBe("/coinholders/proposals/fpf");
  });

  it("refreshes without resetting a search across all proposals", async () => {
    const view = render(await ResultsPage(params()));
    const search = screen.getByRole("searchbox");
    search.focus();
    fireEvent.change(search, { target: { value: "#107" } });
    act(() => vi.advanceTimersByTime(60_000));
    expect(mocks.refresh).toHaveBeenCalledOnce();
    view.rerender(await ResultsPage(params("q4-2026")));
    expect(screen.getByRole("link", { name: "Vizor" }).getAttribute("href")).toBe("/coinholders/proposals/107");
    expect(screen.getByText("1 of 55 proposals")).toBeTruthy();
    expect(mocks.archived).not.toHaveBeenCalled();
  });

  it("matches #numbers exactly and opens the corresponding Activity for grants and FPF", async () => {
    render(await ResultsPage(params()));
    const search = screen.getByRole("searchbox");
    const activity = (name: string) => screen.getByRole("link", { name: `Activity for ${name}` }).getAttribute("href");
    expect(activity("FPF")).toBe("/coinholders/activity?round=q4-2026&proposal=fpf");
    fireEvent.change(search, { target: { value: "#10" } });
    expect(screen.getByText("No proposals match this search.")).toBeTruthy();
    fireEvent.change(search, { target: { value: "10" } });
    expect(activity("#107")).toBe("/coinholders/activity?round=q4-2026&proposal=107");
    fireEvent.change(search, { target: { value: "#107" } });
    expect(screen.getByRole("list", { name: "Proposals" }).children).toHaveLength(1);
    expect(activity("#107")).toBe("/coinholders/activity?round=q4-2026&proposal=107");
  });

  it("clears an empty search without losing keyboard focus or the selected sort", async () => {
    render(await ResultsPage(params()));
    const search = screen.getByRole<HTMLInputElement>("searchbox");
    const sort = screen.getByRole<HTMLSelectElement>("combobox", { name: /Sort/ });
    fireEvent.change(sort, { target: { value: "name" } });
    fireEvent.change(search, { target: { value: "not-a-proposal" } });
    expect(screen.getByText("No proposals match this search.").id).toBe(search.getAttribute("aria-controls"));
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(document.activeElement).toBe(search);
    expect(search.value).toBe("");
    expect(sort.value).toBe("name");
    expect(screen.getByRole("list", { name: "Proposals" }).children).toHaveLength(55);
    fireEvent.change(search, { target: { value: "#107" } });
    fireEvent.keyDown(search, { key: "Escape" });
    expect(search.value).toBe("");
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();
  });

  it("distinguishes known zeroes, stale shares and missing sources", async () => {
    mocks.read.mockResolvedValueOnce([{ ...snapshots[0], status: "stale" },
      { ...snapshots[1], status: "unavailable", fetchedAt: null, counts: null }]);
    render(await ResultsPage(params()));
    const rows = (id: string) => [...document.querySelectorAll(id + " dd span")].map((el) => el.textContent);
    expect(breakdown("#part-1-q1").textContent).toContain("Stale");
    fireEvent.click(breakdown("#part-1-q1"));
    expect(rows("#part-1-q1")).toEqual(["1", "0", "1", "2"]);
    expect(document.querySelector("#part-2-q1")?.textContent).toContain("Shares unavailable");
    expect(document.querySelector("#part-2-q1")?.textContent).not.toContain("0 shares");
    expect(document.querySelector("#part-2-q1 dd small")).toBeNull();
    expect(screen.getByText(/Stale · last checked/)).toBeTruthy();
  });

  it("connects all 55 bars and one proposal picker to the correct source, including FPF", async () => {
    const view = render(await ActivityPage(params("Q4-2026")));
    expect(view.container.textContent).not.toMatch(/Part [12]\b/i);
    const activity = within(screen.getByRole("region", { name: "Proposal activity" }));
    expect(activity.getAllByRole("button", { name: /shares/i })).toHaveLength(55);
    const stack = activity.getByRole("button", { name: /Zebra 6.2.0/ });
    const bands = [...stack.querySelectorAll<HTMLElement>("span > span")];
    expect(bands.map(node => node.style.height)).toEqual(["25%", "25%", "50%"]);
    const legend = activity.getByRole("list", { name: "Proposal bar legend" });
    const swatches = [...legend.querySelectorAll("span")];
    expect(swatches).toHaveLength(4);
    expect(bands.every((node, i) => swatches[[0, 2, 3][i]].classList.contains(node.className))).toBe(true);
    expect([...view.container.querySelectorAll(".coin-panel h2")].map(h => h.textContent)).toEqual([
      "Cast volume", "Revealed shares", "Shares vs ZEC", "Decision margin", "Reveal heatmap", "Matching tallies", "Recurring amounts",
    ]);
    expect(screen.getAllByText("Awaiting final ZEC weights")).toHaveLength(3);
    expect(mocks.tally).not.toHaveBeenCalled();
    expect(view.container.textContent).not.toMatch(/Sep 17|Q3 2026 · Final|Verify totals/);
    expect(view.container.querySelectorAll(".coin-share-weight-zec[style]")).toHaveLength(0);
    fireEvent.click(activity.getByRole("button", { name: /Zebra 6.2.0/ }));
    expect(activity.getByRole("link", { name: /Zebra 6.2.0/ }).getAttribute("href")).toContain("#part-1-q1");
    const select = screen.getByRole<HTMLSelectElement>("combobox", { name: "Activity proposal" });
    expect(select.options).toHaveLength(56);
    const renewal = within(select).getByRole<HTMLOptionElement>("option", { name: /FPF Administrative/ });
    fireEvent.change(select, { target: { value: renewal.value } });
    expect(activity.getByRole("link", { name: /FPF Administrative/ }).getAttribute("href")).toContain("#part-2-q32");
    expect(activity.queryByText("Abstain", { selector: "dt" })).toBeNull();
    expect(select.value).toBe("0");
    const comparison = within(screen.getByRole("region", { name: "Shares vs ZEC" }));
    expect(comparison.getAllByRole("row")).toHaveLength(3);
    expect(comparison.getByText("7 shares")).toBeTruthy();
    fireEvent.click(activity.getByRole("button", { name: /Vizor\b.*5 shares/ }));
    expect(activity.getByRole("link", { name: /Vizor/ }).getAttribute("href")).toContain("#part-2-q1");
    expect(activity.getByText("Abstain", { selector: "dt" })).toBeTruthy();
    expect(select.value).toBe("107");
    expect(comparison.getByText("2 shares", { selector: "tr:first-child strong" })).toBeTruthy();
    act(() => vi.advanceTimersByTime(60_000));
    expect(mocks.refresh).toHaveBeenCalledOnce();
    view.rerender(await ActivityPage(params()));
    expect(select.value).toBe("107");
    expect(mocks.archived).not.toHaveBeenCalled();
  });

  it("keeps the proposal bars in a single tab stop and separates inspection from selection", async () => {
    render(await ActivityPage(params()));
    const group = screen.getByRole("group", { name: "Revealed shares per proposal" });
    const bars = within(group).getAllByRole("button");
    const selected = screen.getByRole<HTMLSelectElement>("combobox", { name: "Activity proposal" });
    const tabStops = () => bars.filter(bar => bar.tabIndex === 0);
    expect(tabStops()).toEqual([bars[0]]);
    act(() => bars[0].focus());
    fireEvent.keyDown(bars[0], { key: "ArrowRight" });
    expect(document.activeElement).toBe(bars[1]);
    fireEvent.keyDown(bars[1], { key: "ArrowLeft" });
    expect(document.activeElement).toBe(bars[0]);
    fireEvent.keyDown(bars[0], { key: "End" });
    expect(document.activeElement).toBe(bars[54]);
    expect(tabStops()).toEqual([bars[54]]);
    expect(selected.value).toBe("all");
    fireEvent.click(bars[54]);
    expect(selected.value).toBe("0");
    fireEvent.keyDown(bars[54], { key: "Home" });
    expect(document.activeElement).toBe(bars[0]);
    expect(bars[54].getAttribute("aria-pressed")).toBe("true");
    fireEvent.keyDown(bars[0], { key: "Escape" });
    expect(selected.value).toBe("all");
    expect(tabStops()).toEqual([bars[0]]);
  });

  it("keeps unavailable proposals selectable without treating them as zero activity", async () => {
    mocks.read.mockResolvedValueOnce([
      { ...snapshots[0], counts: { ...snapshots[0].counts, 1: [0, 0, 0, 0] } },
      { ...snapshots[1], status: "unavailable", counts: null, fetchedAt: null },
    ]);
    render(await ActivityPage(params()));
    const activity = within(screen.getByRole("region", { name: "Proposal activity" }));
    expect(activity.getByText(/88 shares across 23 proposals/)).toBeTruthy();
    fireEvent.click(activity.getByRole("button", { name: /Zebra 6.2.0/ }));
    expect(activity.getByText("0 shares")).toBeTruthy();
    fireEvent.click(activity.getByRole("button", { name: /Vizor · Shares unavailable/ }));
    expect(activity.getByText("Shares unavailable")).toBeTruthy();
    expect(activity.queryByText("0 shares")).toBeNull();
    expect(activity.getAllByText("—")).toHaveLength(4);
    expect(activity.getByRole("link", { name: /Vizor/ }).getAttribute("href")).toContain("#part-2-q1");
  });

  it("fills final charts only after the chain supplies weights, with no implied published outcome", async () => {
    vi.setSystemTime(new Date(ACTIVE_CYCLE.voteClose));
    const view = render(await ActivityPage(params()));
    expect(screen.getByText("Awaiting tally")).toBeTruthy();
    expect(screen.queryByText(/Complete both ballots in your wallet/)).toBeNull();
    expect(screen.getAllByText("Awaiting final ZEC weights")).toHaveLength(3);
    mocks.tally.mockResolvedValue(snapshots.map(part => ({
      ...part, weights: Object.fromEntries(Object.entries(part.counts!).map(([id, counts]) =>
        [id, counts.length === 2 ? [425000, 1000] : [420000, 0, 2000, 3000]])),
    })));
    view.rerender(await ActivityPage(params()));
    expect(screen.getByText("Chain tally")).toBeTruthy();
    expect(screen.queryByText("Awaiting final ZEC weights")).toBeNull();
    expect(view.container.textContent).not.toMatch(/Published outcome|Verify totals|Funded/);
    expect(view.container.querySelectorAll(".coin-share-weight-amount strong")).toHaveLength(55);
    fireEvent.change(screen.getByRole("combobox", { name: "Activity proposal" }), { target: { value: "0" } });
    expect(screen.getAllByText(/The FPF renewal only offers/)).toHaveLength(2);
    expect(view.container.querySelector(".coin-share-weight-amount strong")?.textContent).toBe("425,000 ZEC");
    expect(mocks.read).not.toHaveBeenCalled();
  });

  it("links a GitHub issue to its own part and question", async () => {
    mocks.proposals.mockResolvedValue({ status: "current", proposals: [
      { number: 107, title: "Vizor", requestedUsdCents: 52000000, updatedAt: Q4_ANNOUNCED_AT },
    ] });
    const view = render(await Detail({ params: Promise.resolve({ number: "107" }) }));
    expect(view.container.textContent).not.toMatch(/Part [12]\b/i);
    expect(screen.getByRole("link", { name: /Revealed shares/ }).getAttribute("href")).toContain("#part-2-q1");
    expect(screen.getByText("Lower amount")).toBeTruthy();
    cleanup();
    vi.setSystemTime(new Date(ACTIVE_CYCLE.voteClose));
    render(await Detail({ params: Promise.resolve({ number: "107" }) }));
    expect(screen.getByText("Awaiting published results")).toBeTruthy();
    expect(screen.queryByText("Ready for vote")).toBeNull();
    expect(screen.queryByText("Lower amount")).toBeNull();
    expect(mocks.read).toHaveBeenCalledOnce();
  });

  it("never starts a live read before confirmation, at close or for archived results", async () => {
    await ResultsPage(params("all"));
    await ActivityPage(params("q3-2026"));
    for (const time of [Date.parse(Q4_ANNOUNCED_AT) - 1, Date.parse(ACTIVE_CYCLE.voteClose)]) {
      vi.setSystemTime(time);
      await ResultsPage(params());
      await ActivityPage(params());
    }
    expect(mocks.archived).toHaveBeenCalledOnce();
    expect(mocks.read).not.toHaveBeenCalled();
  });

  it("opens a shared Activity URL, preserves other parameters and clears the selection", async () => {
    window.history.replaceState(null, "", "/coinholders/activity?round=q4-2026&proposal=107&src=test");
    render(await ActivityPage(params()));
    const picker = screen.getByRole<HTMLSelectElement>("combobox", { name: "Activity proposal" });
    expect(picker.value).toBe("107");
    fireEvent.change(picker, { target: { value: "0" } });
    expect(new URLSearchParams(location.search).get("proposal")).toBe("fpf");
    expect(location.search).toContain("src=test");
    fireEvent.change(picker, { target: { value: "all" } });
    expect(location.search).not.toContain("proposal=");
    act(() => window.history.replaceState(null, "", "?round=q4-2026&proposal=unknown"));
    expect(picker.value).toBe("all");
  });
});
