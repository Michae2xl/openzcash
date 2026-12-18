"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { IconSearch } from "@/components/icons";
import { proposalVerifyHref } from "@/lib/coinholder/proposal-decision";
import type {
  BallotOption,
  Outcome,
  RoundProposal,
  Tally,
} from "@/lib/coinholder/types";
import {
  OUTCOME_LABEL,
  approvalShare,
  castZec,
  decidedZec,
  formatPct,
  formatZec,
  groupByOutcome,
} from "@/lib/coinholder/derive";
import { ResultBar, ResultComparison, ResultHeader, ResultMode, voteOptions } from "./result-bar";
import results from "./result-bar.module.css";
import styles from "./coinholders.module.css";

type Sort = "volume" | "amount" | "approval" | "turnout" | "name" | "ballot";
const SORT_LABEL: Record<Sort, string> = {
  volume: "Most ZEC",
  amount: "Requested amount",
  approval: "Approval share",
  turnout: "ZEC for or against",
  name: "Name",
  ballot: "Ballot order",
};
/** Below this share of the votes for or against, the lower-amount option is not called out. */
const LOWER_SIGNAL = 0.05;

const usd = (cents: number) =>
  (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: cents % 100 ? 2 : 0,
  });

function VoteBar({ tally, ballot }: { tally: Tally; ballot: BallotOption[] }) {
  const total = castZec(tally);
  const share = approvalShare(tally);
  const decided = decidedZec(tally);
  const lower = tally.rejectLower ?? 0;
  const parts = ballot.map((o) => ({ ...o, zec: tally[o.key] ?? 0 }));
  const describe = parts
    .map((p) => `${p.label} ${formatZec(p.zec, 2)} ZEC`)
    .join(", ");
  return (
    <div className={styles.vote}>
      <div
        className={styles.voteBar}
        role="img"
        aria-label={`Vote: ${describe}.`}
      >
        {parts.map((p) =>
          total > 0 && p.zec > 0 ? (
            <span
              key={p.key}
              className={styles[`v_${p.key}`]}
              style={{ width: `${(p.zec / total) * 100}%` }}
              title={`${p.label}: ${formatZec(p.zec, 2)} ZEC`}
            />
          ) : null,
        )}
      </div>
      <p className={styles.voteLine}>
        <span>
          {share === null ? (
            "No votes for or against"
          ) : (
            <>
              <strong>{formatPct(share)}</strong>{" "}
              {ballot[0]?.label.toLowerCase() ?? "approve"}
            </>
          )}
        </span>
        <span>
          {formatZec(decided)} ZEC for or against
          {tally.abstain > 0 ? ` · ${formatZec(tally.abstain)} abstain` : ""}
        </span>
      </p>
      {decided > 0 && lower / decided >= LOWER_SIGNAL ? (
        <p className={styles.signal}>
          {formatPct(lower / decided)} asked for a lower amount (
          {formatZec(lower)} ZEC)
        </p>
      ) : null}
    </div>
  );
}

