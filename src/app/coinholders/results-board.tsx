"use client";

import { Fragment, useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import { IconSearch } from "@/components/icons";
import { proposalVerifyHref } from "@/lib/coinholder/proposal-decision";
import type {
  BallotOption,
  Outcome,
  RoundProposal,
} from "@/lib/coinholder/types";
import {
  OUTCOME_LABEL,
  approvalShare,
  castZec,
  decidedZec,
  formatPct,
  formatZec,
  groupByOutcome,
  proposalBallot,
} from "@/lib/coinholder/derive";
import { ResultBar, ResultComparison, ResultHeader, ResultMode, voteOptions } from "./result-bar";
import results from "./result-bar.module.css";
import styles from "./coinholders.module.css";

type Sort = "volume" | "amount" | "approval" | "turnout" | "name" | "ballot" | "outcome";
const SORT_LABEL: Record<Sort, string> = {
  volume: "Most ZEC",
  amount: "Requested amount",
  approval: "Approval share",
  turnout: "ZEC for or against",
  name: "Name",
  ballot: "Ballot order",
  outcome: "Group by outcome",
};
const usd = (cents: number) =>
  (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: cents % 100 ? 2 : 0,
  });

function FinalRow({ p, roundId, compare, options, showAmount }: {
  p: RoundProposal;
  roundId: string;
  compare: boolean;
  options: BallotOption[];
  showAmount: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { tally } = p;
  const choices = proposalBallot({ ballot: options }, p);
  const values = tally && choices.map(({ key }) => tally[key] ?? 0);
  const share = tally && approvalShare(tally);
  const outcome = OUTCOME_LABEL[p.outcome];
  const action = p.notes?.length ? "Notes" : "Sources";
  return (
    <li className={results.row} id={p.part ? `part-${p.part}-q${p.question}` : undefined}>
      <div className={results.proposal}>
        <div className={results.identity}>
          {p.question != null && <span className={results.number} title={p.part ? `Part ${p.part} · Question ${p.question}` : "Ballot number"}>{p.part ? (p.id === "fpf" ? "FPF" : `#${p.id}`) : `#${p.question}`}</span>}
          <div className={results.description}>
            <Link className={styles.proposalLink} href={proposalVerifyHref(roundId, p.id)} prefetch={false}>
              {p.title}
            </Link>
            <div className={results.meta}>
              {p.part && <span>Part {p.part} · Q{p.question}</span>}
              {(p.applicant || p.summary) && <span>{p.applicant ?? p.summary}</span>}
              {p.notes?.length || p.links.length ? (
                <button type="button" className={styles.outcomeTag} data-outcome={p.outcome} aria-expanded={open} aria-label={`${outcome} · ${action} for ${p.title}`}
                  title={p.notes?.length ? "Notes and sources" : "Sources"} onClick={() => setOpen(!open)}>
                  {outcome}
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
                    <path d="m2 4 4 4 4-4" stroke="currentColor" strokeWidth="1.5" />
                  </svg>
                </button>
              ) : <span className={styles.outcomeTag} data-outcome={p.outcome}>{outcome}</span>}
            </div>
          </div>
        </div>
      </div>
      {showAmount && <div className={results.amount}>
        <span className="sr-only">Requested </span>
        {p.requestedUsdCents === null ? "—" : usd(p.requestedUsdCents)}
      </div>}
      {compare ? <ResultComparison values={values} options={options} twoOptions={choices.length < options.length} unit="ZEC" /> : (
        <ResultBar proposal={p.title} options={choices} unit="ZEC" values={values}>
          {tally && choices.some(o => o.key === "abstain") && <p>{share === null ? "No votes for or against" :
            <>Approval excluding abstentions <strong>{formatPct(share)}</strong> of {formatZec(decidedZec(tally), 3)} ZEC</>}
          </p>}
        </ResultBar>
      )}
      {(open || p.requestedNote || p.dispute || p.correction) && <div className={results.notes}>
        <Notices p={p} />
        {p.requestedNote && <p className={styles.note}>Amount · {p.requestedNote}</p>}
        {open && <>
          {p.notes?.map(note => <p key={note} className={styles.note}>{note}</p>)}
          {p.part && <Link href={`/coinholders/proposals/${p.id}`} prefetch={false}>View proposal →</Link>}
          {p.links.length > 0 && <div className={results.meta}><Sources p={p} /></div>}
        </>}
      </div>}
    </li>
  );
}

function Sources({ p }: { p: RoundProposal }) {
  return p.links.map(l => (
    <a key={l.href} href={l.href} target="_blank" rel="noreferrer">
      {l.label} ↗
    </a>
  ));
}

function Notices({ p }: { p: RoundProposal }) {
  return <>
    {p.correction ? (
      <p className={styles.dispute}>
        <strong>Result corrected.</strong> {p.correction.text}{" "}
        <a href={p.correction.href} target="_blank" rel="noreferrer">FPF&apos;s reply ↗</a>
      </p>
    ) : null}
    {p.dispute ? (
      <p className={styles.dispute}>
        <strong>Result disputed on the forum.</strong> {p.dispute.by} argued that, {p.dispute.text}{" "}
        <a href={p.dispute.href} target="_blank" rel="noreferrer">Read the post ↗</a>
      </p>
    ) : null}
  </>;
}

/** Use the ballot itself for the legend, the bar, the breakdown and Compare. */
export function ResultsBoard({
  proposals,
  ballot,
  roundId,
}: {
  proposals: RoundProposal[];
  ballot: BallotOption[];
  roundId: string;
}) {
  // Shorten the two rejection explanations only on ballots offering both.
  const splitReject = ballot.some(o => o.key === "rejectLower");
  const options = ballot.map(option => splitReject && (option.key === "reject" || option.key === "rejectLower")
    ? voteOptions.find(o => o.key === option.key) ?? option
    : option);
  const abstentions = options.some(o => o.key === "abstain");
  const [filter, setFilter] = useState<Outcome | "all">("all");
  const [compare, setCompare] = useState(false);
  const [sort, setSort] = useState<Sort>("volume");
  const [query, setQuery] = useState("");
  const numbered = proposals.some(p => p.question != null);
  const hasTallies = proposals.some((p) => p.tally);
  const showAmount = proposals.some((p) => p.requestedUsdCents !== null);
  const noun = showAmount ? "proposals" : "questions";
  const counts = groupByOutcome(proposals).map(g => ({ outcome: g.outcome, n: g.rows.length }));
  const sorts = (Object.keys(SORT_LABEL) as Sort[]).filter(
    (s) =>
      (counts.length > 1 || s !== "outcome") &&
      (abstentions || s !== "turnout") &&
      (numbered || s !== "ballot") &&
      (showAmount || s !== "amount") &&
      (hasTallies || (s !== "volume" && s !== "approval" && s !== "turnout")),
  );
  // The list follows what the select shows: a sort this round cannot offer falls back to the first one it can.
  const activeSort = sorts.includes(sort) ? sort : sorts[0];
  const sorted = useMemo(() => {
    const key = (p: RoundProposal): number | string => {
      if (activeSort === "volume") return -(p.tally ? castZec(p.tally) : -1);
      if (activeSort === "ballot") return p.part ?? 0;
      if (activeSort === "name") return p.title.toLowerCase();
      if (activeSort === "amount" || activeSort === "outcome") return -(p.requestedUsdCents ?? -1);
      if (activeSort === "approval")
        return -(p.tally ? (approvalShare(p.tally) ?? -1) : -1);
      return -(p.tally ? decidedZec(p.tally) : -1);
    };
    return [...proposals].sort((a, b) => {
      const ka = key(a),
        kb = key(b);
      return ka < kb ? -1 : ka > kb ? 1 : (a.part ?? 0) - (b.part ?? 0) || (a.question ?? 0) - (b.question ?? 0);
    });
  }, [proposals, activeSort]);
  const q = query.trim().toLowerCase();
  const exactNumber = /^#\d+$/.test(q);
  const rows = sorted.filter(p => {
    if (filter !== "all" && p.outcome !== filter) return false;
    const displayId = p.part ? p.id : p.question;
    if (exactNumber) return `#${displayId}` === q;
    const number = displayId != null ? `#${displayId} ` : "";
    return !q || `${number}${p.title} ${p.applicant ?? ""}`.toLowerCase().includes(q);
  });
  const shown = rows.length;
  const groups = activeSort === "outcome" ? groupByOutcome(rows) : [{ outcome: null, rows }];
  const searchLabel = showAmount ? "Search proposals or applicants" : "Search questions";

  return <>
    <p className={results.caption} role="status">
      <span>{shown !== proposals.length && `${shown} of `}{proposals.length} {noun}</span>
      {abstentions && "Percentages include abstentions. Approval excludes them."}
    </p>
    <div className={results.controls}>
      <label className={"ws-field " + results.search}>
        <IconSearch />
        <input type="search" aria-label={searchLabel}
          placeholder={showAmount ? "Proposal, number or applicant" : "Question or number"} value={query} onChange={e => setQuery(e.target.value)} />
      </label>
      {counts.length > 1 && <label className={results.filter}>
        <select aria-label="Filter by outcome" value={filter} onChange={e => setFilter(e.target.value as Outcome | "all")}>
          <option value="all">All outcomes</option>
          {counts.map(c => <option key={c.outcome} value={c.outcome}>{OUTCOME_LABEL[c.outcome]} ({c.n})</option>)}
        </select>
      </label>}
      <label className={results.sort}>
        <span>Sort by</span>
        <select aria-label="Sort by" value={activeSort} onChange={e => setSort(e.target.value as Sort)}>
          {sorts.map(s => <option key={s} value={s}>{SORT_LABEL[s]}</option>)}
        </select>
      </label>
      <ResultMode compare={compare} onChange={setCompare} />
    </div>
    {shown ? (
      <div className={`${results.board} ${compare ? results.compare : ""}`} data-unit="ZEC"
        data-poll={!showAmount || undefined} style={{ "--choices": options.length } as CSSProperties}>
        <ResultHeader unit="ZEC" compare={compare} sort={activeSort} onSort={setSort} options={options} showAmount={showAmount} />
        {groups.map(group => <Fragment key={group.outcome ?? "all"}>
          {group.outcome && <h3 className={results.group}>{OUTCOME_LABEL[group.outcome]}</h3>}
          <ul className={styles.list} aria-label={group.outcome ? OUTCOME_LABEL[group.outcome] : showAmount ? "Proposals" : "Questions"}>
            {group.rows.map(p => <FinalRow key={p.id} p={p} roundId={roundId} compare={compare}
              options={options} showAmount={showAmount} />)}
          </ul>
        </Fragment>)}
      </div>
    ) : (
      <p className={styles.boardEmpty}>
        No {noun} match.{" "}
        <button type="button" className={styles.boardButton} onClick={() => { setQuery(""); setFilter("all"); }}>Clear filters</button>
      </p>
    )}
  </>;
}
