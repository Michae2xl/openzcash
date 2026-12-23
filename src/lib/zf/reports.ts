/**
 * The Zcash Foundation's transparency reports: every quarterly report it
 * lists, with the day it was published, its post on zfnd.org and the PDF,
 * plus its annual reviews. Kept by hand, read against zfnd.org ("Committed to
 * Transparency" and each report's post) on the review date below.
 *
 * No figure from inside a report is repeated here. A quarter between the
 * first and the latest report with nothing listed is shown as "not listed",
 * never as late or missing.
 */

export const REPORTS_SOURCE = {
  name: "zfnd.org, Committed to Transparency",
  url: "https://zfnd.org/",
  reviewed: "2026-12-18",
} as const;

export type Quarter = 1 | 2 | 3 | 4;

export type QuarterlyReport = {
  year: number;
  quarter: Quarter;
  /** ISO day the post went up on zfnd.org. */
  published: string;
  post: string;
  pdf?: string;
};

const WP = "https://zfnd.org/wp-content/uploads";

export const QUARTERLY_REPORTS: QuarterlyReport[] = [
  { year: 2026, quarter: 2, published: "2026-08-06", post: "https://zfnd.org/zcash-foundation-q2-2026-report/", pdf: `${WP}/2026/08/Zcash-Foundation-Q2-2026-Report.pdf` },
  { year: 2026, quarter: 1, published: "2026-05-19", post: "https://zfnd.org/zcash-foundation-q1-2026-report/", pdf: `${WP}/2026/05/Zcash-Foundation-Q1-2026.pdf` },
  { year: 2025, quarter: 4, published: "2026-02-27", post: "https://zfnd.org/zcash-foundation-q4-2025-report/", pdf: `${WP}/2026/02/Zcash-Foundation-Q4-2025-Report.pdf` },
  { year: 2025, quarter: 3, published: "2025-11-17", post: "https://zfnd.org/the-zcash-foundations-q3-2025-report/", pdf: `${WP}/2025/11/Zcash-Foundation-Q3-2025-Quarterly-Report.pdf` },
  { year: 2025, quarter: 2, published: "2025-08-28", post: "https://zfnd.org/the-zcash-foundations-q2-2025-report/", pdf: `${WP}/2025/08/Zcash-Foundation-Q2-2025-Quarterly-Report.pdf` },
  { year: 2025, quarter: 1, published: "2025-05-06", post: "https://zfnd.org/the-zcash-foundations-q1-2025-report/", pdf: `${WP}/2025/05/Zcash-Foundation-Q1-2025-Report.pdf` },
  { year: 2024, quarter: 4, published: "2025-04-01", post: "https://zfnd.org/the-zcash-foundations-q4-2024-report/", pdf: `${WP}/2025/04/Zcash-Foundation-Q4-2024-Report.pdf` },
  { year: 2024, quarter: 3, published: "2025-01-20", post: "https://zfnd.org/the-zcash-foundations-q2-and-q3-2024-reports/", pdf: `${WP}/2025/01/Zcash_Foundation_Q3_2024_Report.pdf` },
  { year: 2024, quarter: 2, published: "2025-01-20", post: "https://zfnd.org/the-zcash-foundations-q2-and-q3-2024-reports/", pdf: `${WP}/2025/01/Zcash_Foundation_Q2_2024_Report.pdf` },
  { year: 2024, quarter: 1, published: "2024-09-06", post: "https://zfnd.org/the-zcash-foundations-q1-2024-report/", pdf: `${WP}/2024/09/Zcash-Foundation-Q1-2024-Report.pdf` },
  { year: 2023, quarter: 4, published: "2024-04-11", post: "https://zfnd.org/the-zcash-foundations-q4-2023-report/", pdf: `${WP}/2024/04/Zcash-Foundation-Q4-2023-Report.pdf` },
  { year: 2023, quarter: 3, published: "2023-12-18", post: "https://zfnd.org/the-zcash-foundations-q3-2023-report/", pdf: `${WP}/2023/12/Zcash-Foundation-Q3-2023-Report.pdf` },
  { year: 2023, quarter: 2, published: "2023-09-14", post: "https://zfnd.org/the-zcash-foundations-q2-2023-report/", pdf: `${WP}/2023/09/Zcash-Foundation-Q2-2023-Report.pdf` },
  { year: 2023, quarter: 1, published: "2023-05-22", post: "https://zfnd.org/q1-2023-report/", pdf: `${WP}/2023/05/Zcash-Foundation-Q1-2023-Report.pdf` },
  { year: 2022, quarter: 4, published: "2023-03-06", post: "https://zfnd.org/the-zcash-foundations-q4-2022-report/", pdf: `${WP}/2023/03/Zcash-Foundation-Q4-2022.pdf` },
  { year: 2022, quarter: 3, published: "2022-11-08", post: "https://zfnd.org/the-zcash-foundations-q3-2022-report/", pdf: `${WP}/2022/11/Zcash-Foundation-Q3-2022.pdf` },
  { year: 2022, quarter: 2, published: "2022-09-07", post: "https://zfnd.org/the-zcash-foundations-q2-2022-report/", pdf: `${WP}/2022/09/Zcash-Foundation-Q2-2022.pdf` },
  { year: 2022, quarter: 1, published: "2022-06-01", post: "https://zfnd.org/the-zcash-foundations-q1-2022-report/", pdf: `${WP}/2022/06/Zcash-Foundation-Q1-2022.pdf` },
  { year: 2021, quarter: 4, published: "2022-02-18", post: "https://zfnd.org/zcash-foundation-q4-2021-report/", pdf: `${WP}/2022/06/Zcash-Foundation-Q4-2.pdf` },
  { year: 2021, quarter: 3, published: "2021-11-17", post: "https://zfnd.org/the-zcash-foundations-q3-2021-report/", pdf: `${WP}/2021/12/ZF_Q3_2021_REPORT.pdf` },
  { year: 2021, quarter: 2, published: "2021-10-04", post: "https://zfnd.org/the-zcash-foundations-q2-2021-report/", pdf: `${WP}/2021/12/ZF_Q2_2021_REPORT.pdf` },
  { year: 2021, quarter: 1, published: "2021-09-27", post: "https://zfnd.org/the-zcash-foundations-q1-2021-report/", pdf: `${WP}/2021/12/ZF_Q1_2021_REPORT.pdf` },
  { year: 2020, quarter: 2, published: "2020-07-02", post: "https://zfnd.org/the-zcash-foundations-2020-q2-report/" },
  { year: 2020, quarter: 1, published: "2020-04-17", post: "https://zfnd.org/the-zcash-foundations-2020-q1-report/" },
];

