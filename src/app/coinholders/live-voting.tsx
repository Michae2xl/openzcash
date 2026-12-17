import Link from "next/link";
import { SourceRefresh } from "@/components/source-refresh";
import { ACTIVE_CYCLE, Q4_ANNOUNCEMENT, cycleHref } from "@/lib/coinholder/cycles";
import { Q4_QUESTIONS, type Q4LivePart } from "@/lib/coinholder/q4-live";
import { CycleTimeline } from "./cycle-view";
import { Stat } from "./stat";
import { ActivityCharts, LiveBoard, RefreshShares } from "./live-board";
import base from "./coinholders.module.css";
import styles from "./live-voting.module.css";

const requested = Q4_QUESTIONS.reduce((sum, q) => sum + q.usd, 0);

export function LiveVoting({ parts, activity = false }: { parts: Q4LivePart[]; activity?: boolean }) {
  return <>
    <SourceRefresh pauseWhileTyping={false} />
    <section className={base.roundCard} aria-labelledby="live-round">
      <div className={base.roundTop}>
        <h2 id="live-round" className={base.status} style={{ margin: 0 }}>{ACTIVE_CYCLE.label} · Voting open</h2>
        <p className={base.roundLinks}>
          <Link href={ACTIVE_CYCLE.href}>Proposals →</Link>
          {activity ? <Link href={cycleHref("results")}>All ballot questions →</Link>
            : <Link href={cycleHref("activity")}>Voting activity →</Link>}
          <a href="https://zecblock.com/governance" target="_blank" rel="noreferrer">How to vote ↗</a>
        </p>
      </div>
      <p className={`${base.roundSummary} ${styles.summary}`}>
        Cast your vote in both parts by <strong>December 29 at 20:00 UTC</strong>.
        Each vote can produce multiple shares. Revealed shares show activity only.
        The final tally will determine ZEC weights, quorum and outcomes.
      </p>
      {!activity && <CycleTimeline outcome />}
      <div className={`${base.stats} ${base.flush} ${styles.stats}`}>
        <Stat label="Proposals" value={Q4_QUESTIONS.length} sub="Across two ballots" />
        <Stat label="Requested" value={`$${requested.toLocaleString("en-US")}`} sub="Including FPF renewal" />
        <Stat label="Quorum required" value="420,000" unit="ZEC" sub="Per proposal" />
        <Stat label="Snapshot block" value="3,685,010" sub="Both ballots" />
      </div>
    </section>
    <div className={styles.toolbar}>
      <h2 className={base.cardTitle}>Revealed shares</h2>
      <div><span>Checks every minute</span><RefreshShares /></div>
    </div>
    {activity ? <ActivityCharts parts={parts} /> : <LiveBoard parts={parts} />}
    <details className={base.more}>
      <summary>Counting rules and sources</summary>
      <ul className={base.bullets}>
        <li>Each count represents a revealed encrypted share. Share counts cannot tell us how many people voted or how much ZEC backs an option.</li>
        <li>Once the quorum is met, Accept must outweigh Reject and Lower amount combined. Abstain counts toward quorum only. Skipping a question leaves it unanswered.</li>
        <li>The FPF renewal is question 32 in Part 2 and offers only Accept and Reject.</li>
      </ul>
      <p className={base.sources}>
        <a href={Q4_ANNOUNCEMENT} target="_blank" rel="noreferrer">FPF rules ↗</a>
        {parts.map((p) => <a key={p.part} href={p.url} target="_blank" rel="noreferrer">Part {p.part} · Vote chain ↗</a>)}
      </p>
    </details>
  </>;
}
