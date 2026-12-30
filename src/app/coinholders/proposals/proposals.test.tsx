// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Proposals } from "./proposals";
import { cycleAdministration } from "@/lib/coinholder/administration";
import type { Q4ProposalSummary } from "@/lib/coinholder/q4";
import { archivedResult } from "@/lib/coinholder/q4-proposal-archive";
import { Q4_QUESTIONS } from "@/lib/coinholder/q4-live";
import { TOPIC_ANALYSIS_VERSION } from "@/lib/coinholder/proposal-topics";

// Match Next's documented native History API integration with useSearchParams.
vi.mock("next/navigation", async () => {
  const { useSyncExternalStore } = await import("react");
  const subscribe = (callback: () => void) => {
    window.addEventListener("popstate", callback);
    return () => window.removeEventListener("popstate", callback);
  };
  return { useSearchParams: () => new URLSearchParams(useSyncExternalStore(subscribe, () => window.location.search)) };
});
beforeEach(() => {
  window.history.replaceState(null, "", "/coinholders/proposals");
  const replace = window.history.replaceState.bind(window.history);
  vi.spyOn(window.history, "replaceState").mockImplementation((...args) => {
    replace(...args);
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const base = { applicant: "example", organization: null, summary: "Completed work", createdAt: "2026-10-30T12:00:00Z", updatedAt: "2026-10-30T13:00:00Z", url: "https://github.com/example" };
const proposals: Q4ProposalSummary[] = [
  { ...base, number: 70, title: "Maya integration", organization: "Maya Protocol", category: "Integration", requestedUsdCents: 5000000 },
  { ...base, number: 69, title: "Zebra research", category: "Research", requestedUsdCents: 7500000 },
  { ...base, number: 71, title: "Unspecified request", category: null, requestedUsdCents: null },
];
describe("Q4 proposal exploration", () => {
  it("keeps decisions, archived filters and the renewal in the right ballot", () => {
    const grants = Q4_QUESTIONS.flatMap(q => q.issue === null ? [] : [{
      ...base, number: q.issue, title: q.title, category: null, requestedUsdCents: q.usd * 100, result: archivedResult(q),
    }]);
    const renewal = Q4_QUESTIONS.find(q => q.issue === null)!;
    const administration = cycleAdministration().map(request => ({ ...request, result: archivedResult(renewal) }));
    render(<Proposals proposals={grants} administration={administration} />);
    expect(screen.getAllByRole("article")).toHaveLength(55);
    fireEvent.change(screen.getByLabelText("Decision"), { target: { value: "approved" } });
    expect(screen.getAllByRole("article")).toHaveLength(11);
    expect(screen.getByRole("link", { name: /Verify FPF renewal/ }).getAttribute("href")).toBe("/coinholders/verify/q4-2026/fpf");
    fireEvent.change(screen.getByLabelText("Sort"), { target: { value: "approval" } });
    expect(screen.getAllByRole("article")[0].textContent).toContain("#127");
    fireEvent.change(screen.getByLabelText("Decision"), { target: { value: "rejected" } });
    expect(screen.getAllByRole("article")).toHaveLength(44);
    expect(screen.queryByRole("link", { name: /Verify FPF renewal/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    fireEvent.change(screen.getByLabelText("Sort"), { target: { value: "ballot" } });
    expect(window.location.search).toBe("?round=q4-2026");
    expect(screen.getAllByRole("article")[0].textContent).toContain("#93");
  });
  it("restores search, topic and sort when returning to the filtered URL", () => {
    const view = render(<Proposals proposals={proposals} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Zebra" } });
    fireEvent.change(screen.getByLabelText("Topic"), { target: { value: "Research" } });
    fireEvent.change(screen.getByLabelText("Sort"), { target: { value: "highest" } });
    const saved = window.location.href;
    view.unmount();
    window.history.replaceState(null, "", "/coinholders/proposals/69");
    window.history.replaceState(null, "", saved);
    render(<Proposals proposals={proposals} />);
    expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("Zebra");
    expect((screen.getByLabelText("Topic") as HTMLSelectElement).value).toBe("Research");
    expect((screen.getByLabelText("Sort") as HTMLSelectElement).value).toBe("highest");
    expect(screen.getAllByRole("article")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(window.location.search).toBe("?sort=highest");
    expect(screen.getAllByRole("article")).toHaveLength(3);
  });
  it("matches an exact #issue in a shared URL and counts the separate forum request", () => {
    window.history.replaceState(null, "", "/coinholders/proposals?q=%23107");
    const entries = [{ ...proposals[1], number: 107, title: "Vizor" }, { ...proposals[0], number: 1070, title: "See #107" }];
    render(<Proposals proposals={entries} administration={cycleAdministration()} open />);
    expect(screen.getByRole("status").textContent).toBe("1 of 3 proposals");
    expect(screen.getByRole("article").textContent).toContain("Vizor");
    expect(screen.queryByText("Not a retroactive grant")).toBeNull();
    expect(screen.getByRole("link", { name: /Revealed shares/ }).getAttribute("href")).toContain("#part-2-q1");
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("status").textContent).toBe("2 grant applications");
    expect(screen.getByRole("link", { name: /1 administration request/ }).getAttribute("href")).toBe("#program-administration");
    expect(screen.getAllByRole("article")).toHaveLength(3);
    expect(within(screen.getByRole("list", { name: "Official proposals" })).getAllByRole("article")).toHaveLength(2);
  });
  it("searches administration alongside applications while keeping its own topic and ballot", () => {
    render(<Proposals proposals={proposals} administration={cycleAdministration()} open />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "FPF" } });
    expect(screen.getByRole("status").textContent).toBe("1 of 4 proposals");
    expect(screen.getByRole("article").textContent).toContain("2027 Renewal");
    expect(screen.getByRole("heading", { name: /2027 Renewal/ }).querySelector("a")?.getAttribute("href")).toBe("/coinholders/proposals/fpf");
    expect(screen.queryByText("No matching proposals")).toBeNull();
    expect(screen.getByRole("link", { name: /Revealed shares/ }).getAttribute("href")).toContain("#part-2-q32");
    fireEvent.change(screen.getByLabelText("Topic"), { target: { value: "Research" } });
    expect(screen.getByRole("status").textContent).toBe("0 of 4 proposals");
    expect(screen.queryByRole("article")).toBeNull();
    expect(screen.getByText("No matching proposals")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    fireEvent.change(screen.getByLabelText("Topic"), { target: { value: "Program administration" } });
    expect(screen.getByRole("article").textContent).toContain("Financial Privacy Foundation");
    expect(screen.getByText("Not a retroactive grant")).toBeTruthy();
  });
  it("ignores unknown topic and sort parameters in a shared link", () => {
    window.history.replaceState(null, "", "/coinholders/proposals?topic=removed&sort=bad");
    render(<Proposals proposals={proposals} />);
    expect((screen.getByLabelText("Topic") as HTMLSelectElement).value).toBe("");
    expect((screen.getByLabelText("Sort") as HTMLSelectElement).value).toBe("newest");
    expect(screen.getAllByRole("article")).toHaveLength(3);
  });
  it("filters by the displayed security topic and keeps source categories searchable", () => {
    const securityProposal = { ...proposals[1], title: "Zebra DoS (CVE-2026-44499)", category: "Research & Development" };
    render(<Proposals proposals={[proposals[0], securityProposal]} />);
    fireEvent.change(screen.getByLabelText("Topic"), { target: { value: "Security research" } });
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByTitle("Source category: Research & Development").textContent).toBe("Security research");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Research & Development" } });
    expect(screen.getAllByRole("article")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Security research" } });
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByRole("link", { name: `View proposal : ${securityProposal.title}` }).getAttribute("href")).toBe("/coinholders/proposals/69");
    expect(securityProposal.category).toBe("Research & Development");
  });
  it("keeps the full amount and cents for large requests", () => {
    render(<Proposals proposals={[{ ...proposals[0], requestedUsdCents: 123456789 }]} />);
    expect(screen.getByText("$1,234,567.89")).toBeTruthy();
  });
  it("combines search and category and lets the reader clear an empty search", () => {
    render(<Proposals proposals={proposals} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Maya Protocol" } });
    expect(screen.getAllByRole("article")).toHaveLength(1);
    fireEvent.change(screen.getByLabelText("Topic"), { target: { value: "Research" } });
    expect(screen.queryAllByRole("article")).toHaveLength(0);
    expect(screen.getByText("No matching proposals")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Clear filters" })[0]);
    expect(screen.getAllByRole("article")).toHaveLength(3);
  });
  it("sorts numeric requests and keeps missing amounts last", () => {
    render(<Proposals proposals={proposals} />);
    fireEvent.change(screen.getByLabelText("Sort"), { target: { value: "highest" } });
    let articles = screen.getAllByRole("article");
    expect(within(articles[0]).getByText("Zebra research")).toBeTruthy();
    expect(within(articles[2]).getByText("Not specified")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Sort"), { target: { value: "lowest" } });
    articles = screen.getAllByRole("article");
    expect(within(articles[0]).getByText("Maya integration")).toBeTruthy();
    expect(within(articles[2]).getByText("Not specified")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Maya integration" }).getAttribute("href")).toBe("/coinholders/proposals/70");
  });
  it("renders multiple evidenced topics and filters by a secondary tag", () => {
    render(<Proposals proposals={[proposals[0], { ...proposals[1], topicAnalysis: {
      version: TOPIC_ANALYSIS_VERSION, model: "gpt-5-mini", analyzedAt: "2026-11-01T12:00:00Z",
      tags: [{ id: "security-research", confidence: 0.98, evidence: "We responsibly disclosed the Zebra vulnerability." }, { id: "bug-bounty", confidence: 0.95, evidence: "We request bounty-equivalent retroactive compensation." }],
    } }]} />);
    fireEvent.change(screen.getByLabelText("Topic"), { target: { value: "Bug bounty" } });
    const article = screen.getByRole("article");
    expect(within(article).getByText("Security research")).toBeTruthy();
    expect(within(article).getByText("Bug bounty").getAttribute("title")).toContain("bounty-equivalent");
    expect(within(article).getByText("$75,000")).toBeTruthy();
  });
});
