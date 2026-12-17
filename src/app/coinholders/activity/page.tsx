import Link from "next/link";
import { redirect } from "next/navigation";
import { Q4_QUESTIONS, q4ProposalHref } from "@/lib/coinholder/q4-live";
import { ACTIVE_CYCLE, cycleHref, Q4_ANNOUNCED_AT, roundParam } from "@/lib/coinholder/cycles";
import { Q4Dashboard } from "./q4-dashboard";
import { CycleTab, PendingCycle } from "../cycle-view";
import { RoundTabsNav } from "../round-tabs";
import styles from "../coinholders.module.css";
import { PROGRAM } from "@/lib/coinholder/program";
import { readCoinholderDashboard } from "@/lib/coinholder/analytics/server";
import { CoinholderDashboardView } from "@/components/coinholder-analytics/dashboard";
import { pageMetadata } from "@/lib/seo/page-metadata";
import "../analytics.css";

export const dynamic = "force-dynamic";
export const metadata = pageMetadata({
  title: `Voting activity · ${PROGRAM.officialName} · OpenZcash`,
  description: "Follow the current Coinholder round and explore recorded casts, revealed shares and final ZEC weights from previous rounds.",
  path: "/coinholders/activity",
  card: { title: "Voting activity", stat: ACTIVE_CYCLE.label },
});

// Activity archives only exist for Q3; other historical rounds remain in Results and Verify.
const ARCHIVED_ROUND = { id: "q3-2026", label: "Q3 2026" };

function hasActivity(now = Date.now()) {
  return ACTIVE_CYCLE.id === "q4-2026" && now >= Date.parse(Q4_ANNOUNCED_AT);
}

async function currentActivity() {
  if (!hasActivity()) return null;
  const { readQ4Activity } = await import("@/lib/coinholder/q4-activity");
  return readQ4Activity();
}

export default async function CoinholderActivityPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const id = roundParam(params.round);
  // Preserve shared links from before the activity and proposal views merged.
  if ((!id || id === "q4-2026") && hasActivity()) {
    const slug = roundParam(params.proposal);
    const question = Q4_QUESTIONS.find(q => String(q.issue ?? "fpf") === slug);
    if (question) {
      const rest = new URLSearchParams();
      for (const [key, values] of Object.entries(params)) {
        if (values === undefined || key === "round" || key === "proposal") continue;
        for (const value of Array.isArray(values) ? values : [values]) rest.append(key, value);
      }
      redirect(q4ProposalHref(question) + (rest.size ? "?" + rest.toString() : ""));
    }
  }
  const archived = id === ARCHIVED_ROUND.id;
  const current = archived ? ARCHIVED_ROUND.id : ACTIVE_CYCLE.id;
  const navigation = <RoundTabsNav current={current}>
      <CycleTab view="activity" current={current} />
      <Link href={cycleHref("activity", ARCHIVED_ROUND.id)} scroll={false} className={styles.tab} aria-current={archived ? "page" : undefined}>{ARCHIVED_ROUND.label}</Link>
    </RoundTabsNav>;
  const live = archived ? null : await currentActivity();
  return <div className={styles.page}>
    <header className={styles.head}><h1 className={styles.title}>Voting activity</h1></header>
    {archived
      ? <CoinholderDashboardView initial={await readCoinholderDashboard()} embedded navigation={navigation} />
      : live ? <Q4Dashboard data={live} navigation={navigation} /> : <>{navigation}<PendingCycle view="activity" /></>}
  </div>;
}
