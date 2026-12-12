// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { CrosslinkGuide } from "./crosslink-guide";
import { history, releaseNotes, releaseTag, reportedPaid, roundThreeUpdate, seedMigration } from "./crosslink-history";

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

it("keeps the Round 3 announcement separate from reported payments", () => {
  render(<CrosslinkGuide initialTab="Incentives" />);
  expect(screen.getByRole("link", { name: /^Round 3 update/ }).getAttribute("href")).toBe(roundThreeUpdate);
  expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe(String(reportedPaid));
  expect(reportedPaid).toBe(50);
});
