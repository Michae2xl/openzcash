// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACTIVE_CYCLE, Q4_ANNOUNCED_AT } from "@/lib/coinholder/cycles";
import { Q4_QUESTIONS, type Q4LivePart } from "@/lib/coinholder/q4-live";
import Page, { generateMetadata } from "./page";

const mocks = vi.hoisted(() => ({ live: vi.fn(), github: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/coinholder/q4-tally", () => ({ readQ4Tally: vi.fn() }));
vi.mock("@/lib/coinholder/q4-casts", () => ({ readQ4Casts: async () => null }));
vi.mock("@/lib/coinholder/q4-live-server", () => ({ readQ4Live: mocks.live }));
vi.mock("@/lib/coinholder/q4-server", () => ({ readQ4: mocks.github }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  notFound: () => { throw new Error("NEXT_NOT_FOUND"); },
}));

const params = (number: string) => ({ params: Promise.resolve({ number }) });
const live: Q4LivePart[] = [1, 2].map((part) => ({
  part, url: `https://example.org/${part}`, fetchedAt: Q4_ANNOUNCED_AT, status: "current",
  counts: { 1: [part, 0, 0, 2], 32: [7, 3] },
  details: { 1: part === 1
    ? { summary: "Zebra issue.", category: "Security" }
    : { summary: "A <b>wallet</b> for mobile.", category: "Wallets & Signing" } },
}));

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.spyOn(Date, "now").mockReturnValue(Date.parse(Q4_ANNOUNCED_AT));
  mocks.github.mockResolvedValue({ status: "unavailable", fetchedAt: null, proposals: null });
  mocks.live.mockResolvedValue(live);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("Coinholder proposal reader", () => {
  it("keeps a published question and its own live source when GitHub is down", async () => {
    render(await Page(params("107")));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Vizor");
    expect(screen.getByText("$520,000")).toBeTruthy();
    expect(screen.getByText("A <b>wallet</b> for mobile.")).toBeTruthy();
    expect(screen.getByText("Wallets & Signing")).toBeTruthy();
    expect(screen.queryByText("Zebra issue.")).toBeNull();
    expect(screen.getByText("4 shares")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("published ballot");
    expect(screen.getByRole("link", { name: /GitHub/ }).getAttribute("href")).toMatch(/issues\/107$/);
    expect(screen.getByRole("region", { name: "Voting activity" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Activity/ })).toBeNull();
    expect(screen.getByText("24 of 55")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Previous proposal/ }).getAttribute("href")).toBe("/coinholders/proposals/85");
    expect(screen.getByRole("link", { name: /Next proposal/ }).getAttribute("href")).toBe("/coinholders/proposals/116");
    expect(screen.getByRole("link", { name: "All proposals" }).getAttribute("href")).toBe(ACTIVE_CYCLE.href);
  });

  it("keeps the first question reachable if GitHub drops its listing and does not wrap around", async () => {
    mocks.github.mockResolvedValue({ status: "current", proposals: [] });
    render(await Page(params("93")));
    expect(screen.getByText("1 of 55")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Previous proposal/ })).toBeNull();
    expect(screen.getByRole("link", { name: /Next proposal/ }).getAttribute("href")).toBe("/coinholders/proposals/111");
    await expect(Page(params("99999"))).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(Page(params("0"))).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("uses the forum disclosure and the two-option renewal without a GitHub request", async () => {
    render(await Page(params("fpf")));
    expect(mocks.github).not.toHaveBeenCalled();
    expect(screen.getByText("55 of 55")).toBeTruthy();
    expect(screen.getByText("$58,000")).toBeTruthy();
    expect(screen.getByText(/FPF administers this program/)).toBeTruthy();
    expect(screen.getAllByRole("term")).toHaveLength(2);
    expect(screen.queryByText(/Unlike the proposals above|Abstain/)).toBeNull();
    expect(screen.queryByRole("link", { name: /GitHub/ })).toBeNull();
    expect(screen.getByRole("link", { name: /forum/ }).getAttribute("href")).toMatch(/59063$/);
    expect(screen.getByRole("link", { name: /Previous proposal/ }).getAttribute("href")).toBe("/coinholders/proposals/86");
    expect(screen.queryByRole("link", { name: /Next proposal/ })).toBeNull();
    expect(screen.getByRole("region", { name: "Voting activity" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Activity/ })).toBeNull();
    expect(screen.getByRole("link", { name: /Revealed shares/ }).getAttribute("href")).toContain("#part-2-q32");
  });

  it("links the last GitHub question to the renewal and copies the current detail URL", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(window.navigator, "clipboard", { value: { writeText }, configurable: true });
    window.history.replaceState(null, "", "/coinholders/proposals/86");
    render(await Page(params("86")));
    expect(screen.getByRole("link", { name: /Next proposal/ }).getAttribute("href")).toBe("/coinholders/proposals/fpf");
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await waitFor(() => expect(screen.getByText("Link copied")).toBeTruthy());
    expect(writeText).toHaveBeenCalledWith(window.location.href);
  });

  it("retains the application when shares are unavailable and avoids repeating its summary", async () => {
    mocks.live.mockResolvedValue([{ ...live[1], status: "unavailable", counts: null, fetchedAt: null, details: undefined }]);
    mocks.github.mockResolvedValue({ status: "current", proposals: [{
      number: 107, title: "Vizor", body: "### Project Summary\nA wallet.\n\n### Work\nA release.", summary: "A wallet.",
      category: "Wallets", requestedUsdCents: 52_000_000, updatedAt: Q4_ANNOUNCED_AT,
    }] });
    render(await Page(params("107")));
    expect(screen.getAllByText("A wallet.")).toHaveLength(1);
    expect(screen.getByText("A release.")).toBeTruthy();
    expect(screen.getByText("Wallets")).toBeTruthy();
    expect(screen.queryByText("0 shares")).toBeNull();
    expect(screen.getAllByText("—")).toHaveLength(4);
  });

  it("uses the published title, applicant and amount even when the GitHub application differs", async () => {
    mocks.github.mockResolvedValue({ status: "current", proposals: [{
      number: 76, title: "Earlier title", applicant: "Earlier applicant", organization: "Earlier name",
      requestedUsdCents: 200_000, updatedAt: Q4_ANNOUNCED_AT, body: "Original submission.",
    }] });
    render(await Page(params("76")));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("ZecHub Bounty Board Security & Maintenance");
    expect(screen.getByText("tidelit4")).toBeTruthy();
    expect(screen.getByText("$1,620")).toBeTruthy();
    expect(screen.queryByText(/Earlier/)).toBeNull();
    expect(screen.getByText(/The GitHub submission lists .+published ballot/)).toBeTruthy();
    expect(screen.getByText("Original submission.")).toBeTruthy();
  });

  it("provides share metadata for every published record without fetching live sources", async () => {
    for (const question of Q4_QUESTIONS) {
      const slug = String(question.issue ?? "fpf");
      const metadata = await generateMetadata(params(slug));
      expect(metadata.title).toContain(question.title);
      expect(metadata).toMatchObject({ openGraph: { url: `${ACTIVE_CYCLE.href}/${slug}` } });
    }
    expect(mocks.live).not.toHaveBeenCalled();
    expect(mocks.github).not.toHaveBeenCalled();
  });
});
