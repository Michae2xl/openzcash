// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACTIVE_CYCLE, Q4_ANNOUNCED_AT } from "@/lib/coinholder/cycles";
import { Q4_QUESTIONS, type Q4LivePart } from "@/lib/coinholder/q4-live";
import Page, { generateMetadata } from "./page";

const mocks = vi.hoisted(() => ({ live: vi.fn(), github: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/coinholder/q4-tally", () => ({ readQ4Tally: async () => live.map(part => ({ ...part, weights: null })) }));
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
  it("pairs the #93 counts with the same colors and proportions as the bar, showing each percentage only there", async () => {
    let resize!: () => void;
    vi.stubGlobal("ResizeObserver", class {
      constructor(private notify: () => void) {}
      observe(el: Element) { if (el.tagName === "DL") resize = this.notify; }
      disconnect() {}
    });
    mocks.live.mockResolvedValue([{ ...live[0], counts: { 1: [8, 2, 1, 6] } }]);
    render(await Page(params("93")));
    const legend = screen.getByLabelText("Revealed shares by option");
    const bar = legend.parentElement!.querySelector('[aria-hidden="true"]')!;
    const segments = [...bar.querySelectorAll("b")];
    expect(screen.getByText("17 shares")).toBeTruthy();
    expect(segments.map(el => el.textContent)).toEqual(["47.1%", "11.8%", "5.9%", "35.3%"]);
    expect([...legend.querySelectorAll("dt")].map(el => el.textContent)).toEqual(["Accept", "Reject", "Lower amount", "Abstain"]);
    expect([...legend.querySelectorAll("dd")].map(el => el.textContent)).toEqual(["8", "2", "1", "6"]);
    expect([...legend.querySelectorAll("dd")].map(el => el.getAttribute("aria-label"))).toEqual([
      "8 shares, 47.1%", "2 shares, 11.8%", "1 share, 5.9%", "6 shares, 35.3%",
    ]);
    const keys = [...legend.querySelectorAll("dt span")];
    expect(keys.every((key, i) => key.classList.contains(segments[i].parentElement!.className))).toBe(true);
    expect([...legend.children].map(el => (el as HTMLElement).style.flexGrow)).toEqual(["8", "2", "1", "6"]);

    let width = 1167;
    Object.defineProperty(legend, "clientWidth", { get: () => width });
    legend.querySelectorAll("dt").forEach((el, i) => {
      el.getBoundingClientRect = () => new DOMRect(0, 0, [58, 55, 108, 63][i], 20);
    });
    resize();
    expect(legend.hasAttribute("data-aligned")).toBe(true);
    const offsets = () => [...legend.querySelectorAll("dt")].map(el => parseFloat(el.style.getPropertyValue("--key-offset")));
    expect(offsets()).toEqual([0, 0, 0, 0]);
    // Notebook: only the adjacent labels should move. Their counts stay put.
    width = 773;
    resize();
    expect(legend.hasAttribute("data-aligned")).toBe(true);
    const [accept, reject, lower, abstain] = offsets();
    expect([accept, abstain]).toEqual([0, 0]);
    expect(reject).toBeCloseTo(-lower);
    expect(3 * width / 34 + lower - reject).toBeGreaterThanOrEqual(55 / 2 + 108 / 2 + 9);
    expect(legend.querySelector("dd[style]")).toBeNull();

    width = 480;
    resize();
    expect(legend.hasAttribute("data-aligned")).toBe(true);
    expect(legend.querySelectorAll("dt")[2].parentElement!.style.getPropertyValue("--lane")).toBe("1");
    expect(legend.querySelector("dd[style]")).toBeNull();

    // A narrow cell may reserve space for its percentage. The number
    // follows that exact color even if its name has to move sideways.
    const widths = [205, 52, 40, 183];
    segments.forEach((label, i) => {
      label.parentElement!.getBoundingClientRect = () => new DOMRect(0, 0, widths[i], 40);
    });
    resize();
    expect([...legend.children].map(el => (el as HTMLElement).style.flexBasis)).toEqual(widths.map(w => w + "px"));

    width = 1167;
    segments.forEach((label, i) => {
      label.parentElement!.getBoundingClientRect = () => new DOMRect(0, 0, width * [8, 2, 1, 6][i] / 17, 40);
    });
    resize();
    expect(offsets()).toEqual([0, 0, 0, 0]);
  });

  it.each([
    ["124", [9, 2, 2, 0]],
    ["127", [12, 3, 0, 3]],
    ["128", [12, 0, 0, 6]],
    ["129", [1, 2, 2, 8]],
  ] as const)("keeps the counts on the matching segments for #%s after a refresh", async (issue, counts) => {
    const question = Q4_QUESTIONS.find(q => q.issue === Number(issue))!;
    const page = (values: number[]) => {
      mocks.live.mockResolvedValue([{ ...live[question.part - 1], counts: { [question.id]: values } }]);
      return Page(params(issue));
    };
    const { rerender } = render(await page([1, 0, 0, 0]));
    rerender(await page([...counts]));
    const legend = screen.getByLabelText("Revealed shares by option");
    const zeros = screen.queryByLabelText("Options with no revealed shares");
    const labels = ["Accept", "Reject", "Lower amount", "Abstain"];
    const segments = legend.parentElement!.querySelectorAll("b");
    const total = counts.reduce<number>((a, b) => a + b, 0);
    expect(legend.hasAttribute("data-aligned")).toBe(true);
    expect(segments).toHaveLength(counts.filter(Boolean).length);
    expect(legend.childElementCount).toBe(segments.length);
    expect(zeros?.childElementCount ?? 0).toBe(counts.length - segments.length);
    let segment = 0;
    counts.forEach((count, i) => {
      const item = within((count ? legend : zeros)!).getByText(labels[i]).parentElement!;
      expect(item.querySelector("dd")!.textContent).toBe(String(count));
      if (!count) return;
      const bar = segments[segment].parentElement!;
      expect(legend.children[segment++]).toBe(item);
      expect(item.querySelector("dt span")!.classList.contains(bar.className)).toBe(true);
      expect(Number(item.style.flexGrow)).toBe(count);
      expect(parseFloat(bar.style.width)).toBeCloseTo(100 * count / total);
    });
  });

  it("shows the open status only during voting", async () => {
    const { rerender } = render(await Page(params("fpf")));
    expect(screen.getByText("Voting open").hasAttribute("data-open")).toBe(true);
    vi.spyOn(Date, "now").mockReturnValue(Date.parse(ACTIVE_CYCLE.voteClose));
    rerender(await Page(params("fpf")));
    expect(screen.queryByText("Voting open")).toBeNull();
    expect(document.querySelector("[data-open]")).toBeNull();
  });

  it("keeps all counts when a choice has no shares and avoids percentages for an empty vote", async () => {
    mocks.live.mockResolvedValue([{ ...live[0], counts: { 1: [0, 0, 0, 0] } }]);
    render(await Page(params("93")));
    const legend = screen.getByLabelText("Revealed shares by option");
    expect([...legend.querySelectorAll("dd")].map(el => el.textContent)).toEqual(["0", "0", "0", "0"]);
    expect(legend.querySelector('[aria-label*="%"]')).toBeNull();
    expect(screen.getByText("No shares yet")).toBeTruthy();
  });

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
    const legend = within(screen.getByLabelText("Revealed shares by option"));
    expect(legend.getAllByRole("term")).toHaveLength(2);
    expect(legend.getAllByRole("definition").map(el => el.textContent)).toEqual(["7", "3"]);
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
