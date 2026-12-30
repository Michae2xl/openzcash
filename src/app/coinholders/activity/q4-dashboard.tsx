"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { SourceRefresh } from "@/components/source-refresh";
import { CoinholderCastVolume } from "@/components/coinholder-analytics/coinholder-activity";
import { CoinholderChartHelp } from "@/components/coinholder-analytics/coinholder-chart-help";
import { CoinholderDecisionChart } from "@/components/coinholder-analytics/coinholder-decision-chart";
import { CoinholderHeatmap } from "@/components/coinholder-analytics/coinholder-heatmap";
import { CoinholderRecurringAmounts } from "@/components/coinholder-analytics/coinholder-recurring-amounts";
import { CoinholderRevealsChart } from "@/components/coinholder-analytics/coinholder-reveals-chart";
import { CoinholderShareWeightChart } from "@/components/coinholder-analytics/coinholder-share-weight-chart";
import { CoinholderTallyMatchChart } from "@/components/coinholder-analytics/coinholder-tally-match";
import { ACTIVE_CYCLE, Q4_ANNOUNCEMENT, Q4_RESULTS_URL, cycleHref } from "@/lib/coinholder/cycles";
import type { Q4Activity } from "@/lib/coinholder/q4-activity";
import { Q4_QUESTIONS, q4ProposalHref } from "@/lib/coinholder/q4-live";
import { ActivityChart, PartSource } from "../live-board";

const panels = {
  margin: ["04", "Decision margin", "Final ZEC · margin from 50%"],
  matching: ["06", "Matching tallies", "Final ZEC · four-option proposals"],
  recurring: ["07", "Recurring amounts", "Abstain and lower amount · final ZEC"],
};

function Pending({ chart }: { chart: keyof typeof panels }) {
  const [index, title, description] = panels[chart];
  return <section className="coin-panel coin-panel--pending" aria-label={title}>
    <header className="coin-series-heading"><div><span className="coin-chart-index">{index}</span><h2>{title}</h2><p>{description}</p></div></header>
    <CoinholderChartHelp chart={chart} />
    <p className="coin-pending">Awaiting final ZEC weights</p>
  </section>;
}

type ChartData = Omit<Q4Activity, "parts">;

function useOpenProposal() {
  const router = useRouter();
  return (ballot: number | null) => {
    const q = Q4_QUESTIONS.find(question => (question.issue ?? 0) === ballot);
    router.push(q ? q4ProposalHref(q) : cycleHref("activity", "q4-2026"));
  };
}

export function Q4Charts({ data, selectedBallot, onSelectBallot, children }: {
  data: ChartData;
  selectedBallot: number | null;
  onSelectBallot?: (ballot: number | null) => void;
  children?: ReactNode;
}) {
  const { rows, history, activity } = data;
  const openProposal = useOpenProposal();
  const selection = { selectedBallot, onSelectBallot: onSelectBallot ?? openProposal };
  const detail = selectedBallot !== null;
  const renewal = selectedBallot === 0;
  const final = rows.flatMap(row => row.options ? [{ ...row, options: row.options }] : []);
  const complete = final.length === rows.length;
  const comparable = final.filter(row => !row.twoOptions);
  const showPatterns = !renewal && comparable.length === rows.length - 1;
  const hasFinal = complete || final.some(row => row.ballot === selectedBallot);
  return <>
    <CoinholderCastVolume activity={activity} selectedBallot={selectedBallot} live={data.open} />
    <CoinholderRevealsChart history={history} selectedBallot={selectedBallot} twoOptions={renewal}>
      {children}
    </CoinholderRevealsChart>
    {(!detail || hasFinal) && <CoinholderShareWeightChart proposals={rows} history={null} {...selection} />}
    {hasFinal ? <CoinholderDecisionChart proposals={final} {...selection} /> : !detail && <Pending chart="margin" />}
    <CoinholderHeatmap history={history} proposals={rows} {...selection} />
    {showPatterns ? <CoinholderTallyMatchChart fourOptionsOnly proposals={comparable} activity={activity} {...selection} /> : !detail && <Pending chart="matching" />}
    {showPatterns ? <CoinholderRecurringAmounts proposals={comparable} {...selection} /> : !detail && <Pending chart="recurring" />}
  </>;
}

