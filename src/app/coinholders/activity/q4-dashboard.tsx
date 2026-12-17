"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { SourceRefresh } from "@/components/source-refresh";
import { CoinholderCastVolume } from "@/components/coinholder-analytics/coinholder-activity";
import { CoinholderChartHelp } from "@/components/coinholder-analytics/coinholder-chart-help";
import { CoinholderDecisionChart } from "@/components/coinholder-analytics/coinholder-decision-chart";
import { CoinholderHeatmap } from "@/components/coinholder-analytics/coinholder-heatmap";
import { CoinholderRecurringAmounts } from "@/components/coinholder-analytics/coinholder-recurring-amounts";
import { CoinholderRevealsChart } from "@/components/coinholder-analytics/coinholder-reveals-chart";
import { CoinholderShareWeightChart } from "@/components/coinholder-analytics/coinholder-share-weight-chart";
import { CoinholderTallyMatchChart } from "@/components/coinholder-analytics/coinholder-tally-match";
import { ACTIVE_CYCLE, Q4_ANNOUNCEMENT, cycleHref } from "@/lib/coinholder/cycles";
import type { Q4Activity } from "@/lib/coinholder/q4-activity";
import { Q4_QUESTIONS, q4ResultHref } from "@/lib/coinholder/q4-live";
import { ActivityChart, PartSource } from "../live-board";

const panels = {
  margin: ["04", "Decision margin", "Final ZEC · margin from 50%"],
  matching: ["06", "Matching tallies", "Final ZEC · four-option proposals"],
  recurring: ["07", "Recurring amounts", "Abstain and lower amount · final ZEC"],
};

function Pending({ chart, renewal }: { chart: keyof typeof panels; renewal?: boolean }) {
  const [index, title, description] = panels[chart];
  return <section className="coin-panel coin-panel--pending" aria-label={title}>
    <header className="coin-series-heading"><div><span className="coin-chart-index">{index}</span><h2>{title}</h2><p>{description}</p></div></header>
    <CoinholderChartHelp chart={chart} />
    <p className="coin-pending">{renewal ? "The FPF renewal only offers Accept and Reject." : "Awaiting final ZEC weights"}</p>
  </section>;
}

