import Link from "next/link";
import { SourceRefresh } from "@/components/source-refresh";
import { ACTIVE_CYCLE, cycleHref } from "@/lib/coinholder/cycles";
import { Q4_QUESTIONS, type Q4LivePart } from "@/lib/coinholder/q4-live";
import { CycleTimeline } from "./cycle-view";
import { Stat } from "./stat";
import { LiveBoard, PartSource, ProposalPicker, RefreshShares } from "./live-board";
import base from "./coinholders.module.css";
import styles from "./live-voting.module.css";

const requested = Q4_QUESTIONS.reduce((sum, q) => sum + q.usd, 0);

export function LiveVoting({ parts }: { parts: Q4LivePart[] }) {
  return <>
    <SourceRefresh pauseWhileTyping={false} />
    <section className={base.roundCard} aria-labelledby="live-round">
      <div className={base.roundTop}>
        <h2 id="live-round" className={base.status} style={{ margin: 0 }}>Voting open</h2>
        <p className={base.roundLinks}>
          <Link href={ACTIVE_CYCLE.href}>Proposals →</Link>
          <Link href={cycleHref("activity")}>Voting activity →</Link>
          <a href="https://zecblock.com/governance" target="_blank" rel="noreferrer">ZecBlock guide ↗</a>
        </p>
      </div>
      <p className={`${base.roundSummary} ${styles.summary}`}>
        Complete both ballots in your wallet by <strong>December 29 at 20:00 UTC</strong>.
      </p>
      <CycleTimeline outcome />
      <div className={`${base.stats} ${base.flush} ${styles.stats}`}>
        <Stat label="Proposals" value={Q4_QUESTIONS.length} />
        <Stat label="Requested" value={`$${requested.toLocaleString("en-US")}`} sub="Including FPF renewal" />
        <Stat label="Quorum required" value="420,000" unit="ZEC" sub="Per proposal" />
      </div>
    </section>
    <ProposalPicker />
    <section aria-labelledby="live-shares">
      <div className={styles.toolbar}>
        <h2 id="live-shares" className={base.cardTitle}>Revealed shares</h2>
        <div><span>Checks every minute</span><RefreshShares /></div>
      </div>
      {parts.some((p) => p.status !== "current") && <p className={styles.warning} role="status">
        {parts.every((p) => !p.counts) ? "Shares unavailable" : "Some counts are stale or unavailable"}
      </p>}
      <p className={base.voteMissing}>One vote can produce several shares. ZEC weights and outcomes stay private until the final tally.</p>
      <details className={styles.explainer}>
        <summary>What is a share?</summary>
        <p>A share is an encrypted piece of a vote. Your wallet can reveal the pieces at different times.
          Each bar shows the distribution of revealed shares for one proposal, including abstentions.
          Three Accept shares out of four means 75% of the shares. The number of voters and their balances remain unknown.{" "}
          <a href="https://forum.zcashcommunity.com/t/the-coinholder-voting-chain/56925" target="_blank" rel="noreferrer">How the voting chain works ↗</a>
        </p>
      </details>
      <LiveBoard parts={parts} />
    </section>
    <details className={base.more}>
      <summary>Counting rules and sources</summary>
      <ul className={base.bullets}>
        <li>Once the quorum is met, Accept must outweigh Reject and Lower amount combined. Abstain counts toward quorum only. Skipping a question leaves it unanswered.</li>
        <li>The FPF renewal offers only Accept and Reject.</li>
        <li>Both ballots use snapshot block 3,685,010. The wallet lists 23 proposals on one ballot and 32 on the other.</li>
      </ul>
      {parts.map((source) => <PartSource key={source.part} source={source} />)}
    </details>
  </>;
}
