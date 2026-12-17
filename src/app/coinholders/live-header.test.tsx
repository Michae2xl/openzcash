// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ACTIVE_CYCLE, Q4_ANNOUNCEMENT, Q4_ANNOUNCED_AT, cycleDateRange, cycleHref, cycleWindows } from "@/lib/coinholder/cycles";
import { Q4_PARTS } from "@/lib/coinholder/q4-live";
import { LiveVoting } from "./live-voting";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("keeps the live results header focused on voting dates and figures and moves links to the rules", () => {
  vi.spyOn(Date, "now").mockReturnValue(Date.parse(Q4_ANNOUNCED_AT));
  render(<LiveVoting parts={Q4_PARTS.map(({ part }) => ({
    part, counts: null, status: "unavailable", fetchedAt: null, url: `https://example.org/${part}`,
  }))} />);

  const card = screen.getByRole("region", { name: "Voting open" });
  const header = within(card);
  expect(card.textContent).toContain("Complete both ballots in your wallet by December 29 at 20:00 UTC.");
  const schedule = header.getByRole("list", { name: "Q4 2026 schedule" });
  for (const stage of cycleWindows()) {
    expect(schedule.textContent).toContain(stage.label);
    expect(schedule.textContent).toContain(cycleDateRange(stage.start, stage.end));
  }
  expect(schedule.querySelector('[aria-current="step"]')?.textContent).toMatch(/Voting\s*Now/);
  expect(schedule.textContent).toContain("Awaiting publication");
  for (const label of ["Proposals", "55", "Requested", "$5,867,355", "Quorum required", "420,000", "ZEC"]) {
    expect(header.getByText(label)).toBeTruthy();
  }
  expect(header.queryByRole("link")).toBeNull();
  expect(card.textContent).not.toMatch(/Deadlines at|Including FPF renewal|Per proposal/);

  const rules = screen.getByText("Counting rules and sources").closest("details")!;
  expect(rules.textContent).toContain("Each proposal needs 420,000 ZEC");
  expect(rules.textContent).toContain("requested total includes the FPF renewal");
  const links = [...rules.querySelectorAll("a")].map(link => link.getAttribute("href"));
  expect(links).toEqual(expect.arrayContaining([
    Q4_ANNOUNCEMENT, ACTIVE_CYCLE.source, ACTIVE_CYCLE.href, cycleHref("activity"), "https://zecblock.com/governance",
  ]));
});