function FinalRow({ p, roundId, compare }: { p: RoundProposal; roundId: string; compare: boolean }) {
  const [open, setOpen] = useState(false);
  const { tally } = p;
  const values = tally && voteOptions.map(({ key }) => tally[key] ?? 0);
  const share = tally && approvalShare(tally);
  const outcome = OUTCOME_LABEL[p.outcome];
  const action = p.notes?.length ? "Notes" : "Sources";
  return (
    <li className={results.row}>
      <div className={results.proposal}>
        <div className={results.identity}>
          <span className={results.number} title="Ballot number">#{p.question}</span>
          <div className={results.description}>
            <Link className={styles.proposalLink} href={proposalVerifyHref(roundId, p.id)} prefetch={false}>
              {p.title}
            </Link>
            <div className={results.meta}>
              <span>{p.applicant ?? p.summary}</span>
              {p.notes?.length || p.links.length ? (
                <button type="button" aria-expanded={open} aria-label={`${outcome} · ${action} for ${p.title}`}
                  title={p.notes?.length ? "Notes and sources" : "Sources"} onClick={() => setOpen(!open)}>
                  {outcome}
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
                    <path d="m2 4 4 4 4-4" stroke="currentColor" strokeWidth="1.5" />
                  </svg>
                </button>
              ) : <span>{outcome}</span>}
            </div>
            {open && <>
              {p.notes?.map(note => <p key={note} className={styles.note}>{note}</p>)}
              <div className={results.meta}><Sources p={p} /></div>
            </>}
          </div>
        </div>
        <Notices p={p} />
      </div>
      <div className={results.amount}>
        <span className="sr-only">Requested </span>
        {p.requestedUsdCents === null ? "—" : usd(p.requestedUsdCents)}
        {p.requestedNote && <small>{p.requestedNote}</small>}
      </div>
      {compare ? <ResultComparison values={values} unit="ZEC" /> : (
        <ResultBar proposal={p.title} options={voteOptions} unit="ZEC" values={values}>
          {tally && <p>{share === null ? "No votes for or against" :
            <>Approval excluding abstentions <strong>{formatPct(share)}</strong> of {formatZec(decidedZec(tally), 3)} ZEC</>}
          </p>}
        </ResultBar>
      )}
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

function Row({
  p,
  ballot,
  showAmount,
  roundId,
}: {
  p: RoundProposal;
  ballot: BallotOption[];
  showAmount: boolean;
  roundId: string;
}) {
  return (
    <li className={styles.row} data-amount={showAmount || undefined}>
      <div className={styles.rowTitle}>
        <span className={`${styles.dot} ${styles[`o_${p.outcome}`]}`} title={OUTCOME_LABEL[p.outcome]} aria-hidden />
        <div className={styles.rowText}>
          <p className={styles.name}>
            {p.question ? (
              <span className={styles.qnum} title="Ballot number">#{p.question} · </span>
            ) : null}
            <Link href={proposalVerifyHref(roundId, p.id)} className={styles.proposalLink}>{p.title}</Link>
          </p>
          <div className={styles.applicant}>
            <span className="sr-only">
              Outcome: {OUTCOME_LABEL[p.outcome]}.{" "}
            </span>
            <span>{p.applicant ?? p.summary ?? ""}</span>
          </div>
          {p.notes?.map((n) => (
            <p key={n} className={styles.note}>
              {n}
            </p>
          ))}
          <Notices p={p} />
        </div>
      </div>
      {showAmount ? (
        <p className={styles.amount}>
          {p.requestedUsdCents === null ? "·" : usd(p.requestedUsdCents)}
          <small>
            {p.requestedNote ??
              (p.requestedUsdCents === null ? "no request" : "requested")}
          </small>
        </p>
      ) : null}
      {p.tally ? (
        <VoteBar tally={p.tally} ballot={ballot} />
      ) : (
        <p className={`${styles.vote} ${styles.voteMissing}`}>
          No tally published.
        </p>
      )}
      <p className={styles.rowLinks}>
        <Link href={proposalVerifyHref(roundId, p.id)}>Tally & decision →</Link>
        <Sources p={p} />
      </p>
    </li>
  );
}

/** Q3 compares all proposals in one list. Earlier rounds retain their published outcome groups. */
export function ResultsBoard({
  proposals,
  ballot,
  roundId,
}: {
  proposals: RoundProposal[];
  ballot: BallotOption[];
  roundId: string;
}) {
  const compact = roundId === "q3-2026";
  const [filter, setFilter] = useState<Outcome | "all">("all");
  const [compare, setCompare] = useState(false);
  const [sort, setSort] = useState<Sort>(compact ? "volume" : "amount");
  const [query, setQuery] = useState("");
  const hasTallies = proposals.some((p) => p.tally);
  const showAmount = proposals.some((p) => p.requestedUsdCents !== null);
  const sorts = (Object.keys(SORT_LABEL) as Sort[]).filter(
    (s) =>
      (compact || (s !== "volume" && s !== "ballot")) &&
      (showAmount || s !== "amount") &&
      (hasTallies || (s !== "volume" && s !== "approval" && s !== "turnout")),
  );
  // The list follows what the select shows: a sort this round cannot offer falls back to the first one it can.
  const activeSort = sorts.includes(sort) ? sort : sorts[0];
  const sorted = useMemo(() => {
    const key = (p: RoundProposal): number | string => {
      if (activeSort === "volume") return -(p.tally ? castZec(p.tally) : -1);
      if (activeSort === "ballot") return p.question ?? 0;
      if (activeSort === "name") return p.title.toLowerCase();
      if (activeSort === "amount") return -(p.requestedUsdCents ?? -1);
      if (activeSort === "approval")
        return -(p.tally ? (approvalShare(p.tally) ?? -1) : -1);
      return -(p.tally ? decidedZec(p.tally) : -1);
    };
    return [...proposals].sort((a, b) => {
      const ka = key(a),
        kb = key(b);
      return ka < kb ? -1 : ka > kb ? 1 : (a.question ?? 0) - (b.question ?? 0);
    });
  }, [proposals, activeSort]);
  const q = query.trim().toLowerCase();
  const exactNumber = compact && /^#\d+$/.test(q);
  const rows = sorted.filter(p => {
    if (filter !== "all" && p.outcome !== filter) return false;
    if (exactNumber) return `#${p.question}` === q;
    const number = compact ? `#${p.question} ` : "";
    return !q || `${number}${p.title} ${p.applicant ?? ""}`.toLowerCase().includes(q);
  });
  const shown = rows.length;
  const counts = groupByOutcome(proposals).map((g) => ({
    outcome: g.outcome,
    n: g.rows.length,
  }));

  if (compact) {
    return <>
      <p className={results.caption} role="status">
        <span>{shown !== proposals.length && `${shown} of `}{proposals.length} proposals</span>
        Percentages include abstentions. Approval excludes them.
      </p>
      <div className={results.controls}>
        <label className={"ws-field " + results.search}>
          <IconSearch />
          <input type="search" aria-label="Search proposals or applicants"
            placeholder="Proposal, number or applicant" value={query} onChange={e => setQuery(e.target.value)} />
        </label>
        <label className={results.filter}>
          <select aria-label="Filter by outcome" value={filter} onChange={e => setFilter(e.target.value as Outcome | "all")}>
            <option value="all">All outcomes</option>
            {counts.map(c => <option key={c.outcome} value={c.outcome}>{OUTCOME_LABEL[c.outcome]} ({c.n})</option>)}
          </select>
        </label>
        <label className={results.sort}>
          <span>Sort by</span>
          <select aria-label="Sort by" value={activeSort} onChange={e => setSort(e.target.value as Sort)}>
            {sorts.map(s => <option key={s} value={s}>{SORT_LABEL[s]}</option>)}
          </select>
        </label>
        <ResultMode compare={compare} onChange={setCompare} />
      </div>
      {shown ? (
        <div className={`${results.board} ${compare ? results.compare : ""}`} data-unit="ZEC">
          <ResultHeader unit="ZEC" compare={compare} sort={activeSort} onSort={setSort} />
          <ul className={styles.list} aria-label="Proposals">
            {rows.map(p => <FinalRow key={p.id} p={p} roundId={roundId} compare={compare} />)}
          </ul>
        </div>
      ) : (
        <p className={styles.boardEmpty}>
          No proposals match.{" "}
          <button type="button" className={styles.boardButton} onClick={() => { setQuery(""); setFilter("all"); }}>Clear filters</button>
        </p>
      )}
    </>;
  }

  const groups = groupByOutcome(rows);
  const chips = counts.length > 1;
  // A poll (no money asked) is made of questions, not proposals.
  const noun = showAmount ? "proposals" : "questions";

  return (
    <>
      <div className={styles.boardBar}>
        <div className={styles.boardControls}>
          {chips ? (
            <div
              className={styles.segmented}
              role="group"
              aria-label="Filter by outcome"
            >
              <button
                type="button"
                className={styles.segment}
                aria-pressed={filter === "all"}
                onClick={() => setFilter("all")}
              >
                All <span className={styles.segmentCount}>{proposals.length}</span>
              </button>
              {counts.map((c) => (
                <button
                  key={c.outcome}
                  type="button"
                  className={styles.segment}
                  aria-pressed={filter === c.outcome}
                  onClick={() => setFilter(c.outcome)}
                >
                  <span
                    className={`${styles.dot} ${styles[`o_${c.outcome}`]}`}
                    aria-hidden
                  />
                  {OUTCOME_LABEL[c.outcome]}{" "}
                  <span className={styles.segmentCount}>{c.n}</span>
                </button>
              ))}
            </div>
          ) : null}
          <label className={`ws-field ${styles.boardSearch}`}>
            <span aria-hidden>⌕</span>
            <input
              type="search"
              aria-label={showAmount ? "Search proposals or applicants" : "Search questions"}
              placeholder={showAmount ? "Search proposals or applicants" : "Search questions"}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {sorts.length > 1 ? (
            <label className={styles.boardSort}>
              <span>Sort</span>
              <select
                value={activeSort}
                onChange={(e) => setSort(e.target.value as Sort)}
              >
                {sorts.map((s) => (
                  <option key={s} value={s}>
                    {SORT_LABEL[s]}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
        {hasTallies ? (
          <div className={styles.boardFoot}>
            <ul className={styles.voteLegend} aria-label="Vote bar legend">
              {ballot.map((o) => (
                <li key={o.key}>
                  <span
                    className={`${styles.dot} ${styles[`v_${o.key}`]}`}
                    aria-hidden
                  />
                  {o.label}
                </li>
              ))}
            </ul>
            <p className={styles.boardCount} aria-live="polite">
              {shown === proposals.length
                ? `${shown} ${noun}`
                : `${shown} of ${proposals.length} ${noun}`}
            </p>
          </div>
        ) : null}
      </div>
      {shown === 0 ? (
        <p className={styles.boardEmpty}>
          No {showAmount ? "proposal" : "question"} matches
          {q ? ` “${query.trim()}”` : " this filter"}.
        </p>
      ) : null}
      {shown > 0 && <div>
        {groups.map((g) => (
          <section
            key={g.outcome}
            className={styles.group}
            aria-labelledby={`group-${g.outcome}`}
          >
            <h3 id={`group-${g.outcome}`} className={styles.groupHead}>
              {OUTCOME_LABEL[g.outcome]}
              {/* With filter chips, each chip already carries the count. */}
              {chips ? null : <span>{g.rows.length}</span>}
            </h3>
            <ul className={styles.list}>
              {g.rows.map((p) => (
                <Row key={p.id} p={p} ballot={ballot} showAmount={showAmount} roundId={roundId} />
              ))}
            </ul>
          </section>
        ))}
      </div>}
    </>
  );
}
