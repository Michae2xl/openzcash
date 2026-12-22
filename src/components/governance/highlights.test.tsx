// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { parse } from "postcss";
import { act, cleanup, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Q4_ANNOUNCEMENT } from "@/lib/coinholder/cycles";
import { NU8 } from "@/lib/governance/open-decisions";
import { postQuantumPoll } from "@/lib/governance/post-quantum";
import { Highlights, ZcgElectionBanner } from "./highlights";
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
  it("never stretches or hides either action on a two-link News card, including mobile rules", () => {
    const news = document.createElement("div");
    news.innerHTML = at("2026-12-22T00:00:00Z");
    const results = news.querySelector<HTMLAnchorElement>('a[href="/coinholders/results?round=q4-2026"]')!;
    const instructions = news.querySelector<HTMLAnchorElement>('a[href="' + Q4_ANNOUNCEMENT + '"]')!;
    expect(results.textContent).toContain("Live shares");
    expect(instructions.textContent).toContain("How to vote");
    expect(results.nextElementSibling).toBe(instructions);
    // Match the module's source selectors against the rendered DOM even when
    // the test runner hashes its CSS module names.
    news.querySelector("section")!.classList.add("news");
    results.parentElement!.classList.add("links");
    const css = parse(readFileSync("src/components/governance/highlights.module.css", "utf8"));
    css.walkRules(rule => {
      const stretches = rule.nodes.some(node => node.type === "decl" && (
        (node.prop === "position" && node.value === "absolute") || (node.prop === "font-size" && node.value === "0")
      ));
      if (!stretches) return;
      for (const selector of rule.selectors) {
        for (const link of [results, instructions]) {
          expect(link.matches(selector.replace(/::after$/, "")), selector).toBe(false);
        }
      }
    });
  });

  it("keeps the two overlapping deadlines and the SIV voting channel distinct", () => {
    const content = at("2026-12-14T00:00:00Z");
    expect(content).toContain("Mainnet block 3,685,000");
    expect(content).toContain("Active since Dec 17");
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
    expect(after).toContain("Q4 2026 · Voting open");
    expect(after).toContain(Q4_ANNOUNCEMENT);
    expect(after).toContain("/coinholders/results?round=q4-2026");
    expect(after).toContain("Dec 29, 20:00 UTC");
    const closed = at("2026-12-29T20:00:00Z");
    expect(closed).toContain("Voting closed");
    expect(closed).not.toContain(Q4_ANNOUNCEMENT);
    expect(closed).toContain("/coinholders/results?round=q4-2026");
  });

  it("switches the schedule to FPF’s instructions in an open tab on confirmation", async () => {
    vi.useFakeTimers();
    const now = Date.parse("2026-12-17T19:15:59Z");
    vi.setSystemTime(now);
    await act(async () => { render(<Highlights asOf={now} />); });
    expect(screen.getByText(/Scheduled vote/)).toBeTruthy();
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(screen.getByText(/Q4 2026 · Voting open/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /How to vote/ }).getAttribute("href")).toBe(Q4_ANNOUNCEMENT);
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

  it("expires the election in an open tab", async () => {
    vi.useFakeTimers();
    const now = Date.parse("2026-12-17T19:59:59Z");
    vi.setSystemTime(now);
    await act(async () => { render(<Highlights election={election} asOf={now} />); });
    expect(screen.getByText("ZCG election")).toBeTruthy();
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(screen.queryByText("ZCG election")).toBeNull();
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
