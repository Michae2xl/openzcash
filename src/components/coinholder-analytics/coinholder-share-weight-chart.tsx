"use client";

import Link from "next/link";
import { CoinholderChartHelp } from "@/components/coinholder-analytics/coinholder-chart-help";

import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import type { CoinholderOptionId, CoinholderProposal } from "@/lib/coinholder/analytics/model";
import type { CoinholderRevealHistory } from "@/lib/coinholder/analytics/reveals";
import { INSIGHT_OPTIONS, formatInsightZec, insightGap, insightPercent } from "@/lib/coinholder/analytics/insights";

type ComparisonRow = Pick<CoinholderProposal, "ballot" | "title" | "githubUrl"> &
  Partial<Pick<CoinholderProposal, "correction" | "verifyUrl" | "options">> &
  { counts?: number[] | null; twoOptions?: boolean };
const identifier = (ballot: number) => ballot === 0 ? "FPF" : `#${ballot}`;

type Props = {
  proposals: ComparisonRow[];
  history: CoinholderRevealHistory | null;
  selectedBallot: number | null;
  onSelectBallot: (ballot: number | null) => void;
};
type Comparison = {
  count: number | null;
  sharePercent: number | null;
  zec: string | null;
  weightPercent: number | null;
  gap: number | null;
};
const numbers = new Intl.NumberFormat("en-US");
function gapLabel(value: number) {
  const rounded = Number(value.toFixed(2));
  return `${rounded > 0 ? "+" : ""}${rounded.toFixed(2)} pp`;
}

function compare(proposal: ComparisonRow, optionId: CoinholderOptionId, history: CoinholderRevealHistory | null): Comparison {
  const option = proposal.options?.find(candidate => candidate.id === optionId);
  const weightTotal = proposal.options?.reduce((total, candidate) => total + BigInt(candidate.weightUnits), 0n) ?? 0n;
  const final = history?.complete ? history.proposals.find(candidate => candidate.id === proposal.ballot)?.days.at(-1) : undefined;
  const count = proposal.counts?.[INSIGHT_OPTIONS.findIndex(option => option.id === optionId)] ?? final?.cumulative[optionId] ?? null;
  const shareTotal = proposal.counts?.reduce((sum, value) => sum + value, 0) ?? (final ? INSIGHT_OPTIONS.reduce((total, candidate) => total + final.cumulative[candidate.id], 0) : null);
  return {
    count,
    sharePercent: count !== null && shareTotal !== null ? insightPercent(BigInt(count), BigInt(shareTotal)) : null,
    zec: option ? formatInsightZec(option.zec) : null,
    weightPercent: option ? insightPercent(BigInt(option.weightUnits), weightTotal) : null,
    gap: count !== null && shareTotal !== null && option ? insightGap(count, shareTotal, option.weightUnits, weightTotal.toString()) : null
  };
}

function ComparisonCells({ comparison, pending }: { comparison: Comparison; pending: boolean }) {
  const { count, sharePercent, zec, weightPercent, gap } = comparison;
  const comparable = sharePercent !== null && weightPercent !== null;
  return <>
    <td className="coin-share-weight-visual-cell"><div className="coin-share-weight-track" aria-hidden="true">
      {comparable ? <span className="coin-share-weight-connector" style={{ left: `${Math.min(sharePercent, weightPercent)}%`, width: `${Math.abs(weightPercent - sharePercent)}%` }} /> : null}
      {sharePercent !== null ? <i className="coin-share-weight-share" style={{ left: `${sharePercent}%` }} /> : null}
      {weightPercent !== null ? <i className="coin-share-weight-zec" style={{ left: `${weightPercent}%` }} /> : null}
    </div></td>
    <td className="coin-share-weight-shares" data-label="Shares"><strong>{count === null ? "Unavailable" : `${numbers.format(count)} ${count === 1 ? "share" : "shares"}`}</strong>{sharePercent !== null ? <small>{sharePercent.toFixed(2)}%</small> : null}</td>
    <td className="coin-share-weight-amount" data-label="Final ZEC"><strong>{pending ? "—" : zec === null ? "Unavailable" : `${zec} ZEC`}</strong>{weightPercent !== null ? <small>{weightPercent.toFixed(2)}%</small> : null}</td>
    <td className="coin-share-weight-gap">{gap !== null ? gapLabel(gap) : pending || count !== null ? "—" : "Unavailable"}</td>
  </>;
}

