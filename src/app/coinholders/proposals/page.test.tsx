import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backOf, placeOf } from "@/lib/design-routes";
import { Q4, Q4_ARCHIVE_HREF } from "@/lib/coinholder/q4";
import { Q4_RESULTS_AT, Q4_RESULTS_URL } from "@/lib/coinholder/cycles";
import { retainedCryppitProposal } from "@/lib/coinholder/cryppit-review";
import config from "../../../../next.config";
const reader = vi.hoisted(() => ({ readQ4: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/coinholder/q4-server", () => reader);
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({ refresh: vi.fn() }), notFound: () => { throw new Error("NEXT_NOT_FOUND"); } }));
import Page from "./page";
import Detail from "./[number]/page";
import { GET } from "@/app/api/coinholders/proposals/route";

describe("Q4 entry and source failure", () => {
  beforeEach(() => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-11-23T12:00:00Z"));
  });
  afterEach(() => vi.restoreAllMocks());
  it("shows the closed state and links to results without loading the old GitHub intake", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse(Q4_RESULTS_AT));
    reader.readQ4.mockClear();
    const html = renderToStaticMarkup(await Page());
    expect(html).toContain("No open proposals");
    expect(html).toContain('href="/coinholders/results?round=q4-2026"');
    expect(html).toContain('href="/coinholders/results?round=all"');
    expect(html).toContain(`href="${Q4_ARCHIVE_HREF}"`);
    expect(html).not.toMatch(/2027 Renewal|No proposals yet|Submit proposal|Ready for vote|<article/);
    expect(reader.readQ4).not.toHaveBeenCalled();
  });
  it.each(["unavailable", "current"] as const)("keeps all 55 decisions with %s GitHub data, including FPF once", async status => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse(Q4_RESULTS_AT));
    reader.readQ4.mockResolvedValue({ status, proposals: status === "current" ? [] : null, fetchedAt: null });
    const html = renderToStaticMarkup(await Page({ searchParams: Promise.resolve({ round: Q4.id }) }));
    expect(html).toContain("Q4 2026 archive");
    expect(html).toContain("$5,867,355");
    expect(html).toContain("$1,771,880");
    expect(html.match(/<article/g)).toHaveLength(55);
    expect(html.match(/data-outcome="funded"/g)).toHaveLength(11);
    expect(html.match(/data-outcome="rejected"/g)).toHaveLength(44);
    expect(html).not.toMatch(/Proposals are temporarily unavailable|No proposals yet|Submit proposal|Ready for vote|Awaiting publication/);
    const response = await GET();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({
      status: "published", resultsUrl: Q4_RESULTS_URL, submissionsOpen: false,
      totals: { requestedUsdCents: 580_935_500, missingAmounts: 0 },
      ballotTotals: { proposals: 55, approved: 11, requestedUsdCents: 586_735_500, approvedUsdCents: 177_188_000 },
    });
    expect(body.proposals).toHaveLength(54);
    expect(body.proposals[0]).toMatchObject({ number: 93, result: { part: 1, question: 1, decision: "rejected" } });
    expect(body.proposals[23]).toMatchObject({ number: 107, result: { part: 2, question: 1, decision: "approved" } });
    expect(body.administration).toHaveLength(1);
    expect(body.administration[0].result.tallyZec).toEqual({ approve: 1_622_818.5, reject: 4_595.75 });
    expect(body.administration[0].result.verifyUrl).toBe("/coinholders/verify/q4-2026/fpf");
  });
  it("shows a proposal's final outcome independent of the largest single option", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse(Q4_RESULTS_AT));
    reader.readQ4.mockResolvedValue({ status: "unavailable", fetchedAt: null, proposals: null });
    const html = renderToStaticMarkup(await Detail({ params: Promise.resolve({ number: "94" }) }));
    expect(html).toContain(">Approved<");
    expect(html).toContain("95.91%");
    expect(html).toContain("1,596,610.375");
    expect(html).toContain("Final ZEC by option");
    expect(html).toContain("Revealed shares by option");
    expect(html).toContain('href="/coinholders/verify/q4-2026/94"');
    expect(html).toContain('href="/coinholders/results?round=q4-2026#part-2-q26"');
    expect(html).toContain(`href="${Q4_ARCHIVE_HREF}"`);
    expect(html).not.toMatch(/Voting open|Awaiting published results/);
    reader.readQ4.mockClear();
    const fpf = renderToStaticMarkup(await Detail({ params: Promise.resolve({ number: "fpf" }) }));
    expect(reader.readQ4).not.toHaveBeenCalled();
    expect(fpf).toContain("1,622,818.5");
    expect(fpf).toContain("4,595.75");
    expect(fpf).toContain('href="/coinholders/verify/q4-2026/fpf"');
    expect(fpf).toContain('href="/coinholders/results?round=q4-2026#part-2-q32"');
    expect(fpf).toContain("only Accept and Reject");
    await expect(Detail({ params: Promise.resolve({ number: "10000" }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });
  it("keeps the list and details in the Coinholder navigation", () => {
    expect(placeOf(Q4.href)?.app.id).toBe("coinholders");
    expect(Q4.href).toBe("/coinholders/proposals");
    expect(placeOf(Q4.href)?.page?.label).toBe("Proposals");
    expect(backOf(`${Q4.href}/70`)).toEqual({ href: Q4.href, label: "Proposals" });
  });
  it("only redirects known historical rounds, leaving the new Q4 page reachable", async () => {
    const redirects = await config.redirects!();
    expect(redirects).toContainEqual({ source: "/coinholders/q3-2026", destination: "/coinholders/results?round=q3-2026", permanent: true });
    expect(redirects).toContainEqual({ source: "/coinholders/q4-2026", destination: "/coinholders/proposals", permanent: true });
    expect(redirects).toContainEqual({ source: "/coinholders/q4-2026/:number", destination: "/coinholders/proposals/:number", permanent: true });
    expect(redirects.some((r) => r.source === Q4.href || r.source.includes("/coinholders/:round"))).toBe(false);
  });
  it("shows unavailable instead of a zero count and the API returns 503", async () => {
    reader.readQ4.mockResolvedValue({ status: "unavailable", fetchedAt: null, proposals: null });
    const html = renderToStaticMarkup(await Page());
    expect(html).toContain("Proposals are temporarily unavailable");
    expect(html).not.toContain("No proposals yet");
    expect(html).toContain("2027 Renewal");
    expect(html).not.toContain("0 grant applications");
    const response = await GET();
    expect(response.status).toBe(503);
    expect((await response.json()).totals).toBeNull();
    const detail = renderToStaticMarkup(await Detail({ params: Promise.resolve({ number: "70" }) }));
    expect(detail).toContain("This submission could not be checked");
  });
  it("offers the form only while submissions are open, then says they are closed", async () => {
    reader.readQ4.mockResolvedValue({ status: "current", fetchedAt: "2026-10-30T12:00:00Z", proposals: [] });
    const clock = vi.spyOn(Date, "now").mockReturnValue(Date.parse(Q4.submissionsOpen));
    const open = renderToStaticMarkup(await Page());
    expect(open).toContain("Submit proposal");
    expect(open).toContain("Submissions are open for the next coinholder vote.");
    clock.mockReturnValue(Date.parse(Q4.submissionsClose) + 1);
    const closed = renderToStaticMarkup(await Page());
    expect(closed).not.toContain("Submit proposal");
    expect(closed).toContain("Submissions are closed. Community review opens Nov 16.");
    expect(closed).toContain('data-pose="stand"');
    clock.mockRestore();
  });
  it("distinguishes a checked empty list from source failure", async () => {
    reader.readQ4.mockResolvedValue({ status: "current", fetchedAt: "2026-10-30T12:00:00Z", proposals: [] });
    expect(renderToStaticMarkup(await Page())).toContain("No proposals yet");
    expect((await GET()).status).toBe(200);
  });
  it("adds FPF's forum administration request to the count and total, listed apart from GitHub applications", async () => {
    const proposal = { number: 70, title: "Maya integration", url: "https://github.com/example/70", applicant: "example", organization: null, category: null, summary: null, requestedUsdCents: 5_000_000, createdAt: "2026-11-01T12:00:00Z", updatedAt: "2026-11-01T12:00:00Z", body: "" };
    reader.readQ4.mockResolvedValue({ status: "current", fetchedAt: "2026-11-17T12:00:00Z", proposals: [proposal, { ...proposal, number: 71, requestedUsdCents: 1_000_000 }] });
    const html = renderToStaticMarkup(await Page());
    expect(html).toMatch(/<dt>Proposals<\/dt><dd>3<\/dd>/);
    expect(html).toContain("$118,000");
    expect(html).toContain("Program administration");
    expect(html).toContain("Not a retroactive grant");
    expect(html).toContain("2027 Renewal");
    expect(html).toContain("$58,000");
    expect(html).toContain("forum.zcashcommunity.com/t/proposal-funding-fpf-s-administrative-operational-role-for-the-coinholder-directed-retroactive-grants-program-2027-renewal/59063");
    const body = await (await GET()).json();
    expect(body.proposals).toHaveLength(2);
    expect(body.totals.requestedUsdCents).toBe(6_000_000);
    expect(body.administration).toEqual([expect.objectContaining({ id: "fpf-admin-2027", requestedUsdCents: 5_800_000, applicant: "Financial Privacy Foundation (FPF)" })]);
  });
  it("shows the hidden application's source, provisional status and request in the page and API", async () => {
    const fetchedAt = "2026-11-23T12:00:00Z";
    const cryppit = retainedCryppitProposal(Date.parse(fetchedAt))!;
    reader.readQ4.mockResolvedValue({ status: "current", fetchedAt, proposals: [cryppit] });
    const list = renderToStaticMarkup(await Page());
    expect(list).toContain("$74,000");
    expect(list).toContain("Provisionally listed by FPF");
    const detail = renderToStaticMarkup(await Detail({ params: Promise.resolve({ number: "87" }) }));
    expect(detail).toContain("$16,000");
    expect(detail).toContain('href="' + cryppit.url + '"');
    expect(detail).toContain('href="' + cryppit.reviewDecisionUrl + '"');
    expect(detail).not.toContain("Ready for vote");
    const api = await (await GET()).json();
    expect(api.proposals).toEqual([expect.objectContaining({ number: 87, reviewDecisionUrl: cryppit.reviewDecisionUrl })]);
    expect(api.totals).toEqual({ requestedUsdCents: 1_600_000, missingAmounts: 0 });
  });
});
