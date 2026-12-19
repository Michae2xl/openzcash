// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACTIVE_CYCLE, Q4_ANNOUNCED_AT } from "@/lib/coinholder/cycles";
import { Q4_PARTS, Q4_QUESTIONS, type Q4LivePart } from "@/lib/coinholder/q4-live";
import ResultsPage from "./results/page";
import results from "./result-bar.module.css";
import { VoteDistribution, voteOptions } from "./result-bar";
import ActivityPage from "./activity/page";
import Detail from "./proposals/[number]/page";

const mocks = vi.hoisted(() => ({ push: vi.fn(), read: vi.fn(), casts: vi.fn(), tally: vi.fn(), archived: vi.fn(), refresh: vi.fn(), proposals: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/coinholder/q4-casts", () => ({ readQ4Casts: mocks.casts }));
vi.mock("@/lib/coinholder/q4-tally", () => ({ readQ4Tally: mocks.tally }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mocks.refresh, push: mocks.push }), notFound: vi.fn(),
  redirect: (href: string) => { throw new Error("redirect " + href); },
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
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
    const swatches = [...key.querySelectorAll("li [aria-hidden]")];
    const segments = [...trigger.querySelectorAll<HTMLElement>(`.${results.track} > span`)];
    expect(segments.map(el => el.style.width)).toEqual(["25%", "25%", "50%"]);
    expect(segments.map(el => el.textContent)).toEqual(["25.0%", "25.0%", "50.0%"]);
    expect(segments.every((el, i) => swatches[[0, 2, 3][i]].classList.contains(el.className))).toBe(true);
    fireEvent.pointerEnter(trigger, { pointerType: "mouse" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(trigger.querySelector("[title]")).toBeNull();
    fireEvent.pointerLeave(trigger);
    act(() => trigger.focus());
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(trigger);
    fireEvent.pointerLeave(trigger);
    expect(document.getElementById(trigger.getAttribute("aria-controls")!)?.querySelectorAll("dt")).toHaveLength(4);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(trigger);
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
    expect(screen.getByRole("list", { name: "Vote bar legend" })).toBe(key);
  });

  it("keeps Q3 final weights, the corrected result and both percentage bases accessible", async () => {
    render(await ResultsPage(params("q3-2026")));
    expect(screen.getByRole("list", { name: "Vote bar legend" }).children).toHaveLength(4);
    expect(screen.getAllByRole("button", { name: /vote breakdown/ })).toHaveLength(37);
    expect(document.querySelectorAll('a[href="/coinholders/verify/q3-2026/55"]')).toHaveLength(1);
    expect(screen.getByText("Result corrected.")).toBeTruthy();
    const bar = screen.getByRole("button", { name: /Connaugh Zcash Videos.*2,179,248.125 ZEC/ });
    fireEvent.pointerEnter(bar, { pointerType: "mouse" });
    expect(bar.getAttribute("aria-expanded")).toBe("false");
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
    expect(breakdown("#part-1-q1").getAttribute("aria-label")).toContain("4 shares");
    expect(breakdown("#part-2-q1").getAttribute("aria-label")).toContain("5 shares");
    expect(document.querySelectorAll("#part-2-q32 dt")).toHaveLength(2);
    expect(view.container.textContent).not.toMatch(/% accept|ZEC for or against|Funded|results check out/);
    const sort = screen.getByRole<HTMLSelectElement>("combobox", { name: /sort/i });
    expect(sort.selectedOptions[0].textContent).toBe("Most shares");
    expect(rows().slice(0, 4).map(row => row.id)).toEqual(["part-2-q32", "part-2-q1", "part-2-q2", "part-2-q3"]);
    fireEvent.change(sort, { target: { value: "amount" } });
    expect(rows().slice(0, 4).map((row) => row.id)).toEqual(["part-1-q16", "part-1-q17", "part-2-q29", "part-2-q1"]);
    fireEvent.change(sort, { target: { value: "name" } });
    expect(rows()[0].textContent).toContain("Any Wallet Kit");
    fireEvent.change(sort, { target: { value: "ballot" } });
    expect(rows()[0].id).toBe("part-1-q1");
    expect(rows()[23].id).toBe("part-2-q1");
    fireEvent.click(screen.getByRole("button", { name: "Shares" }));
    expect(rows()[0].id).toBe("part-2-q32");
    expect(sort.selectedOptions[0].textContent).toBe("Most shares");
  });

  it("ranks by Accept or Reject share, then total shares, then proposal number, in both views with filters", async () => {
    // Issues: q1 #93, q2 #111, q3 #106, q4 #84, q5 #83, FPF has none. Ballot order is not issue order.
    const wallets = { category: "Wallets", summary: "Self-custody wallet" };
    mocks.read.mockResolvedValue([{ ...snapshots[0],
      counts: { ...snapshots[0].counts, 1: [6, 2, 0, 2], 2: [3, 1, 0, 0], 3: [3, 3, 0, 0], 4: [1, 1, 0, 0], 5: [1, 1, 0, 0], 6: [0, 0, 0, 0] },
      details: { 1: wallets, 2: wallets, 4: wallets },
    }, { ...snapshots[1], counts: { ...snapshots[1].counts, 32: [4, 4] } }]);
    render(await ResultsPage(params()));
    const sort = screen.getByRole<HTMLSelectElement>("combobox", { name: /sort/i });
    expect([...sort.options].map(option => option.textContent)).toEqual([
      "Most shares", "Most accepted", "Most rejected", "Requested amount", "Name", "Ballot order",
    ]);
    const ids = () => [...document.querySelectorAll("li[id^='part-']")].map(row => row.id);

    fireEvent.change(sort, { target: { value: "accepted" } });
    expect(ids().slice(0, 6)).toEqual(["part-1-q2", "part-1-q1", "part-2-q32", "part-1-q3", "part-1-q5", "part-1-q4"]);
    expect(ids().at(-1)).toBe("part-1-q6");
    fireEvent.change(sort, { target: { value: "rejected" } });
    expect(ids().slice(0, 6)).toEqual(["part-2-q32", "part-1-q3", "part-1-q5", "part-1-q4", "part-1-q2", "part-1-q1"]);
    expect(ids().at(-1)).toBe("part-1-q6");

    fireEvent.click(screen.getByRole("button", { name: "Compare" }));
    expect(ids().slice(0, 4)).toEqual(["part-2-q32", "part-1-q3", "part-1-q5", "part-1-q4"]);
    fireEvent.change(sort, { target: { value: "accepted" } });
    expect(ids().slice(0, 2)).toEqual(["part-1-q2", "part-1-q1"]);
    expect([...document.querySelectorAll(`#part-1-q2 .${results.chip}`)].map(chip => chip.textContent))
      .toEqual(["75.0%", "25.0%", "0.0%", "0.0%"]);

    fireEvent.change(screen.getByRole("combobox", { name: /category/i }), { target: { value: "Wallets" } });
    expect(ids()).toEqual(["part-1-q2", "part-1-q1", "part-1-q4"]);
    fireEvent.change(sort, { target: { value: "rejected" } });
    expect(ids()).toEqual(["part-1-q4", "part-1-q2", "part-1-q1"]);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "julian" } });
    expect(ids()).toEqual(["part-1-q2", "part-1-q1"]);
    fireEvent.change(sort, { target: { value: "accepted" } });
    fireEvent.click(screen.getByRole("button", { name: "Bars" }));
    expect(ids()).toEqual(["part-1-q2", "part-1-q1"]);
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
    expect(percentages("#part-1-q3")).toEqual([">99.9%", "<0.1%", "0.0%", "0.0%"]);
    expect(percentages("#part-2-q32")).toEqual(["70.0%", "30.0%"]);
    expect(document.querySelector("#part-2-q32 a")?.getAttribute("href")).toBe("/coinholders/proposals/fpf");
  });

  it("keeps both 6.3% labels in their own segments without a second legend", async () => {
    vi.stubGlobal("ResizeObserver", class {
      constructor(private notify: (entries: { contentRect: { width: number } }[]) => void) {}
      observe() { this.notify([{ contentRect: { width: 650 } }]); }
      disconnect() {}
    });
    mocks.read.mockResolvedValueOnce([{ ...snapshots[0], counts: { ...snapshots[0].counts,
      1: [8, 1, 1, 6],
    } }, snapshots[1]]);
    render(await ResultsPage(params()));
    const bar = breakdown("#part-1-q1");
    const track = bar.querySelector(`.${results.track}`)!;
    const segments = [...track.querySelectorAll<HTMLElement>(":scope > span")];
    expect(segments.map(el => el.style.width)).toEqual(["50%", "6.25%", "6.25%", "37.5%"]);
    expect(segments.map(el => el.textContent)).toEqual(["50.0%", "6.3%", "6.3%", "37.5%"]);
    expect(segments.map(el => el.querySelector("b")?.hasAttribute("data-short"))).toEqual([false, true, true, false]);
    expect(track.parentElement?.childElementCount).toBe(1);
  });

  it.each([
    [[13, 4, 1, 9], "3.7%"],
    [[14, 4, 1, 7], "3.8%"],
    [[12, 4, 1, 8], "4.0%"],
    [[14, 4, 1, 6], "4.0%"],
    [[1, 7, 0, 15], "4.3%"],
    [[10, 1, 2, 9], "4.5%"],
    [[13, 4, 1, 6], "4.2%"],
    [[8, 1, 2, 9], "5.0%"],
  ] as const)("keeps small percentages in a single row of colored cells after a refresh %j", (values, percent) => {
    const { container, rerender } = render(<VoteDistribution values={[1, 0, 0, 0]} options={voteOptions} unit="shares" />);
    rerender(<VoteDistribution values={[...values]} options={voteOptions} unit="shares" />);
    const track = container.querySelector(`.${results.track}`)!;
    expect(container.querySelectorAll(`.${results.track}`)).toHaveLength(1);
    expect(track.parentElement!.childElementCount).toBe(1);
    expect(track.hasAttribute("data-tight")).toBe(false);
    const positive = values.filter(n => n > 0);
    const total = positive.reduce<number>((a, b) => a + b, 0);
    expect(track.children).toHaveLength(positive.length);
    expect(screen.getByText(percent).parentElement?.parentElement).toBe(track);
    positive.forEach((n, i) => {
      const cell = track.children[i] as HTMLElement;
      expect(cell.childElementCount).toBe(1);
      expect(cell.querySelector("b")?.textContent).toBe((100 * n / total).toFixed(1) + "%");
      expect(parseFloat(cell.style.width)).toBeCloseTo(100 * n / total);
    });
  });

  it("keeps even subpixel votes proportional and readable by tapping the bar", async () => {
    mocks.read.mockResolvedValueOnce([{ ...snapshots[0], counts: { ...snapshots[0].counts,
      1: [10000, 0, 1, 0],
    } }, snapshots[1]]);
    render(await ResultsPage(params()));
    const bar = breakdown("#part-1-q1");
    const segments = bar.querySelectorAll<HTMLElement>(`.${results.track} > span`);
    expect(segments).toHaveLength(2);
    expect(parseFloat(segments[1].style.width)).toBeCloseTo(100 / 10001, 8);
    expect(segments[1].textContent).toBe("<0.1%");
    fireEvent.click(bar);
    expect([...document.querySelectorAll("#part-1-q1 dd small")].map(el => el.textContent)).toEqual([">99.9%", "0.0%", "<0.1%", "0.0%"]);
  });

  it("keeps the selected breakdown current across refresh and dismisses it on filtering", async () => {
    const view = render(await ResultsPage(params()));
    const trigger = breakdown("#part-2-q1");
    fireEvent.click(trigger);
    mocks.read.mockResolvedValueOnce([snapshots[0], { ...snapshots[1], counts: {
      ...snapshots[1].counts, 1: [3, 1, 0, 0],
    } }]);
    view.rerender(await ResultsPage(params()));
    expect(trigger.getAttribute("aria-label")).toContain("4 shares");
    expect(document.querySelector("#part-2-q1 dd small")?.textContent).toBe("75.0%");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "#126" } });
    expect(document.querySelector("#part-2-q1")).toBeNull();
    expect(screen.queryByLabelText("Revealed shares by option")).toBeNull();
  });

  it("keeps one sorted grid in both views, with option percentages, counts and the two-option FPF exception", async () => {
    render(await ResultsPage(params()));
    const proposals = screen.getByRole("list", { name: "Proposals" });
    const sort = screen.getByRole<HTMLSelectElement>("combobox", { name: /Sort/ });
    fireEvent.change(sort, { target: { value: "amount" } });
    fireEvent.click(screen.getByRole("button", { name: "Compare" }));
    expect(screen.getByRole("list", { name: "Proposals" })).toBe(proposals);
    expect(proposals.children).toHaveLength(55);
    expect(proposals.firstElementChild?.id).toBe("part-1-q16");
    expect(sort.value).toBe("amount");
    const values = (id: string, key: string) =>
      [...proposals.querySelectorAll(`#${id} .${key}`)].map(cell => cell.textContent);
    expect(values("part-1-q1", results.chip)).toEqual(["25.0%", "0.0%", "25.0%", "50.0%"]);
    expect(values("part-1-q1", results.raw)).toEqual(["1", "0", "1", "2"]);
    expect(values("part-2-q32", results.chip)).toEqual(["70.0%", "30.0%"]);
    expect(values("part-2-q32", results.raw)).toEqual(["7", "3"]);
    expect(within(document.getElementById("part-2-q32")!).getAllByText("N/A")).toHaveLength(2);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "#107" } });
    expect(proposals.children).toHaveLength(1);
    expect(within(proposals).getByRole("link").getAttribute("href")).toBe("/coinholders/proposals/107");
    fireEvent.click(screen.getByRole("button", { name: "Bars" }));
    expect(screen.getByText("1 of 55 proposals")).toBeTruthy();
    expect(sort.value).toBe("amount");
    expect(breakdown("#part-2-q1")).toBeTruthy();
  });

  it("sorts by revealed volume, filters ballot categories and keeps a summary open through refresh", async () => {
    mocks.read.mockResolvedValue([snapshots[0], { ...snapshots[1], details: {
      1: { category: "Wallets", summary: "Self-custody wallet" },
      32: { category: "Administration", summary: "Administration request" },
    } }]);
    const view = render(await ResultsPage(params()));
    expect(document.querySelector("li[id^='part-']")?.id).toBe("part-2-q32");
    fireEvent.change(screen.getByRole("combobox", { name: /category/i }), { target: { value: "Wallets" } });
    expect(screen.getByText("1 of 55 proposals")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Ballot summary/ })).toBeNull();
    const toggle = breakdown("#part-2-q1");
    fireEvent.click(toggle);
    view.rerender(await ResultsPage(params()));
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(document.getElementById(toggle.getAttribute("aria-controls")!)?.textContent).toContain("Self-custody wallet");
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

  it("opens the canonical proposal from the round picker and steps across the ballot boundary", async () => {
    render(await ActivityPage(params()));
    const picker = screen.getByRole<HTMLSelectElement>("combobox", { name: "Activity proposal" });
    expect(screen.getByText(/Select a proposal above/)).toBeTruthy();
    for (const slug of ["85", "107", "126", "fpf"]) {
      fireEvent.change(picker, { target: { value: slug === "fpf" ? "0" : slug } });
      expect(mocks.push).toHaveBeenLastCalledWith("/coinholders/proposals/" + slug);
    }
    cleanup();
    render(await Detail({ params: Promise.resolve({ number: "85" }) }));
    expect(screen.getByRole("link", { name: /Next proposal/ }).getAttribute("href")).toBe("/coinholders/proposals/107");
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

  it("keeps the title as the only proposal link across both views, including grants and FPF", async () => {
    render(await ResultsPage(params()));
    const proposals = screen.getByRole("list", { name: "Proposals" });
    for (const mode of ["Bars", "Compare"]) {
      fireEvent.click(screen.getByRole("button", { name: mode }));
      expect(proposals.querySelectorAll("a")).toHaveLength(Q4_QUESTIONS.length);
      for (const q of Q4_QUESTIONS) {
        const title = proposals.querySelector(`#part-${q.part}-q${q.id} a`);
        expect(title?.textContent).toBe(q.title);
        expect(title?.getAttribute("href")).toBe(`/coinholders/proposals/${q.issue ?? "fpf"}`);
      }
      expect(proposals.textContent).not.toContain("Activity →");
    }
  });

  it("matches #numbers exactly and keeps each title linked to the filtered proposal", async () => {
    render(await ResultsPage(params()));
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "#10" } });
    expect(screen.getByText("No proposals match this search.")).toBeTruthy();
    fireEvent.change(search, { target: { value: "10" } });
    expect(screen.getByRole("link", { name: "Vizor" }).getAttribute("href")).toBe("/coinholders/proposals/107");
    fireEvent.change(search, { target: { value: "#126" } });
    const proposals = screen.getByRole("list", { name: "Proposals" });
    expect(proposals.children).toHaveLength(1);
    expect(within(proposals).getByRole("link", { name: /ZODL Q3/ }).getAttribute("href")).toBe("/coinholders/proposals/126");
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
    fireEvent.click(screen.getByRole("button", { name: "Compare" }));
    expect(document.querySelector("#part-1-q1")?.textContent).toContain("Stale");
    expect(document.querySelectorAll("#part-2-q1 [aria-label='Unavailable']")).toHaveLength(4);
    expect(document.querySelectorAll("#part-2-q32 [aria-label='Unavailable']")).toHaveLength(2);
    expect(within(document.getElementById("part-2-q32")!).getAllByText("N/A")).toHaveLength(2);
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
    expect(mocks.push).toHaveBeenLastCalledWith("/coinholders/proposals/93");
    const select = screen.getByRole<HTMLSelectElement>("combobox", { name: "Activity proposal" });
    expect(select.options).toHaveLength(56);
    fireEvent.click(activity.getByRole("button", { name: /FPF Administrative/ }));
    expect(mocks.push).toHaveBeenLastCalledWith("/coinholders/proposals/fpf");
    fireEvent.click(activity.getByRole("button", { name: /Vizor.*5 shares/ }));
    expect(mocks.push).toHaveBeenLastCalledWith("/coinholders/proposals/107");
    act(() => vi.advanceTimersByTime(60_000));
    expect(mocks.refresh).toHaveBeenCalledOnce();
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
    expect(mocks.push).toHaveBeenCalledWith("/coinholders/proposals/fpf");
    fireEvent.keyDown(bars[54], { key: "Home" });
    expect(document.activeElement).toBe(bars[0]);
    expect(mocks.push).toHaveBeenCalledOnce();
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
    fireEvent.click(activity.getByRole("button", { name: /Zebra 6.2.0.*0 shares/ }));
    expect(mocks.push).toHaveBeenLastCalledWith("/coinholders/proposals/93");
    fireEvent.click(activity.getByRole("button", { name: /Vizor · Shares unavailable/ }));
    expect(mocks.push).toHaveBeenLastCalledWith("/coinholders/proposals/107");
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
    expect(mocks.push).toHaveBeenLastCalledWith("/coinholders/proposals/fpf");
    cleanup();
    const detail = render(await Detail({ params: Promise.resolve({ number: "fpf" }) }));
    expect(detail.container.querySelector(".coin-share-weight-amount strong")?.textContent).toBe("425,000 ZEC");
    expect(screen.queryByRole("region", { name: "Matching tallies" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Recurring amounts" })).toBeNull();
    expect(mocks.read).not.toHaveBeenCalled();
  });

  it("links a GitHub issue to its own part and question", async () => {
    mocks.proposals.mockResolvedValue({ status: "current", proposals: [
      { number: 107, title: "Vizor", requestedUsdCents: 52000000, updatedAt: Q4_ANNOUNCED_AT },
    ] });
    const view = render(await Detail({ params: Promise.resolve({ number: "107" }) }));
    expect(view.container.textContent).not.toMatch(/Part [12]\b/i);
    expect(screen.getByRole("link", { name: /Revealed shares/ }).getAttribute("href")).toContain("#part-2-q1");
    expect(screen.getByText("Lower amount", { selector: "dt" })).toBeTruthy();
    cleanup();
    vi.setSystemTime(new Date(ACTIVE_CYCLE.voteClose));
    render(await Detail({ params: Promise.resolve({ number: "107" }) }));
    expect(screen.getByText("Awaiting published results")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Revealed shares in results/ })).toBeNull();
    expect(screen.queryByText("Ready for vote")).toBeNull();
    expect(screen.getByText("Lower amount", { selector: "dt" })).toBeTruthy();
    expect(mocks.tally).toHaveBeenCalledOnce();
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

  it("redirects only known live proposal links, preserving other parameters", async () => {
    const page = (proposal: string, round?: string) => ActivityPage({
      searchParams: Promise.resolve({ round, proposal, src: ["first", "second"] }),
    });
    await expect(page("126", "Q4-2026")).rejects.toThrow("redirect /coinholders/proposals/126?src=first&src=second");
    await expect(page("FPF")).rejects.toThrow("redirect /coinholders/proposals/fpf");
    expect(mocks.read).not.toHaveBeenCalled();
    await page("126", "q3-2026");
    expect(mocks.archived).toHaveBeenCalledOnce();
    await page("unknown", "q4-2026");
    expect(mocks.read).toHaveBeenCalledOnce();
    vi.setSystemTime(new Date(Date.parse(Q4_ANNOUNCED_AT) - 1));
    await page("126", "q4-2026");
    expect(mocks.read).toHaveBeenCalledOnce();
  });

  it("combines the application, live breakdown and scoped history for #126 with one refresh", async () => {
    mocks.proposals.mockResolvedValue({ status: "current", proposals: [
      { number: 126, body: "ZODL application text", requestedUsdCents: 95000000, updatedAt: Q4_ANNOUNCED_AT },
    ] });
    mocks.read.mockResolvedValueOnce([{ ...snapshots[0], counts: { ...snapshots[0].counts, 16: [7, 0, 0, 3] } }, snapshots[1]]);
    const view = render(await Detail({ params: Promise.resolve({ number: "126" }) }));
    expect(screen.getByText("ZODL application text")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("ZODL");
    expect(screen.getByRole("region", { name: "Voting activity" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Activity/ })).toBeNull();
    expect(screen.getByText("10 shares")).toBeTruthy();
    expect(screen.getByText("70.0%", { selector: "b" })).toBeTruthy();
    expect([...view.container.querySelectorAll(".coin-panel h2")].map(h => h.textContent)).toEqual([
      "Cast volume", "Revealed shares", "Reveal heatmap",
    ]);
    expect(screen.queryByRole("combobox", { name: "Activity proposal" })).toBeNull();
    expect(mocks.read).toHaveBeenCalledOnce();
    expect(mocks.casts).toHaveBeenCalledOnce();
    act(() => vi.advanceTimersByTime(60_000));
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });
});
