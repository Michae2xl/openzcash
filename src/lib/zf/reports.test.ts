import { describe, expect, it } from "vitest";
import {
  ANNUAL_REVIEWS,
  QUARTERLY_REPORTS,
  firstQuarterly,
  formatDay,
  latestQuarterly,
  quarterLabel,
  quarterRows,
} from "./reports";

describe("ZF transparency reports", () => {
  it("links only to zfnd.org over https", () => {
    const urls = [
      ...QUARTERLY_REPORTS.flatMap((r) => [r.post, r.pdf].filter((u): u is string => !!u)),
      ...ANNUAL_REVIEWS.map((r) => r.url),
    ];
    for (const url of urls) {
      const u = new URL(url);
      expect(u.protocol).toBe("https:");
      expect(u.hostname).toBe("zfnd.org");
    }
  });

  it("holds one report per quarter, each published after its quarter began", () => {
    const labels = QUARTERLY_REPORTS.map(quarterLabel);
    expect(new Set(labels).size).toBe(labels.length);
    for (const r of QUARTERLY_REPORTS) {
      const start = `${r.year}-${String((r.quarter - 1) * 3 + 1).padStart(2, "0")}-01`;
      expect(r.published > start, quarterLabel(r)).toBe(true);
      expect(r.published).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("finds the first and the latest report whatever the order", () => {
    const shuffled = [...QUARTERLY_REPORTS].reverse();
    expect(latestQuarterly(shuffled)).toMatchObject({ year: 2026, quarter: 2 });
    expect(firstQuarterly(shuffled)).toMatchObject({ year: 2020, quarter: 1 });
    expect(latestQuarterly([])).toBeNull();
  });

  it("walks every quarter between the first and the latest, keeping gaps as empty rows", () => {
    const rows = quarterRows();
    expect(rows[0]).toMatchObject({ year: 2026, quarter: 2 });
    expect(rows.at(-1)).toMatchObject({ year: 2020, quarter: 1 });
    expect(rows).toHaveLength(26);
    const gaps = rows.filter((r) => r.report === null).map(quarterLabel);
    expect(gaps).toEqual(["Q4 2020", "Q3 2020"]);
    expect(quarterRows([])).toEqual([]);
  });

  it("writes days as 6 Aug 2026", () => {
    expect(formatDay("2026-08-06")).toBe("6 Aug 2026");
    expect(formatDay("2020-04-17")).toBe("17 Apr 2020");
  });
});
