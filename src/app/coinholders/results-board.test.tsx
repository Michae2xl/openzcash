// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { castZec } from "@/lib/coinholder/derive";
import { ROUNDS } from "@/lib/coinholder/rounds";
import { sharePercent } from "./result-bar";
import results from "./result-bar.module.css";
import { ResultsBoard } from "./results-board";

const q3 = ROUNDS.find(round => round.id === "q3-2026")!;
const show = (round = q3) =>
  render(<ResultsBoard roundId={round.id} proposals={round.proposals} ballot={round.ballot} />);
const titles = () => Array.from(screen.getByRole("list", { name: "Proposals" })
  .querySelectorAll('a[href^="/coinholders/verify/"]'), link => link.textContent);
const pick = (name: string, value: string) =>
  fireEvent.change(screen.getByRole("combobox", { name }), { target: { value } });

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Final Coinholder results", () => {
  it("keeps both Q4 question ones distinct and shows the two-choice renewal correctly", () => {
    const round = ROUNDS.find(r => r.id === "q4-2026")!;
    const { container } = show(round);
    pick("Sort by", "ballot");
    expect(titles()).toEqual(round.proposals.map(p => p.title));
    expect(container.querySelector("#part-1-q1 a")?.getAttribute("href")).toBe("/coinholders/verify/q4-2026/93");
    expect(container.querySelector("#part-2-q1 a")?.getAttribute("href")).toBe("/coinholders/verify/q4-2026/107");
    pick("Filter by outcome", "funded");
    expect(titles()).toHaveLength(11);
    fireEvent.click(screen.getByRole("button", { name: "Compare" }));
    expect(container.querySelectorAll("#part-2-q32 abbr")).toHaveLength(2);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "#105" } });
    expect(titles()).toEqual(["ShieldedScan"]);
  });

  it("sorts by all ZEC cast across outcomes and keeps each sort when changing views", () => {
    show();
    expect(screen.getByRole("option", { name: "Most ZEC", selected: true })).toBeTruthy();
    const byCast = [...q3.proposals].sort((a, b) => castZec(b.tally!) - castZec(a.tally!));
    expect(titles()).toEqual(byCast.map(p => p.title));
    expect(titles()[0]).toBe("ShieldedScan");
    pick("Sort by", "turnout");
    expect(titles()[0]).toBe("Orchard Counterfeiting Vulnerability Bug Bounty");
    fireEvent.click(screen.getByRole("button", { name: "Requested" }));
    fireEvent.click(screen.getByRole("button", { name: "Compare" }));
    expect(titles()[0]).toBe("ZODL Q1 & Q2 2026 Core Protocol Development");
    expect(screen.getByRole("option", { name: "Requested amount", selected: true })).toBeTruthy();
    pick("Sort by", "approval");
    expect(titles()[0]).toBe("Ironwood zk-SNARK Formal Verification (Project Tachyon)");
    fireEvent.click(screen.getByRole("button", { name: "Proposal" }));
    expect(titles()[0]).toBe("Blindvault");
    pick("Sort by", "ballot");
    fireEvent.click(screen.getByRole("button", { name: "Bars" }));
    expect(titles()).toEqual(q3.proposals.map(p => p.title));
    fireEvent.click(screen.getByRole("button", { name: "Total ZEC" }));
    expect(titles()[0]).toBe("ShieldedScan");
  });

  it("keeps exact ballot search, outcome filters, corrections and sources in Compare", () => {
    show();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "#14" } });
    pick("Filter by outcome", "funded");
    fireEvent.click(screen.getByRole("button", { name: "Compare" }));
    expect(titles()).toEqual(["Connaugh Zcash Videos"]);
    const title = screen.getByRole("link", { name: "Connaugh Zcash Videos" });
    expect(title.getAttribute("href")).toBe("/coinholders/verify/q3-2026/55");
    const row = within(title.closest("li")!);
    expect(row.getByText("34.7%")).toBeTruthy();
    expect(row.getByText("Result corrected.")).toBeTruthy();
    fireEvent.click(row.getByRole("button", { name: /Notes for Connaugh/ }));
    expect(row.getByRole("link", { name: /GitHub #55/ }).getAttribute("href")).toMatch(/issues\/55$/);
    pick("Filter by outcome", "rejected");
    expect(screen.queryByRole("list", { name: "Proposals" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(titles()).toHaveLength(q3.proposals.length);
    expect(screen.getByRole("button", { name: "Compare", pressed: true })).toBeTruthy();
  });

  it("distinguishes an unpublished tally from a zero balance in both views", () => {
    const [missing, zero] = q3.proposals;
    show({ ...q3, proposals: [
      { ...missing, tally: null },
      { ...zero, tally: { approve: 0, reject: 0, rejectLower: 0, abstain: 0 } },
    ] });
    expect(titles()).toEqual([zero.title, missing.title]);
    expect(screen.getByText("No tally published.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Compare" }));
    const absent = screen.getByRole("link", { name: missing.title }).closest("li")!;
    expect(within(absent).getAllByLabelText("Unavailable")).toHaveLength(4);
    expect(absent.textContent).not.toContain("0.0%");
    expect(screen.getByRole("link", { name: zero.title }).closest("li")!.textContent).toContain("0.000");
  });

  it.each(ROUNDS.filter(round => round.proposals.length))("uses the original $id ballot in Bars and Compare", round => {
    show(round);
    const poll = !round.proposals.some(p => p.requestedUsdCents !== null);
    expect(screen.getByRole("option", { name: "Most ZEC", selected: true })).toBeTruthy();
    expect(Boolean(screen.queryByRole("button", { name: "Requested" }))).toBe(!poll);
    const legend = screen.getByRole("list", { name: "Vote bar legend" });
    const labels = [...legend.children].map(el => el.textContent);
    expect(labels).toEqual(round.ballot.map(o => o.key === "rejectLower" ? "Lower amount" : o.label.split(" · ")[0]));
    const colors = [...legend.querySelectorAll("li span")].map(el => el.className);
    const list = screen.getByRole("list", { name: poll ? "Questions" : "Proposals" });
    expect(list.children).toHaveLength(round.proposals.length);
    for (const p of round.proposals) {
      const row = [...list.children].find(li => li.querySelector("a")?.textContent === p.title)!;
      const bar = row.querySelector(`.${results.track}`);
      if (!p.tally) {
        expect(row.textContent).toContain("No tally published.");
        expect(bar).toBeNull();
        continue;
      }
      const total = castZec(p.tally);
      const positive = round.ballot.filter(o => p.tally![o.key]);
      expect(bar!.children).toHaveLength(positive.length);
      expect(row.querySelectorAll(`.${results.track}`)).toHaveLength(1);
      let sum = 0;
      positive.forEach((o, index) => {
        const cell = bar!.children[index] as HTMLElement;
        const n = p.tally![o.key]!;
        expect(cell.className).toBe(colors[round.ballot.indexOf(o)]);
        expect(cell.querySelector("b")?.textContent).toBe(sharePercent(n, total));
        // CSSOM serializes widths to six significant digits.
        expect(parseFloat(cell.style.width)).toBeCloseTo(100 * n / total, 3);
        expect(Number(cell.style.getPropertyValue("--fraction"))).toBeCloseTo(n / total, 8);
        sum += n;
      });
      expect(sum).toBeCloseTo(total);
    }
    fireEvent.click(screen.getByRole("button", { name: "Compare" }));
    expect(screen.getByRole("list", { name: "Vote bar legend" })).toBe(legend);
    for (const row of list.children) {
      expect(row.querySelectorAll(`.${results.value}`)).toHaveLength(round.ballot.length);
    }
  });

  it("keeps outcome grouping and requested-amount ordering available", () => {
    show(ROUNDS.find(round => round.id === "q1-2026")!);
    pick("Sort by", "outcome");
    expect(screen.getByRole("heading", { name: "Funded" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Discarded" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Compare" }));
    expect(screen.getByText("Discarded", { selector: "h3" })).toBeTruthy();
    pick("Sort by", "amount");
    expect(screen.getByRole("option", { name: "Requested amount", selected: true })).toBeTruthy();
  });
});
