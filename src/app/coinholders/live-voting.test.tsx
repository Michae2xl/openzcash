// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACTIVE_CYCLE, Q4_ANNOUNCED_AT } from "@/lib/coinholder/cycles";
import { Q4_PARTS, Q4_QUESTIONS, type Q4LivePart } from "@/lib/coinholder/q4-live";
import ResultsPage from "./results/page";
import ActivityPage from "./activity/page";
import Detail from "./proposals/[number]/page";

const mocks = vi.hoisted(() => ({ read: vi.fn(), archived: vi.fn(), refresh: vi.fn(), proposals: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }), notFound: vi.fn() }));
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
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.useFakeTimers();
  vi.setSystemTime(new Date(Q4_ANNOUNCED_AT));
  mocks.read.mockResolvedValue(snapshots);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Q4 public shares", () => {
  it("pins both ballots, keeps their IDs separate and refreshes without resetting a search", async () => {
    expect(Q4_PARTS.map((p) => p.questions.reduce((sum, q) => sum + q.usd, 0))).toEqual([3451100, 2416255]);
    expect(new Set(Q4_QUESTIONS.map((q) => q.issue)).size).toBe(55);
    const view = render(await ResultsPage(params()));
    expect(screen.getAllByRole("listitem").filter((li) => li.id.startsWith("part-"))).toHaveLength(55);
    expect(screen.getByText("$5,867,355")).toBeTruthy();
    expect(document.querySelector("#part-1-q1 dd")?.textContent).toBe("1");
    expect(document.querySelector("#part-2-q1 dd")?.textContent).toBe("2");
    expect(document.querySelectorAll("#part-2-q32 dt")).toHaveLength(2);
    expect(view.container.textContent).not.toMatch(/% accept|ZEC for or against|Funded|results check out/);
    fireEvent.click(screen.getByRole("button", { name: /Part 2/ }));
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

  it("distinguishes known zeroes, stale shares and missing sources", async () => {
    mocks.read.mockResolvedValueOnce([{ ...snapshots[0], status: "stale" },
      { ...snapshots[1], status: "unavailable", fetchedAt: null, counts: null }]);
    render(await ResultsPage(params()));
    const rows = (id: string) => [...document.querySelectorAll(id + " dd")].map((el) => el.textContent);
    expect(rows("#part-1-q1")).toEqual(["1", "0", "1", "2"]);
    expect(rows("#part-2-q1")).toEqual(["—", "—", "—", "—"]);
    expect(screen.getByText(/Stale · last checked/)).toBeTruthy();
  });

  it("lets readers inspect either ballot and the two-option administration question", async () => {
    render(await ActivityPage(params("Q4-2026")));
    const part = within(screen.getByRole("region", { name: "Part 2 activity" }));
    fireEvent.change(part.getByRole("combobox"), { target: { value: "32" } });
    expect(part.getByRole("link", { name: /Q32/ }).getAttribute("href")).toContain("#part-2-q32");
    expect(part.queryByText("Abstain")).toBeNull();
    fireEvent.click(part.getByRole("button", { name: /Q1 · Vizor/ }));
    expect(part.getByText("Abstain")).toBeTruthy();
    expect(mocks.archived).not.toHaveBeenCalled();
  });

  it("links a GitHub issue to its own part and question", async () => {
    mocks.proposals.mockResolvedValue({ status: "current", proposals: [
      { number: 107, title: "Vizor", requestedUsdCents: 52000000, updatedAt: Q4_ANNOUNCED_AT },
    ] });
    render(await Detail({ params: Promise.resolve({ number: "107" }) }));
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
});
