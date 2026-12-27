/**
 * What the Zcash Foundation has published about how it is run: its Form 990
 * and audited financial statements for each fiscal year, its plans, and its
 * governing documents and policies. Kept by hand; every row links to the
 * Foundation's own file or page (or to the ZIP and forum post it points to),
 * read against zfnd.org ("Committed to Transparency") on the review date.
 * No figure from inside a document is repeated here.
 */

export const DOCUMENTS_SOURCE = {
  name: "zfnd.org, Committed to Transparency",
  url: "https://zfnd.org/",
  reviewed: "2026-12-18",
} as const;

const WP = "https://zfnd.org/wp-content/uploads";

const FORM_990: Record<number, string> = {
  2025: "https://zfnd.org/images/blog/ZCASH-25-990-PUBLIC.pdf",
  2024: "https://zfnd.org/images/blog/ZCASH-24-990-PUBLIC.pdf",
  2023: `${WP}/2025/02/ZCASH-23-990-PUBLIC.pdf`,
  2022: `${WP}/2023/11/ZCASH-22-990-PUBLIC.pdf`,
  2021: `${WP}/2022/11/ZCASH-21-990-PUBLIC.pdf`,
  2020: `${WP}/2021/12/ZCASH-20-990-PUBLIC.pdf`,
  2019: `${WP}/2021/12/ZCASH-19-990-PUBLIC-DISCLOSURE.pdf`,
  2018: `${WP}/2021/12/Zcash-Foundation-2018-Form-990.pdf`,
  2017: `${WP}/2021/12/Zcash-Foundation-2017-Form-990.pdf`,
};

const AUDITED_STATEMENTS: Record<number, string> = {
  2025: "https://zfnd.org/images/blog/ZCash-25-FS-Final.pdf",
  2024: `${WP}/2025/11/ZCash-24-FS-Final.pdf`,
  2023: `${WP}/2024/11/ZCash-23-FS-Final.pdf`,
  2022: `${WP}/2024/11/ZCash-22-FS-Final.pdf`,
  2021: `${WP}/2023/01/ZCash-21-FS-Final.pdf`,
  2020: `${WP}/2022/06/Zcash-20-FS-Final_merged.pdf`,
  2019: `${WP}/2021/12/Zcash-Foundation-2019-audit-public.pdf`,
  2018: `${WP}/2021/12/Zcash-Foundation-2018-Audit.pdf`,
};

export type AnnualFiling = { year: number; form990?: string; audit?: string };

/** Form 990 and audited statements side by side, one row per fiscal year, newest first. */
export function annualFilings(): AnnualFiling[] {
  const years = new Set([...Object.keys(FORM_990), ...Object.keys(AUDITED_STATEMENTS)].map(Number));
  return [...years]
    .sort((a, b) => b - a)
    .map((year) => ({ year, form990: FORM_990[year], audit: AUDITED_STATEMENTS[year] }));
}

export type DocLink = { title: string; url: string; when?: string; pdf?: boolean };

export const PLANS: DocLink[] = [
  {
    title: "Zcash Foundation 2026: Stewardship and Innovation",
    when: "2026",
    url: "https://forum.zcashcommunity.com/t/zcash-foundation-2026-stewardship-and-innovation/54477",
  },
  { title: "ZF 2025 Roadmap", when: "2025", url: `${WP}/2025/05/ZF-2025-Roadmap.pdf`, pdf: true },
];

export const GOVERNING_DOCUMENTS: DocLink[] = [
  { title: "Certificate and Accepted Articles", url: `${WP}/2024/10/ZF_Certificate_of_Incorporation_Amended_8_24.pdf`, pdf: true },
  { title: "Bylaws", url: `${WP}/2021/12/Zcash-Foundation-Bylaws.pdf`, pdf: true },
  { title: "Bylaws Amendment 1", url: "https://zfnd.org/bylaws-amendment-1/" },
  { title: "Bylaws Amendment 2", url: "https://zfnd.org/bylaws-amendment-2/" },
  { title: "Bylaws Amendment 3", url: "https://zfnd.org/bylaws-amendment-3/" },
  { title: "Bylaws Amendment 4", url: "https://zfnd.org/bylaws-amendment-4/" },
  { title: "Form 1023", url: `${WP}/2021/12/Zcash-Foundation-1023.pdf`, pdf: true },
  { title: "IRS Non-Profit Determination Letter", url: `${WP}/2021/12/Zcash-Foundation-IRS-Non-Profit-Determination-Letter.pdf`, pdf: true },
  { title: "W-9", url: `${WP}/2021/12/Zcash-Foundation-W-9.pdf`, pdf: true },
  { title: "ZIP 1014: Establishing a Dev Fund for ECC, ZF, and Major Grants", url: "https://zips.z.cash/zip-1014" },
];

export const POLICIES: DocLink[] = [
  { title: "Zcash Trademark Policy", url: "https://zfnd.org/zcash-trademark-policy/" },
  {
    title: "Trademark Donation and License Agreement, with Electric Coin Company",
    url: `${WP}/2022/06/Trademark-Agreement-ZF_ECC_notarized-pages-and-signed.pdf`,
    pdf: true,
  },
  { title: "Zcash Community Advisory Panel: rules and membership criteria", url: "https://zfnd.org/zcash-community-advisory-panel/" },
  { title: "Protocol agreements and major decisions", url: "https://zfnd.org/protocol-agreements-and-major-decisions/" },
];

export function yearSpan(years: number[]): string {
  if (years.length === 0) return "";
  const lo = Math.min(...years);
  const hi = Math.max(...years);
  return lo === hi ? String(lo) : `${lo} to ${hi}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "18 Dec 2026". */
export function formatDay(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[(m ?? 1) - 1]} ${y}`;
}
