import { describe, expect, it } from "vitest";
import { GOVERNING_DOCUMENTS, PLANS, POLICIES, annualFilings, yearSpan } from "./documents";

const OFFICIAL_HOSTS = ["zfnd.org", "zips.z.cash", "forum.zcashcommunity.com"];

describe("ZF documents", () => {
  it("links only to the Foundation's own files, its ZIP and its forum post, over https", () => {
    const urls = [
      ...annualFilings().flatMap((f) => [f.form990, f.audit].filter((u): u is string => !!u)),
      ...[...PLANS, ...GOVERNING_DOCUMENTS, ...POLICIES].map((d) => d.url),
    ];
    for (const url of urls) {
      const u = new URL(url);
      expect(u.protocol).toBe("https:");
      expect(OFFICIAL_HOSTS).toContain(u.hostname);
    }
  });

  it("marks a link as PDF exactly when it points to a .pdf", () => {
    for (const d of [...PLANS, ...GOVERNING_DOCUMENTS, ...POLICIES]) {
      expect(!!d.pdf, d.title).toBe(d.url.toLowerCase().endsWith(".pdf"));
    }
  });

  it("pairs Form 990 and audited statements by fiscal year, newest first", () => {
    const rows = annualFilings();
    expect(rows[0]).toMatchObject({ year: 2025 });
    expect(rows[0].form990 && rows[0].audit).toBeTruthy();
    const y2017 = rows.find((r) => r.year === 2017)!;
    expect(y2017.form990).toBeTruthy();
    expect(y2017.audit).toBeUndefined();
    const years = rows.map((r) => r.year);
    expect(years).toEqual([...years].sort((a, b) => b - a));
  });

  it("spans years", () => {
    expect(yearSpan([2018, 2025, 2020])).toBe("2018 to 2025");
    expect(yearSpan([2021])).toBe("2021");
    expect(yearSpan([])).toBe("");
  });
});
