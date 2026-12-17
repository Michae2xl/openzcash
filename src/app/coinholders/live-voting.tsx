import Link from "next/link";
import { SourceRefresh } from "@/components/source-refresh";
import { ACTIVE_CYCLE, Q4_ANNOUNCEMENT, cycleHref } from "@/lib/coinholder/cycles";
import { Q4_QUESTIONS, type Q4LivePart } from "@/lib/coinholder/q4-live";
import { CycleTimeline } from "./cycle-view";
import { Stat } from "./stat";
import { ActivityChart, LiveBoard, PartSource, RefreshShares } from "./live-board";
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
          {activity ? <Link href={cycleHref("results")}>Results →</Link>
            : <Link href={cycleHref("activity")}>Voting activity →</Link>}
          <a href="https://zecblock.com/governance" target="_blank" rel="noreferrer">How to vote ↗</a>
        </p>
      </div>
      <p className={`${base.roundSummary} ${styles.summary}`}>
        Complete both ballots in your wallet by <strong>December 29 at 20:00 UTC</strong>.
        One vote can produce multiple shares. Voting weights in ZEC and outcomes remain private until the final tally.
      </p>
      {!activity && <CycleTimeline outcome />}
      <div className={`${base.stats} ${base.flush} ${styles.stats}`}>
        <Stat label="Proposals" value={Q4_QUESTIONS.length} sub="Open for voting" />
        <Stat label="Requested" value={`$${requested.toLocaleString("en-US")}`} sub="Including FPF renewal" />
        <Stat label="Quorum required" value="420,000" unit="ZEC" sub="Per proposal" />
      </div>
    </section>
    <div className={styles.toolbar}>
      <h2 className={base.cardTitle}>Revealed shares</h2>
      <div>
        {parts.some((p) => p.status !== "current") && <strong role="status">
          {parts.every((p) => !p.counts) ? "Shares unavailable" : "Some counts are stale or unavailable"}
        </strong>}
        <span>Checks every minute</span><RefreshShares />
      </div>
    </div>
    {activity ? <ActivityChart parts={parts} /> : <LiveBoard parts={parts} />}
    <details className={base.more}>
      <summary>Counting rules and sources</summary>
      <ul className={base.bullets}>
        <li>Each count represents a revealed encrypted share. Share counts cannot tell us how many people voted or how much ZEC backs an option.</li>
        <li>Once the quorum is met, Accept must outweigh Reject and Lower amount combined. Abstain counts toward quorum only. Skipping a question leaves it unanswered.</li>
        <li>The FPF renewal offers only Accept and Reject.</li>
        <li>Both ballots use snapshot block 3,685,010. The wallet lists 23 proposals on one ballot and 32 on the other.</li>
      </ul>
      {parts.map((source) => <PartSource key={source.part} source={source} />)}
      <p className={base.sources}>
        <a href={Q4_ANNOUNCEMENT} target="_blank" rel="noreferrer">FPF rules ↗</a>
      </p>
    </details>
  </>;
}