export function CoinholderShareWeightChart({ proposals, history, selectedBallot, onSelectBallot }: Props) {
  const [optionId, setOptionId] = useState<CoinholderOptionId>("accept");
  const hintId = useId();
  const reset = useRef<HTMLButtonElement>(null);
  const table = useRef<HTMLTableElement>(null);
  const focusAfterChange = useRef(false);
  const [focusedBallot, setFocusedBallot] = useState<number | null>(null);
  const selected = selectedBallot === null ? null : proposals.find(proposal => proposal.ballot === selectedBallot);
  const optionLabel = INSIGHT_OPTIONS.find(option => option.id === optionId)!.label;
  const pending = selected ? !selected.options : proposals.some(proposal => !proposal.options);
  const visible = proposals.filter(proposal => !proposal.twoOptions || optionId === "accept" || optionId === "reject");
  const unavailableSelection = selectedBallot !== null && !selected;
  const tabStop = visible.some(row => row.ballot === focusedBallot) ? focusedBallot : visible[0]?.ballot;

  // Only local actions replace the focused button. A refresh or a selection
  // from another chart must leave the user's focus where it is.
  useLayoutEffect(() => {
    if (!focusAfterChange.current) return;
    focusAfterChange.current = false;
    const target = reset.current ?? table.current?.querySelector<HTMLButtonElement>("button[tabindex='0']");
    target?.focus();
  }, [selectedBallot]);

  function choose(ballot: number | null) {
    focusAfterChange.current = true;
    onSelectBallot(ballot);
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const buttons = table.current?.querySelectorAll<HTMLButtonElement>("button");
    if (!buttons?.length) return;
    const target = event.key === "ArrowUp" ? index - 1 : event.key === "ArrowDown" ? index + 1
      : event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : null;
    if (target === null) return;
    event.preventDefault();
    buttons[Math.max(0, Math.min(buttons.length - 1, target))].focus();
  }

  return <section className="coin-panel coin-share-weight-panel" aria-label="Shares vs ZEC" onKeyDown={event => {
    if (selected && event.key === "Escape" && !event.defaultPrevented) {
      event.preventDefault();
      choose(null);
    }
  }}>
    <header className="coin-series-heading"><div><span className="coin-chart-index">03</span><h2>Shares vs ZEC</h2><p>{pending ? "Revealed shares · awaiting final ZEC" : "Final composition"}</p></div></header>
    <CoinholderChartHelp chart="comparison" />
    {unavailableSelection ? <p className="coin-share-weight-unavailable">Proposal unavailable</p> : <>
      <div className="coin-share-weight-toolbar">
        {selected ? <div className="coin-share-weight-selection"><strong>{identifier(selected.ballot)} {selected.title}</strong><button ref={reset} type="button" onClick={() => choose(null)}>All proposals</button></div>
          : <div className="coin-segmented" role="group" aria-label="Comparison option">{INSIGHT_OPTIONS.map(option => <button key={option.id} type="button" aria-pressed={option.id === optionId} onClick={() => setOptionId(option.id)}>{option.label}</button>)}</div>}
        <ul className="coin-share-weight-legend" aria-label="Comparison markers"><li><i className="coin-share-weight-share" aria-hidden="true" />Shares</li><li><i className="coin-share-weight-zec" aria-hidden="true" />ZEC</li></ul>
      </div>
      <p className="coin-sr-only" id={hintId}>{selected ? "Press Escape to return to all proposals." : "Use Up and Down to move between proposals, Home or End to jump, and Enter to select."}</p>
      <div className={`coin-share-weight-scroll${selected ? " coin-share-weight-scroll--selected" : ""}`} tabIndex={0} role="region" aria-label="Scrollable shares and ZEC comparison" aria-describedby={hintId}>
        <table ref={table} className="coin-share-weight-table">
          <caption className="coin-sr-only">{selected ? `All options for proposal ${selected.ballot || "FPF"}: ${selected.title}` : `${optionLabel} across all ${visible.length} proposals`}. Share percentages and ZEC percentages each include all available options. Gap is ZEC percentage minus share percentage.</caption>
          <thead><tr><th scope="col">{selected ? "Option" : "Proposal"}</th><th scope="col" className="coin-share-weight-scale" aria-label="Share and ZEC percentages, 0 to 100 percent"><span>0%</span><span>50%</span><span>100%</span></th><th scope="col">Revealed shares</th><th scope="col">Final ZEC</th><th scope="col">Gap · pp</th></tr></thead>
          <tbody>{selected ? INSIGHT_OPTIONS.slice(0, selected.twoOptions ? 2 : 4).map(option => <tr key={option.id}>
            <th scope="row"><span className={`coin-key-${option.id}`}>{option.label}</span></th><ComparisonCells pending={!selected.options} comparison={compare(selected, option.id, history)} />
          </tr>) : visible.map((proposal, index) => <tr key={proposal.ballot}>
            <th scope="row"><button className="coin-share-weight-proposal" type="button" title={`${identifier(proposal.ballot)} ${proposal.title}`} tabIndex={proposal.ballot === tabStop ? 0 : -1}
              onFocus={() => setFocusedBallot(proposal.ballot)} onKeyDown={event => navigate(event, index)}
              onClick={() => { setFocusedBallot(proposal.ballot); choose(proposal.ballot); }}><span>{identifier(proposal.ballot)}</span><span>{proposal.title}</span></button></th><ComparisonCells pending={!proposal.options} comparison={compare(proposal, optionId, history)} />
          </tr>)}</tbody>
        </table>
      </div>
      <p className="coin-share-weight-caption">Each percentage includes all available options. {pending ? "Percentages appear once a proposal has shares." : "Gap = ZEC % − share %."}</p>
      {selected ? <details className="coin-share-weight-details"><summary>Proposal details</summary>
        {selected.correction ? <p>{selected.correction.text}{selected.correction.url ? <> <a href={selected.correction.url} target="_blank" rel="noopener noreferrer">FPF correction</a></> : null}</p> : null}
        <div>{selected.verifyUrl && <Link href={selected.verifyUrl}>Verify totals</Link>}<a href={selected.githubUrl} target="_blank" rel="noopener noreferrer">Grant application</a></div>
      </details> : null}
    </>}
  </section>;
}
