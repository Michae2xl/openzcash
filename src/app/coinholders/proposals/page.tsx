import Link from "next/link";
import { cycleHref, Q4_RESULTS_URL, q4ResultsPublished, q4VotingOpen, roundParam } from "@/lib/coinholder/cycles";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { readQ4 } from "@/lib/coinholder/q4-server";
import { Q4, Q4_ARCHIVE_HREF, READY_FOR_VOTE_LABEL, q4Phase, q4Timestamp, q4Totals, q4Usd } from "@/lib/coinholder/q4";
import { Q4_QUESTIONS } from "@/lib/coinholder/q4-live";
import { ballotTotals, proposalDirectory } from "@/lib/coinholder/q4-proposal-archive";
import { CycleCard, CycleIntro, CycleScene, CycleTimeline } from "../cycle-view";
import { SourceRefresh } from "@/components/source-refresh";
import { Proposals } from "./proposals";
import { SourceStatus } from "./source-status";
import { RefreshProposals } from "./refresh-proposals";
import base from "../coinholders.module.css";
import styles from "./proposals.module.css";

export const dynamic = "force-dynamic";
export const metadata = pageMetadata({ title: "Proposals · Coinholder Grants · OpenZcash", description: "Q4 2026 coinholder proposals, requested funding, voting decisions and final ZEC tallies.", path: Q4.href, card: { title: "Proposals", kicker: "Explore this round’s funding requests.", stat: Q4.label } });

type Props = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

function ClosedProposals() {
  return <div className={`${base.page} ${styles.page}`}>
    <header className={styles.head}><h1 className={base.title}>Proposals</h1></header>
    <CycleCard labelledBy="closed-round">
      <div className={styles.closed}>
        <div>
          <h2 id="closed-round">No open proposals</h2>
          <p>The Q4 2026 round has closed. Explore the results from previous rounds.</p>
          <nav aria-label="Previous rounds">
            <Link className={styles.primary} href={cycleHref("results", Q4.id)}>View Q4 2026 results <span aria-hidden>→</span></Link>
            <Link className={styles.primary} href={cycleHref("results", "all")}>All rounds</Link>
            <Link href={Q4_ARCHIVE_HREF} prefetch={false}>Browse {Q4_QUESTIONS.length} proposals</Link>
          </nav>
        </div>
        <CycleScene />
      </div>
    </CycleCard>
  </div>;
}

export default async function ProposalsPage({ searchParams }: Props = {}) {
  const query = await searchParams;
  const archive = roundParam(query?.round) === Q4.id || ["q", "topic", "sort", "outcome"].some(key => query?.[key]);
  if (q4ResultsPublished() && !archive) return <ClosedProposals />;
  const snapshot = await readQ4();
  const phase = q4Phase();
  const open = q4VotingOpen();
  const directory = await proposalDirectory(snapshot);
  const { proposals, administration } = directory;
  const results = q4ResultsPublished() ? ballotTotals(directory) : null;
  // The vote also carries program administration filed on the forum; count and total cover both.
  const ballot = proposals === null ? null : [...proposals, ...administration];
  const totals = ballot === null ? null : q4Totals(ballot);
  const amountUnspecified = totals !== null && totals.missingAmounts > 0 && totals.missingAmounts === ballot?.length;
  return (
    <div className={`${base.page} ${styles.page}`}>
      {!results && <SourceRefresh intervalMs={proposals?.some((p) => p.topicsPending) ? 30_000 : 300_000} />}
      <header className={styles.head}>
        <h1 className={base.title}>Proposals</h1>
        {open && <Link className={styles.primary} href={cycleHref("results")}>Live shares →</Link>}
        {results && <Link className={styles.primary} href={cycleHref("results")}>Results →</Link>}
        {phase.step === 0 ? <a href={Q4.applyUrl} target="_blank" rel="noreferrer" className={styles.primary}>Submit proposal <span aria-hidden>↗</span></a> : null}
      </header>

      <CycleCard labelledBy="current-round">
        <div className={styles.roundHead}>
          <CycleIntro id="current-round" />
          <CycleScene />
          <dl className={styles.metrics}>
            <div>
              <dt>Proposals</dt>
              <dd className={proposals === null ? styles.metricFallback : undefined}>{ballot === null ? "Unavailable" : ballot.length}</dd>
            </div>
            <div>
              <dt>{totals?.missingAmounts ? "Known requests" : "Total requested"}</dt>
              <dd className={totals === null || amountUnspecified ? styles.metricFallback : undefined}>
                {totals === null ? "Unavailable" : amountUnspecified ? "Not specified" : <>{q4Usd(totals.requestedUsdCents)}<small> USD</small></>}
              </dd>
            </div>
          </dl>
        </div>
        {totals?.missingAmounts ? <p className={styles.amountNote}>{totals.missingAmounts} proposal(s) have no specified USD amount.</p> : null}
        <CycleTimeline outcome={Boolean(results)} />
      </CycleCard>

      <section aria-label="Proposal list">
        {results && <header className={styles.archive}>
          <h2>Q4 2026 archive</h2>
          <p>Approval percentages exclude abstentions.</p>
        </header>}
        {!results && <SourceStatus snapshot={snapshot} />}
        <Proposals proposals={proposals} administration={administration} open={open} />
      </section>
      <footer className={styles.provenance}>
        <details>
          <summary>Sources &amp; method</summary>
          {results ? <div className={styles.method}>
            <p>The two ballots include 54 grant applications and FPF’s 2027 administration request. The archive keeps each ballot’s title, applicant and amount even if the GitHub issue changes.</p>
            <p>The approval percentage excludes abstentions. Abstentions count toward the 420,000 ZEC minimum. Approval does not confirm payment.</p>
            <p>GitHub provides application text. When available, AI-generated tags describe the work. The ballot supplies each summary.</p>
            <a href={Q4_RESULTS_URL} target="_blank" rel="noreferrer">FPF results ↗</a>
          </div> : <div className={styles.method}>
            <p>The list tracks open GitHub applications with FPF&apos;s “{READY_FOR_VOTE_LABEL}” label. A forum decision can temporarily keep a hidden application in review.</p>
            <p>Amounts reflect each applicant&apos;s latest request. FPF&apos;s published review list records the amounts at the submission deadline. <a href="https://forum.zcashcommunity.com/t/59298" target="_blank" rel="noreferrer">FPF review list ↗</a></p>
            {administration.length ? <p>The count and total also include program administration filed on the forum, which is not a GitHub application.</p> : null}
            <p>Checks every 5 minutes. Withdrawn, decided and earlier-round applications are excluded.</p>
            <p>AI-generated tags describe the work, not funding decisions. Full applications are reanalyzed when their content changes; original categories remain in the source.</p>
            <a href={Q4.issuesUrl} target="_blank" rel="noreferrer">GitHub submissions <span aria-hidden>↗</span></a>
          </div>}
        </details>
        {results ? <div className={styles.sourceCheck}>
          <Link href={cycleHref("verify")}>Verify results →</Link>
          <Link href={cycleHref("activity")}>Voting activity →</Link>
        </div> : <div className={styles.sourceCheck}>
          {snapshot.fetchedAt ? <time dateTime={snapshot.fetchedAt}>Checked {q4Timestamp(snapshot.fetchedAt)}</time> : null}
          <RefreshProposals />
        </div>}
      </footer>
    </div>
  );
}