export type AnnualReview = { title: string; year: number; url: string };

export const ANNUAL_REVIEWS: AnnualReview[] = [
  { title: "2025 Year in Review", year: 2025, url: "https://zfnd.org/zcash-foundation-2025-year-in-review/" },
  { title: "The Zcash Foundation's 2020 State of the Foundation", year: 2020, url: "https://zfnd.org/the-zcash-foundations-2020-state-of-the-foundation/" },
  { title: "The State of the Zcash Foundation in 2020", year: 2020, url: "https://zfnd.org/the-state-of-the-zcash-foundation-in-2020/" },
  { title: "The State of the Zcash Foundation in 2019", year: 2019, url: "https://zfnd.org/the-state-of-the-zcash-foundation-in-2019/" },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function quarterLabel(r: Pick<QuarterlyReport, "year" | "quarter">): string {
  return `Q${r.quarter} ${r.year}`;
}

function key(r: Pick<QuarterlyReport, "year" | "quarter">): number {
  return r.year * 4 + (r.quarter - 1);
}

export function latestQuarterly(reports: QuarterlyReport[] = QUARTERLY_REPORTS): QuarterlyReport | null {
  return reports.reduce<QuarterlyReport | null>((best, r) => (best === null || key(r) > key(best) ? r : best), null);
}

export function firstQuarterly(reports: QuarterlyReport[] = QUARTERLY_REPORTS): QuarterlyReport | null {
  return reports.reduce<QuarterlyReport | null>((best, r) => (best === null || key(r) < key(best) ? r : best), null);
}

export type QuarterRow = { year: number; quarter: Quarter; report: QuarterlyReport | null };

/**
 * Every quarter from the first report to the latest, newest first. A quarter
 * with no report listed carries `report: null`, so a gap stays visible.
 */
export function quarterRows(reports: QuarterlyReport[] = QUARTERLY_REPORTS): QuarterRow[] {
  const first = firstQuarterly(reports);
  const last = latestQuarterly(reports);
  if (!first || !last) return [];
  const rows: QuarterRow[] = [];
  for (let k = key(last); k >= key(first); k--) {
    const year = Math.floor(k / 4);
    const quarter = ((k % 4) + 1) as Quarter;
    rows.push({ year, quarter, report: reports.find((r) => r.year === year && r.quarter === quarter) ?? null });
  }
  return rows;
}

/** "6 Aug 2026". */
export function formatDay(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[(m ?? 1) - 1]} ${y}`;
}
