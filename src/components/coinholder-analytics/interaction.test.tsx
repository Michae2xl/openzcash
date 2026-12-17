// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { CoinholderActivitySeries } from "@/lib/coinholder/analytics/model";
import { CoinholderCastVolume } from "./coinholder-activity";
import { CoinholderRevealsChart } from "./coinholder-reveals-chart";
import { CoinholderShareWeightChart } from "./coinholder-share-weight-chart";

afterEach(cleanup);

const opening: CoinholderActivitySeries = {
  schemaVersion: 1, roundId: "q4-2026", chainId: "zvote-1", fetchedAt: "2026-12-17T21:03:28.000Z",
  sourceUrls: [], unit: "Encrypted vote commitments", complete: true,
  coverage: { fromHeight: 1, toHeight: 2, firstAt: "2026-12-17T19:30:00.000Z", lastAt: "2026-12-17T21:01:00.000Z" },
  totals: { transactions: 2, castMessages: 3 },
  hours: [{ at: "2026-12-17T19:00:00.000Z", count: 1, cumulative: 1 }, { at: "2026-12-17T21:00:00.000Z", count: 2, cumulative: 3 }],
  minutes: [{ at: "2026-12-17T19:30:00.000Z", count: 1, cumulative: 1 }, { at: "2026-12-17T21:01:00.000Z", count: 2, cumulative: 3 }],
  proposals: [],
};

const proposals = [
  { title: "Grant A", ballot: 7, counts: [0, 0, 0, 0], githubUrl: "/7" },
  { title: "Grant B", ballot: 8, counts: [0, 2, 0, 0], githubUrl: "/8" },
  { title: "Grant C", ballot: 9, counts: null, githubUrl: "/9" },
  { title: "Renewal", ballot: 0, twoOptions: true, counts: [0, 0], githubUrl: "/fpf" },
];

function Comparison() {
  const [selected, setSelected] = useState<number | null>(null);
  return <CoinholderShareWeightChart proposals={proposals} history={null} selectedBallot={selected} onSelectBallot={setSelected} />;
}

