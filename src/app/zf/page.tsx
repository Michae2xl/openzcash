import {
} from "@/components/workspace";
import { Suspense } from "react";
import { OrgUpdates } from "@/components/org-updates";
import { getFoundationUpdates } from "@/lib/org-updates/forum";
import { Badge, Card } from "@/components/ui";
import { OrgHeader } from "@/components/org-header";
import { IconUsers } from "@/components/icons";
import { ZfReports } from "@/components/zf-reports";
import { QUARTERLY_REPORTS, firstQuarterly, formatDay, latestQuarterly, quarterLabel } from "@/lib/zf/reports";
import { ZcapTable } from "@/components/zcap-table";
import { getZcapMembers, ZCAP_SHEET_URL } from "@/lib/zcap/members";
import { pageMetadata } from "@/lib/seo/page-metadata";

export const dynamic = "force-dynamic";
export const metadata = pageMetadata({
  title: "Zcash Foundation · OpenZcash",
  description:
    "Live engineering updates, Zebra releases and announcements from the Foundation forum, plus every quarterly transparency report and the Zcon conference series.",
  path: "/zf",
});

const FORUM_CATEGORY =
  "https://forum.zcashcommunity.com/c/ecosystem-updates/foundation/21";

type Zcon = {
  name: string;
  when: string;
  location: string;
  url: string;
  theme?: string;
  upcoming?: boolean;
};

// The Zcon conference series, organized by the Zcash Foundation. Newest first.
const ZCONS: Zcon[] = [
  {
    name: "Zcon7",
    when: "Oct 27–29, 2026",
    location: "Cancún, Mexico",
    url: "https://zfnd.org/zcon7/",
    upcoming: true,
  },
  {
    name: "Zcon VI",
    when: "Mar 4–7, 2025",
    location: "Virtual",
    url: "https://zfnd.org/zconvi/",
  },
  {
    name: "Zcon V",
    when: "Mar 6–10, 2024",
    location: "Virtual",
    theme: "Zcash: Unified",
    url: "https://zfnd.org/zconv/",
  },
  {
    name: "Zcon IV",
    when: "Jul 30–Aug 1, 2023",
    location: "Barcelona, Spain",
    theme: "The Future Has Not Been Written",
    url: "https://zfnd.org/zcon4/",
  },
  {
    name: "Zcon3",
    when: "Aug 7–9, 2022",
    location: "Las Vegas, USA",
    theme: "Code Alone Doesn't Cut It",
    url: "https://zfnd.org/zcon3-3/",
  },
  {
    name: "Zcon2Lite",
    when: "2021",
    location: "Virtual",
    url: "https://zfnd.org/zcon/",
  },
  {
    name: "Zcon1",
    when: "Jun 22-24, 2019",
    location: "Split, Croatia",
    url: "https://zfnd.org/zcon/",
  },
  {
    name: "Zcon0",
    when: "Jun 26–28, 2018",
    location: "Montréal, Canada",
    url: "https://zfnd.org/zcon0/",
  },
];

async function LiveUpdates() {
  const updates = await getFoundationUpdates(24);
  return (
    <OrgUpdates
      updates={updates}
      title="Latest from the Foundation"
      sourceUrl="https://forum.zcashcommunity.com/c/ecosystem-updates/foundation/21"
      sourceLabel="Foundation forum"
      empty="The forum did not respond. Try again shortly."
    />
  );
}

export default async function ZfPage() {
  const latest = latestQuarterly();
  const first = firstQuarterly();
  const zcap = await getZcapMembers();

  return (
    <>
      <OrgHeader
        name="Zcash Foundation"
        logo="/logos/ecosystem/zcash-foundation.png"
        tagline="Live engineering updates, Zebra releases and announcements from the Foundation forum, plus every quarterly transparency report and the Zcon conference series."
        links={[
          { href: "https://zfnd.org/", label: "zfnd.org" },
          { href: FORUM_CATEGORY, label: "Foundation on the forum" },
          { href: "https://github.com/ZcashFoundation", label: "GitHub · ZcashFoundation" },
        ]}
        stats={[
          {
            label: "Quarterly reports",
            value: String(QUARTERLY_REPORTS.length),
            sub: first && latest ? `${quarterLabel(first)} to ${quarterLabel(latest)}` : "listed below",
          },
          { label: "ZCAP members", value: String(zcap.length), sub: "the panel that elects ZCG" },
          {
            label: "Latest report",
            value: latest ? formatDay(latest.published) : "n/a",
            sub: latest ? `${quarterLabel(latest)}, publication date` : "publication date",
          },
          { label: "Projects", value: "4", sub: "Zebra, FROST, Z3, Zeeder" },
        ]}
      />
      <>
        <Suspense
          fallback={
            <div className="mb-6 rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-600 shadow-sm">
              Loading the latest Foundation updates...
            </div>
          }
        >
          <div className="mb-6">
            <LiveUpdates />
          </div>
        </Suspense>

        <a
          href={FORUM_CATEGORY}
          target="_blank"
          rel="noreferrer"
          className="block"
        >
          <Card interactive className="mb-6">
            <p className="text-[11px] font-medium uppercase tracking-wider text-stone-600">
              Community forum
            </p>
            <p className="mt-1 text-sm font-medium text-stone-900">
              Zcash Foundation category
            </p>
            <p className="mt-1 text-xs text-stone-600">
              Full archive of Foundation reports, updates and announcements.
            </p>
          </Card>
        </a>

        <ZfReports />

        <h2 className="mb-3 mt-8 flex items-center gap-2 text-sm font-semibold text-stone-700">
          Zcon conferences
          <Badge tone="amber">next · Zcon7 · Cancún</Badge>
        </h2>

        <Card className="space-y-1 p-2">
          {ZCONS.map((z) => (
            <a
              key={z.name}
              href={z.url}
              target="_blank"
              rel="noreferrer"
              className={`flex items-center gap-3 rounded-lg px-3 py-3 transition hover:bg-stone-100 ${
                z.upcoming
                  ? "bg-amber-500/[0.07] ring-1 ring-inset ring-amber-500/25"
                  : ""
              }`}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-700">
                <IconUsers className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-medium text-stone-900">
                  {z.name}
                  {z.upcoming ? <Badge tone="amber">Upcoming</Badge> : null}
                </p>
                <p className="truncate text-xs text-stone-600">
                  {z.location}
                  {z.theme ? ` · “${z.theme}”` : ""}
                </p>
              </div>
              <span className="shrink-0 text-xs text-stone-600 tnum">
                {z.when}
              </span>
            </a>
          ))}
        </Card>

        <h2 className="mb-3 mt-8 flex items-center gap-2 text-sm font-semibold text-stone-700">
          Community Advisory Panel (ZCAP)
          {zcap.length > 0 ? (
            <Badge tone="amber">{zcap.length} members</Badge>
          ) : null}
        </h2>
        <p className="mb-3 text-xs text-stone-600">
          The volunteer panel that advises the Foundation and votes in ZCG
          elections.{" "}
          <a
            href={ZCAP_SHEET_URL}
            target="_blank"
            rel="noreferrer"
            className="text-amber-700 underline decoration-amber-500/40 underline-offset-2 hover:text-amber-800"
          >
            Public roster ↗
          </a>
        </p>

        {zcap.length > 0 ? (
          <ZcapTable members={zcap} />
        ) : (
          <Card>
            <p className="text-sm text-stone-600">
              Roster temporarily unavailable. The public sheet may be
              unreachable; it refreshes automatically.
            </p>
          </Card>
        )}
      </>
    </>
  );
}