export function Q4Dashboard({ data, navigation }: { data: Q4Activity; navigation: ReactNode }) {
  const { open, parts, rows, history, activity } = data;
  const [refreshing, start] = useTransition();
  const router = useRouter();
  const openProposal = useOpenProposal();
  const [selectedBallot, setSelectedBallot] = useState<number | null>(null);
  const archived = rows.every(row => row.publishedOutcome);
  const selected = rows.find(row => row.ballot === selectedBallot);
  const onSelectBallot = archived ? setSelectedBallot : openProposal;
  const complete = rows.every(row => row.options);
  // Report the earlier read so the combined view never claims fresher data than either source.
  const checked = parts.length && parts.every(part => part.status === "current" && part.fetchedAt)
    ? parts.map(part => part.fetchedAt!).sort()[0] : null;
  const status = archived ? "Finalized" : open ? "Voting open" : complete ? "Chain tally" : "Awaiting tally";
  return <div className="coinholder-analytics"><div className="coin-workspace">
    {!archived && <SourceRefresh pauseWhileTyping={false} />}
    <header className="coin-header" data-embedded>
      {navigation}
      <div className="coin-source-control">
        <span className="coin-badge coin-badge--final">{status}</span>
        {archived ? <small>Saved snapshot</small> : <>
          <button type="button" className="coin-refresh" disabled={refreshing} onClick={() => start(() => router.refresh())} aria-label="Refresh Coinholder sources" title="Refresh sources">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5" /><path d="M6 7a7 7 0 0 1 12-1l2 2M4 16l2 2a7 7 0 0 0 12-1" /></svg>
          </button>
          <small role="status">
            {refreshing ? "Checking sources…" : <>
              {checked && <time dateTime={checked} title="Last check across both ballots">{checked.slice(11, 16)} UTC</time>}
              Checks every minute
            </>}
          </small>
        </>}
      </div>
    </header>
    {parts.some(part => part.status !== "current") && <p className="coin-warning" role="status">
      {parts.every(part => !part.counts) ? "Shares unavailable" : "Some counts are stale or unavailable"}. See source details below.
    </p>}
    <div className="coin-analysis-grid"><div className="coin-chart-stack">
      <div className="coin-shared-controls">
        <label><select aria-label="Activity proposal" value={selectedBallot ?? "all"} onChange={e => {
          onSelectBallot(e.target.value === "all" ? null : Number(e.target.value));
        }}>
          <option value="all">All {rows.length} proposals</option>
          {rows.map(row => <option key={row.ballot} value={row.ballot}>{row.twoOptions ? "FPF" : "#" + row.ballot} · {row.title}</option>)}
        </select></label>
        {archived ? <Link className="coin-verify-link" href={selected?.verifyUrl ?? cycleHref("verify", "q4-2026")}>
          {selected ? "Verify this proposal" : "Verify results"} <span aria-hidden="true">↗</span>
        </Link> : <Link className="coin-verify-link" href={open ? cycleHref("results") : ACTIVE_CYCLE.href}>
          {open ? "All counts" : "Proposals"} <span aria-hidden="true">→</span>
        </Link>}
      </div>
      {archived ? (selected && <div className="coin-proposal-guide">
        <Link href={ACTIVE_CYCLE.href + "/" + (selected.ballot || "fpf")}>Open application <span aria-hidden="true">→</span></Link>
      </div>) : <>
        <div className="coin-proposal-guide">Select a proposal above to open its application and voting activity.</div>
        <p className="coin-live-note">A vote can produce several shares.{" "}
          {open ? "ZEC weights stay private until the final tally." : "The chain tally is separate from FPF’s published decisions."}</p>
      </>}
      <Q4Charts data={data} selectedBallot={selectedBallot} onSelectBallot={onSelectBallot}>
        {!archived && <ActivityChart parts={parts} onSelectBallot={onSelectBallot} />}
      </Q4Charts>
    </div></div>
    <footer className="coin-provenance">
      <p><span className="coin-source-dot" aria-hidden="true" />Q4 2026 · {status}</p>
      <div>
        <Link href={cycleHref("results")}>Results</Link>
        <Link href={ACTIVE_CYCLE.href}>Proposals</Link>
        {archived && <a href={Q4_RESULTS_URL} target="_blank" rel="noreferrer">FPF results ↗</a>}
        <a href={Q4_ANNOUNCEMENT} target="_blank" rel="noreferrer">Voting rules ↗</a>
        <details>
          <summary>Source details</summary>
          <dl>
            <div><dt>{open ? "Voting closes" : "Voting closed"}</dt><dd>December 29, 2026 · 20:00 UTC</dd></div>
            <div><dt>Snapshot block</dt><dd>3,685,010 · Zcash mainnet</dd></div>
            <div><dt>Casts indexed</dt><dd>{activity?.fetchedAt ?? "Unavailable"}</dd></div>
            <div><dt>Reveals indexed</dt><dd>{history?.fetchedAt ?? "Unavailable"}</dd></div>
          </dl>
          {parts.map(part => <PartSource key={part.part} source={part} />)}
          {archived && <p>The archive covers both ballots. Casts count accepted vote commitments. Shares count revealed ballot portions. Final ZEC weights determine outcomes under the voting rules.</p>}
          <p>{open && "Complete both ballots in your wallet. "}The FPF renewal has two options and is excluded from comparisons of four-option tallies.</p>
        </details>
      </div>
    </footer>
  </div></div>;
}