describe("Coinholder chart interaction", () => {
  it("starts with hours only on the opening day and keeps the user's own interval", () => {
    const view = render(<CoinholderCastVolume activity={opening} selectedBallot={null} live />);
    const pressed = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-pressed");
    expect(pressed("Hourly")).toBe("true");
    expect([...view.container.querySelectorAll(".coin-axis-x")].map(el => el.textContent)).toEqual(["19:00", "20:00", "21:00"]);
    expect(view.container.querySelector("figcaption")?.textContent).toContain("Dec 17");
    expect(view.container.querySelector(".coin-axis-x-detail")).toBeNull();
    const target = screen.getByRole("slider");
    expect(target.getAttribute("aria-valuetext")).toContain("21:00–21:03 UTC");
    fireEvent.click(screen.getByRole("button", { name: "Daily" }));
    view.rerender(<CoinholderCastVolume activity={{ ...opening }} selectedBallot={null} live />);
    expect(pressed("Daily")).toBe("true");
    view.unmount();
    const archived = render(<CoinholderCastVolume activity={opening} selectedBallot={null} />);
    expect(pressed("Daily")).toBe("true");
    archived.rerender(<CoinholderCastVolume activity={{ ...opening, fetchedAt: "2026-12-18T01:00:00.000Z" }} selectedBallot={null} live />);
    expect(pressed("Daily")).toBe("true");
  });

  it("keeps dates alongside the hour when a chart crosses UTC midnight", () => {
    const nextDay = "2026-12-18T01:00:00.000Z";
    const series = { ...opening, fetchedAt: nextDay, coverage: { ...opening.coverage, lastAt: nextDay } };
    const view = render(<CoinholderCastVolume activity={series} selectedBallot={null} live />);
    fireEvent.click(screen.getByRole("button", { name: "Hourly" }));
    const ticks = view.container.querySelectorAll(".coin-axis-x");
    expect(ticks[0]?.textContent).toContain("Dec 17");
    expect(ticks[ticks.length - 1]?.textContent).toContain("Dec 18");
    expect(ticks[ticks.length - 1]?.querySelector(".coin-axis-x-detail")?.textContent).toBe("01:00");
  });

  it("keeps keyboard inspection in place across a new minute and cleans up tooltip references", () => {
    const view = render(<CoinholderCastVolume activity={opening} selectedBallot={null} live />);
    fireEvent.click(screen.getByRole("button", { name: "Per minute" }));
    const slider = screen.getByRole("slider");
    act(() => slider.focus());
    fireEvent.keyDown(slider, { key: "End" });
    expect(screen.getByRole("tooltip").textContent).toContain("21:03:28");
    expect(slider.getAttribute("aria-describedby")).toContain(screen.getByRole("tooltip").id);
    view.rerender(<CoinholderCastVolume activity={{ ...opening, fetchedAt: "2026-12-17T21:04:28.000Z" }} selectedBallot={null} live />);
    expect(document.activeElement).toBe(slider);
    expect(slider.getAttribute("aria-valuenow")).toBe("4");
    expect(slider.getAttribute("aria-valuemax")).toBe("5");
    fireEvent.keyDown(slider, { key: "ArrowDown" });
    expect(slider.getAttribute("aria-valuenow")).toBe("3");
    fireEvent.keyDown(slider, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();
    expect(slider.getAttribute("aria-describedby")).not.toContain("tooltip");
  });

  it("separates only nonempty bands and preserves very small shares in daily charts", () => {
    const counts = { accept: 999, reject: 0, lower: 1, abstain: 0 };
    const days = [{ at: "2026-12-17T00:00:00.000Z", until: opening.fetchedAt, counts, cumulative: counts, total: 1000, cumulativeTotal: 1000 }];
    const view = render(<CoinholderRevealsChart history={{ days, proposals: [] }} selectedBallot={null} />);
    const seam = view.container.querySelectorAll(".coin-reveal-divider");
    expect(seam).toHaveLength(1);
    const lower = view.container.querySelector(".coin-reveal-lower.coin-reveal-bar");
    const height = Number(lower?.getAttribute("height"));
    expect(height).toBeGreaterThan(0);
    expect(Number(seam[0].getAttribute("height"))).toBeCloseTo(height / 5);
  });

  it("allows dismissing a hovered tooltip without focus and keeps the FPF legend at two options", () => {
    const counts = { accept: 2, reject: 1, abstain: 0, lower: 0 };
    const days = [{ at: "2026-12-17T00:00:00.000Z", until: opening.fetchedAt, counts, cumulative: counts, total: 3, cumulativeTotal: 3 }];
    render(<CoinholderRevealsChart history={{ days, proposals: [{ id: 0, days }] }} selectedBallot={0} twoOptions />);
    screen.getByRole("group", { name: "Interactive revealed-share chart" }).getBoundingClientRect = () => new DOMRect(0, 0, 872, 252);
    const slider = screen.getByRole("slider");
    fireEvent.pointerMove(slider, { clientX: 210, pointerType: "mouse" });
    expect(screen.getByRole("tooltip").textContent).toContain("2 shares");
    expect(screen.getByRole("tooltip").textContent).not.toContain("Abstain");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("distinguishes zero total, zero share of a non-empty total, and missing counts", () => {
    render(<Comparison />);
    const [, empty, zero, absent] = screen.getAllByRole("row");
    expect(empty.textContent).toContain("0 shares");
    expect(empty.textContent).not.toMatch(/Unavailable|0\.00%/);
    expect(zero.textContent).toContain("0.00%");
    expect(absent.textContent).toContain("Unavailable");
    expect(absent.textContent).not.toContain("0 shares");
  });

  it("provides one proposal tab stop and restores focus after viewing the renewal", () => {
    render(<Comparison />);
    const buttons = () => within(screen.getByRole("table")).getAllByRole("button");
    expect(buttons().filter(button => button.tabIndex === 0)).toHaveLength(1);
    fireEvent.keyDown(buttons()[0], { key: "End" });
    expect(document.activeElement).toBe(buttons()[3]);
    fireEvent.click(buttons()[3]);
    const reset = screen.getByRole("button", { name: "All proposals" });
    expect(document.activeElement).toBe(reset);
    expect(screen.getAllByRole("row")).toHaveLength(3);
    fireEvent.keyDown(reset, { key: "Escape" });
    expect(document.activeElement).toBe(buttons()[3]);
    fireEvent.click(screen.getByRole("button", { name: "Lower amount" }));
    expect(buttons()).toHaveLength(3);
    expect(buttons()[0].tabIndex).toBe(0);
  });
});
