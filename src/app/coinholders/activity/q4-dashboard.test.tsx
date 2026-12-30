// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Q4_RESULTS_AT } from "@/lib/coinholder/cycles";
import { readQ4Activity } from "@/lib/coinholder/q4-activity";
import { Q4Dashboard } from "./q4-dashboard";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));

beforeEach(() => {
  vi.spyOn(Date, "now").mockReturnValue(Date.parse(Q4_RESULTS_AT));
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("final Q4 voting activity", () => {
  it("filters all charts together, including the renewal with only two choices", async () => {
    const data = await readQ4Activity();
    const { container } = render(<Q4Dashboard data={data} navigation={null} />);
    expect(screen.getByText("Finalized")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Verify results" }).getAttribute("href")).toBe("/coinholders/verify?round=q4-2026");
    expect(container.querySelectorAll(".coin-panel h2")).toHaveLength(7);
    expect(container.querySelectorAll(".coin-margin-list li")).toHaveLength(55);
    expect(container.querySelectorAll(".coin-margin-outcome--approved")).toHaveLength(11);
    expect(container.textContent).not.toMatch(/Checks every minute|Awaiting|Voting open|Chain tally|unavailable/i);
    const select = screen.getByRole("combobox", { name: "Activity proposal" });
    fireEvent.change(select, { target: { value: "107" } });
    expect(screen.getByRole("link", { name: "Verify this proposal" }).getAttribute("href")).toBe("/coinholders/verify/q4-2026/107");
    expect(container.querySelectorAll(".coin-share-weight-amount strong")).toHaveLength(4);
    expect(container.querySelector(".coin-share-weight-amount strong")?.textContent).toBe("1,623,925 ZEC");
    fireEvent.change(select, { target: { value: "0" } });
    expect(screen.getByRole("link", { name: "Verify this proposal" }).getAttribute("href")).toBe("/coinholders/verify/q4-2026/fpf");
    expect(screen.getByRole("link", { name: "Open application" }).getAttribute("href")).toBe("/coinholders/proposals/fpf");
    expect(container.querySelectorAll(".coin-share-weight-amount strong")).toHaveLength(2);
    expect(container.querySelectorAll(".coin-panel h2")).toHaveLength(5);
    const reveals = within(screen.getByRole("region", { name: "Revealed shares" }));
    expect(reveals.getByRole("list", { name: "Share options" }).children).toHaveLength(2);
    expect(reveals.getAllByText("6,277").length).toBeGreaterThan(0);
    fireEvent.change(select, { target: { value: "all" } });
    expect(container.querySelectorAll(".coin-panel h2")).toHaveLength(7);
    expect(fetch).not.toHaveBeenCalled();
  });
});