export function Q4Dashboard({ data, navigation }: { data: Q4Activity; navigation: ReactNode }) {
  const { open, parts, rows, history, activity } = data;
  const proposal = useSearchParams().get("proposal")?.toLowerCase();
  const selected = Q4_QUESTIONS.find(q => String(q.issue ?? "fpf") === proposal);
  const index = selected ? Q4_QUESTIONS.indexOf(selected) : -1;
  const selectedBallot = selected ? selected.issue ?? 0 : null;
  function onSelectBallot(ballot: number | null) {
    const url = new URL(window.location.href);
    url.searchParams.set("round", "q4-2026");
    if (ballot === null) url.searchParams.delete("proposal");
    else url.searchParams.set("proposal", ballot === 0 ? "fpf" : String(ballot));
    window.history.replaceState(null, "", url);
  }
  const [refreshing, start] = useTransition();
  const router = useRouter();
  const selection = { selectedBallot, onSelectBallot };
  const renewal = selectedBallot === 0;
  const final = rows.flatMap(row => row.options ? [{ ...row, options: row.options }] : []);
  const complete = final.length === rows.length;
  const comparable = final.filter(row => !row.twoOptions);
  const showPatterns = !renewal && comparable.length === rows.length - 1;
  // Report the earlier read so the combined view never claims fresher data than either source.
  const checked = parts.length && parts.every(part => part.status === "current" && part.fetchedAt)
    ? parts.map(part => part.fetchedAt!).sort()[0] : null;
  const status = open ? "Voting open" : complete ? "Chain tally" : "Awaiting tally";
  return <div className="coinholder-analytics"><div className="coin-workspace">
    <SourceRefresh pauseWhileTyping={false} />
    <header className="coin-header" data-embedded>
      {navigation}
      <div className="coin-source-control">
        <span className="coin-badge coin-badge--final">{status}</span>
        <button type="button" className="coin-refresh" disabled={refreshing} onClick={() => start(() => router.refresh())} aria-label="Refresh Coinholder sources" title="Refresh sources">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5" /><path d="M6 7a7 7 0 0 1 12-1l2 2M4 16l2 2a7 7 0 0 0 12-1" /></svg>
        </button>
        <small role="status">
          {refreshing ? "Checking sources…" : <>
            {checked && <time dateTime={checked} title="Last check across both ballots">{checked.slice(11, 16)} UTC</time>}
            Checks every minute
          </>}
        </small>
      </div>
    </header>
    {parts.some(part => part.status !== "current") && <p className="coin-warning" role="status">
      {parts.every(part => !part.counts) ? "Shares unavailable" : "Some counts are stale or unavailable"}. See source details below.
    </p>}
    <div className="coin-analysis-grid"><div className="coin-chart-stack">
      <div className="coin-shared-controls">
        <label><select aria-label="Activity proposal" value={selectedBallot ?? "all"} onChange={event => onSelectBallot(event.target.value === "all" ? null : Number(event.target.value))}>
          <option value="all">All {rows.length} proposals</option>
          {rows.map(row => <option key={row.ballot} value={row.ballot}>{row.twoOptions ? "FPF" : `#${row.ballot}`} · {row.title}</option>)}
        </select></label>
        {open ? <Link className="coin-verify-link" href={selected ? q4ResultHref(selected) : cycleHref("results")}>{selected ? "Counts" : "All counts"} <span aria-hidden="true">→</span></Link>
          : <Link className="coin-verify-link" href={ACTIVE_CYCLE.href}>View proposals ↗</Link>}
      </div>
      <div className="coin-proposal-guide">
        {selected ? <>
          <Link href={`${ACTIVE_CYCLE.href}/${selected.issue ?? "fpf"}`} prefetch={false}>View proposal →</Link>
          <div role="group" aria-label="Browse proposals in ballot order">
            <button type="button" disabled={index <= 0} onClick={() => onSelectBallot(Q4_QUESTIONS[index - 1].issue ?? 0)}>← Previous</button>
            <span>{index + 1} of {Q4_QUESTIONS.length}</span>
            <button type="button" disabled={index >= Q4_QUESTIONS.length - 1} onClick={() => onSelectBallot(Q4_QUESTIONS[index + 1].issue ?? 0)}>Next →</button>
          </div>
        </> : <span>Select a proposal above to explore its activity across the charts.</span>}
      </div>
      <p className="coin-live-note">A vote can produce several shares.{" "}
        {open ? "ZEC weights stay private until the final tally." : "The chain tally is separate from FPF’s published decisions."}</p>
      <CoinholderCastVolume activity={activity} selectedBallot={selectedBallot} live />
      <CoinholderRevealsChart history={history} selectedBallot={selectedBallot} twoOptions={renewal}>
        <ActivityChart parts={parts} open={open} {...selection} />
      </CoinholderRevealsChart>
      <CoinholderShareWeightChart proposals={rows} history={null} {...selection} />
      {complete || final.some(row => row.ballot === selectedBallot)
        ? <CoinholderDecisionChart proposals={final} {...selection} /> : <Pending chart="margin" />}
      <CoinholderHeatmap history={history} proposals={rows} {...selection} />
      {showPatterns ? <CoinholderTallyMatchChart proposals={comparable} activity={activity} {...selection} /> : <Pending chart="matching" renewal={renewal} />}
      {showPatterns ? <CoinholderRecurringAmounts proposals={comparable} {...selection} /> : <Pending chart="recurring" renewal={renewal} />}
    </div></div>
    <footer className="coin-provenance">
      <p><span className="coin-source-dot" aria-hidden="true" />Q4 2026 · {status}</p>
      <div>
        <Link href={cycleHref("results")}>Results</Link>
        <Link href={ACTIVE_CYCLE.href}>Proposals</Link>
        <a href={Q4_ANNOUNCEMENT} target="_blank" rel="noreferrer">Voting rules ↗</a>
        <details>
          <summary>Source details</summary>
          <dl>
            <div><dt>{open ? "Voting closes" : "Voting closed"}</dt><dd>December 29, 2026 · 20:00 UTC</dd></div>
            <div><dt>Snapshot block</dt><dd>3,685,010 · Zcash mainnet</dd></div>
            <div><dt>Casts indexed</dt><dd>{activity?.fetchedAt ?? "Pending"}</dd></div>
            <div><dt>Reveals indexed</dt><dd>{history?.fetchedAt ?? "Pending"}</dd></div>
          </dl>
          {parts.map(part => <PartSource key={part.part} source={part} />)}
          <p>{open && "Complete both ballots in your wallet. "}The FPF renewal has two options and is excluded from comparisons of four-option tallies.</p>
        </details>
      </div>
    </footer>
  </div></div>;
}
