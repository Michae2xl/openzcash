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
  description: "Explore recorded casts, revealed shares and final ZEC weights for Q4 and Q3 2026.",
  path: "/coinholders/activity",
  card: { title: "Voting activity", stat: ACTIVE_CYCLE.label },
});

// Earlier rounds used a different system and remain in Results and Verify.
const Q3_ROUND = { id: "q3-2026", label: "Q3 2026" };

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
  const q3 = id === Q3_ROUND.id;
  const current = q3 ? Q3_ROUND.id : ACTIVE_CYCLE.id;
  const navigation = <RoundTabsNav current={current}>
      <CycleTab view="activity" current={current} />
      <Link href={cycleHref("activity", Q3_ROUND.id)} scroll={false} className={styles.tab} aria-current={q3 ? "page" : undefined}>{Q3_ROUND.label}</Link>
    </RoundTabsNav>;
  const data = q3 ? null : await currentActivity();
  return <div className={styles.page}>
    <header className={styles.head}><h1 className={styles.title}>Voting activity</h1></header>
    {q3
      ? <CoinholderDashboardView initial={await readCoinholderDashboard()} embedded navigation={navigation} />
      : data ? <Q4Dashboard data={data} navigation={navigation} /> : <>{navigation}<PendingCycle view="activity" /></>}
  </div>;
}
