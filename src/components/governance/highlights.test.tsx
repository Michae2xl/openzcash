// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nu8Progress, nu8Timing } from "@/lib/governance/nu8";
import { NU8 } from "@/lib/governance/open-decisions";
import { postQuantumPoll } from "@/lib/governance/post-quantum";
import { Highlights, ZcgElectionBanner } from "./highlights";
import { Nu8TipProvider } from "./nu8-tip";
import { Nu8Details, PostQuantumResults } from "./nu8-details";

const election = { id: "december-2026", seats: 3, votingCloses: "2026-12-17" };
const at = (instant: string) => renderToStaticMarkup(
  <Highlights election={election} surface="news" asOf={Date.parse(instant)} />,
);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("network and voting highlights", () => {
  it("keeps the two overlapping deadlines and the SIV voting channel distinct", () => {
    const content = at("2026-12-14T00:00:00Z");
    expect(content).toContain("Mainnet block 3,685,000");
    expect(content).toContain("/governance?view=now#nu8");
    expect(content).toContain("SIV email");
    expect(content).toContain("/zcg/committee#elections");
    expect(content).toContain("Dec 17, 20:00 UTC");
    expect(content).toContain("Coinholder grants");
    expect(content).toContain("Q4 2026 · Review");
    expect(content).toContain("Review ends Dec 16, 20:00 UTC");
    expect(content).toContain("/coinholders/proposals");
    expect(at("2026-12-16T20:00:00Z")).not.toContain("Review proposals");
    expect(at("2026-12-17T19:59:59Z")).toContain("ZCG election");
    const after = at("2026-12-17T20:00:00Z");
    expect(after).not.toContain("ZCG election");
    expect(after).toContain("Scheduled vote");
    expect(after).toContain("Dec 29, 20:00 UTC");
    expect(at("2026-12-29T20:00:00Z")).toContain("Voting closed");
  });

  it("limits the ZCG overview to its own election until the deadline", async () => {
    vi.useFakeTimers();
    const now = Date.parse("2026-12-17T19:59:59Z");
    vi.setSystemTime(now);
    const { container } = render(<ZcgElectionBanner election={election} asOf={now} />);
    expect(screen.getByRole("link", { name: /ZCG election/ }).getAttribute("href")).toBe("/zcg/committee#elections");
    expect(container.textContent).toContain("3 seats · Closes Dec 17, 20:00 UTC");
    expect(container.textContent).not.toMatch(/NU8|Coinholder/);
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(container.childElementCount).toBe(0);
  });

  it("expires the election in an open tab and discards stale chain readings", async () => {
    vi.useFakeTimers();
    const now = Date.parse("2026-12-17T19:59:59Z");
    vi.setSystemTime(now);
    const response = (stale: boolean) => ({ ok: true, json: async () => ({ height: NU8.height - 1, observedAt: now, stale }) });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(response(false)).mockResolvedValue(response(true)));
    await act(async () => { render(<Nu8TipProvider><Highlights election={election} asOf={now} /></Nu8TipProvider>); });
    expect(screen.getByText(/1 block left/)).toBeTruthy();
    expect(screen.getByText("ZCG election")).toBeTruthy();
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(screen.queryByText("ZCG election")).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(29_000));
    expect(screen.getByText(/timing depends on block production/)).toBeTruthy();
  });

  it("derives time from a measured tip and never infers activation from an elapsed estimate", () => {
    const observedAt = Date.parse("2026-12-14T12:00:00Z");
    expect(nu8Progress({ height: NU8.height - 2, observedAt })).toEqual({
      remaining: 2, estimatedAt: "2026-12-14T12:00:50.000Z",
    });
    expect(nu8Progress({ height: NU8.height, observedAt })).toEqual({ remaining: 0, estimatedAt: null });
    expect(nu8Timing({ height: NU8.height + 10, observedAt })).toContain("height reached");
    expect(nu8Progress({ height: -1, observedAt })).toBeNull();
    expect(nu8Progress({ height: NU8.height, observedAt: Infinity })).toBeNull();
    expect(nu8Progress(null)).toBeNull();
  });

  it("shows separate denominators in ZEC, including abstentions and the Ironwood condition", () => {
    expect(postQuantumPoll.questions.map(q => [q.total, q.percent])).toEqual([
      [1_631_981.5, "99.95%"], [1_631_968.75, "99.86%"], [1_631_981.375, "99.99%"],
    ]);
    for (const q of postQuantumPoll.questions) expect(q.support + q.oppose + q.abstain).toBe(q.total);
    const markup = renderToStaticMarkup(<><Nu8Details /><PostQuantumResults /></>);
    expect(markup).toContain("new type of transparent address");
    expect(markup).toContain("within Sapling or leave");
    expect(markup).toContain("NU8-compatible software");
    expect(markup).toContain("Ironwood remains available");
    expect(markup).toContain("if credible evidence");
    expect(markup).toContain("1,631,981.375 ZEC");
    expect(markup).toContain(postQuantumPoll.summary);
    expect(markup).toContain(NU8.deployment.href);
  });

  it("uses one tip for the cards and readiness, including the activation block and a stale response", async () => {
    vi.useFakeTimers();
    const now = Date.parse("2026-12-20T12:00:00Z");
    vi.setSystemTime(now);
    const reading = (height: number, stale = false) => ({
      ok: true, json: async () => ({ height, observedAt: now, stale }),
    });
    const fetchTip = vi.fn()
      .mockResolvedValueOnce(reading(NU8.height - 1))
      .mockResolvedValueOnce(reading(NU8.height))
      .mockResolvedValueOnce(reading(NU8.height + 1, true));
    vi.stubGlobal("fetch", fetchTip);
    await act(async () => {
      render(<Nu8TipProvider><Highlights asOf={now} /><Nu8Details /></Nu8TipProvider>);
    });
    expect(fetchTip).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/before NU8 activates on Mainnet/)).toBeTruthy();
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    expect(screen.getByText(/Mainnet has reached the NU8 activation block/)).toBeTruthy();
    expect(screen.getByText("Mainnet activation height reached")).toBeTruthy();
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    expect(screen.getByText("Check Mainnet compatibility for your version.")).toBeTruthy();
    expect(fetchTip).toHaveBeenCalledTimes(3);
  });

  it("points wallet readiness to live boards instead of fixed per-wallet status", () => {
    const markup = renderToStaticMarkup(<Nu8Details />);
    expect(markup).toContain("Wallet &amp; node readiness");
    expect(markup).toContain('id="nu8-readiness"');
    expect(markup).toContain("0x42E13092");
    expect(markup).toContain("before an update reaches your device");
    expect(markup).toContain("explicit NU8 Mainnet support");
    expect(markup).toContain(NU8.branchId);
    for (const link of Object.values(NU8.readiness)) expect(markup).toContain(link.href);
  });
});
