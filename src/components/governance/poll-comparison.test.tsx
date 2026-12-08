// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { PollComparison } from "./poll-comparison";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
afterEach(cleanup);

function open(query: string) {
  window.history.replaceState(null, "", "/governance?" + query);
  const { rerender } = render(<PollComparison />);
  return (name: string, value: string) => {
    fireEvent.change(screen.getByRole("combobox", { name }), {
      target: { value },
    });
    rerender(<PollComparison />);
  };
}

function shares(option: string) {
  const table = screen.getByRole("table", { name: /Option shares/ });
  const row = within(table)
    .getByRole("rowheader", { name: option })
    .closest("tr")!;
  return within(row)
    .getAllByRole("cell")
    .map((cell) => cell.querySelector("strong")?.textContent);
}

describe("governance poll comparison", () => {
  it("opens each round with ZCAP and Coinholders and resets only the pair", () => {
    const select = open("view=polls&question=future-fund&basis=expressed");
    const pairing = () => ["First panel", "Second panel"].map(
      (name) => (screen.getByRole("combobox", { name }) as HTMLSelectElement).value,
    );
    expect(pairing()).toEqual(["zcap", "coinholders"]);
    select("First panel", "zechub");
    select("Second panel", "brasil");
    fireEvent.click(screen.getByRole("button", { name: "Reset voting groups" }));
    expect(document.activeElement).toBe(screen.getByRole("combobox", { name: "First panel" }));
    const params = new URLSearchParams(window.location.search);
    expect([...params.entries()]).toEqual([
      ["view", "polls"], ["question", "future-fund"], ["basis", "expressed"],
    ]);
    cleanup();
    const choose = open(params.toString());
    for (const round of ["2026-09-nu7-scope", "2026-02-nu7-features", "2025-05-dev-fund"]) {
      choose("Published round", round);
      expect(pairing()).toEqual(["zcap", "coinholders"]);
    }
  });

  it("compares two community panels and keeps the question and both panels in the URL", () => {
    const select = open("view=polls&round=2026-12-nu71&question=future-fund");
    expect(shares("Support")).toEqual(["54.1%", "99.2%"]);
    select("First panel", "zechub");
    select("Second panel", "brasil");
    expect(shares("Support")).toEqual(["47.8%", "66.7%"]);
    expect(screen.getByRole("status").textContent).toContain(
      "Tied for the lead in ZecHub",
    );
    const link = new URL(window.location.href);
    expect(link.searchParams.get("question")).toBe("future-fund");
    expect(link.searchParams.get("panel")).toBe("zechub");
    expect(link.searchParams.get("compare")).toBe("brasil");
    expect(link.hash).toBe("#poll-comparison");
    select("Percentage basis", "expressed");
    expect(shares("Support")).toEqual(["50.0%", "70.6%"]);
    expect(
      within(screen.getByRole("table", { name: /Option shares/ })).queryByRole(
        "rowheader",
        { name: "Abstain" },
      ),
    ).toBeNull();
    const raw = screen.getByRole("table", {
      name: /all options/,
      hidden: true,
    });
    expect(raw.textContent).toContain("Abstain");
  });

  it("links the complete NU7.1 roster and shows unanswered blocks only for miners", () => {
    const select = open("view=polls&question=future-fund");
    const roster = screen.getByText("All 7 voting groups").closest("details")!;
    fireEvent.click(roster.querySelector("summary")!);
    expect(within(roster).getByRole("link", { name: "Miners" }).getAttribute("href")).toContain("#miner-sentiment");
    expect(within(roster).getByRole("link", { name: /Shielded Labs/ }).getAttribute("href")).toContain("#poll-results");
    const table = screen.getByRole("table", { name: /Option shares/ });
    expect(within(table).queryByText("No answer")).toBeNull();
    select("Second panel", "miners");
    expect(shares("No answer")).toEqual(["Not tallied", "77.8%"]);
    const raw = screen.getByRole("table", { name: /all options/, hidden: true });
    expect(raw.textContent).toContain("29,901");
    select("Percentage basis", "expressed");
    expect(within(table).queryByText("No answer")).toBeNull();
    expect(shares("Support")).toEqual(["60.8%", "100.0%"]);
    expect(raw.textContent).toContain("29,901");
  });

  it("keeps the group-specific tally labels and multiple-selection units visible", () => {
    const select = open("view=polls&round=2026-09-nu7-scope&question=blocks&compare=brasil");
    expect(shares("Abstention")).toEqual(["15.6%", "Not tallied"]);
    select("Published round", "2025-05-dev-fund");
    expect(screen.getByText("selections")).toBeTruthy();
    expect(screen.queryByRole("combobox", { name: "Percentage basis" })).toBeNull();
    select("Second panel", "zac");
    expect(shares("Community and Coinholder")).toEqual(["32.3%", "38.9%"]);
    select("Question", "devfund-priority");
    expect(screen.getByRole("combobox", { name: "Percentage basis" })).toBeTruthy();
    expect(shares("Yes")).toEqual(["51.6%", "54.2%"]);
  });

  it("keeps both selections when a second change precedes the URL rerender", () => {
    open("view=polls");
    fireEvent.change(screen.getByRole("combobox", { name: "First panel" }), {
      target: { value: "zechub" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Second panel" }), {
      target: { value: "brasil" },
    });
    const params = new URLSearchParams(window.location.search);
    expect(params.get("panel")).toBe("zechub");
    expect(params.get("compare")).toBe("brasil");
  });

  it("opens legacy links, falls back to distinct panels and resets them when the round changes", () => {
    const select = open("question=sprout&basis=expressed");
    expect(
      screen.getByRole("heading", { name: "Sprout retirement" }),
    ).toBeTruthy();
    expect(shares("At NU7 activation")).toEqual(["51.6%", "97.3%"]);
    select("Published round", "2026-12-nu71");
    select("Second panel", "engineering");
    select("Published round", "2026-09-nu7-scope");
    const params = new URLSearchParams(window.location.search);
    expect(params.get("compare")).toBeNull();
    expect(params.get("panel")).toBeNull();
    expect(params.get("basis")).toBe("expressed");
    expect(
      screen.getByRole("heading", { name: "Issuance schedule" }),
    ).toBeTruthy();
    cleanup();
    open("question=future-fund&panel=brasil&compare=brasil");
    expect(shares("Support")).toEqual(["66.7%", "99.2%"]);
  });
});
