// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { CrosslinkGuide } from "./crosslink-guide";
import { history, releaseNotes, releaseTag, reportedPaid, seedMigration } from "./crosslink-history";

afterEach(cleanup);

it("uses the latest release in the timeline for downloads and both setup paths", () => {
  const latest = history.filter(event => event.source.includes("/releases/tag/")).at(-1);
  expect(latest?.source).toBe(releaseNotes);
  expect(latest?.title.startsWith(releaseTag + " ")).toBe(true);

  render(<CrosslinkGuide />);
  const link = (name: RegExp) => screen.getByRole("link", { name }).getAttribute("href");
  expect(link(new RegExp("^Download " + releaseTag + "\\b"))).toBe(releaseNotes);
  expect(link(/^Source instructions/)).toBe(releaseNotes);
  expect(link(/^v20 seed migration/)).toBe(seedMigration);
  expect(seedMigration).toMatch(/\/releases\/tag\/v20$/);

  fireEvent.click(screen.getByRole("button", { name: "Operate" }));
  expect(link(/release notes/)).toBe(releaseNotes);
  expect(link(/^v20 seed migration/)).toBe(seedMigration);
});

it("shows the Round 3 claim deadline and official instructions without counting a payout", () => {
  render(<CrosslinkGuide initialTab="Incentives" />);
  expect(screen.getByText(/Claim deadline: 31 Dec 2026 at 23:59 UTC/)).toBeTruthy();
  expect(screen.getByText(/Snapshot: block 320,000/)).toBeTruthy();
  expect(screen.getByRole("link", { name: /^Round 3 claim instructions/ }).getAttribute("href")).toBe(
    "https://forum.zcashcommunity.com/t/crosslink-incentivized-feature-net/55210/137",
  );
  expect(screen.queryByText(/Wait for the round/)).toBeNull();
  expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe(String(reportedPaid));
  expect(reportedPaid).toBe(50);
});
