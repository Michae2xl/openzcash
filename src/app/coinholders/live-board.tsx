"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cycleAdministration } from "@/lib/coinholder/administration";
import { ACTIVE_CYCLE } from "@/lib/coinholder/cycles";
import { Q4_PARTS, Q4_QUESTIONS, q4Anchor, q4ResultHref, type Q4Question, type Q4LivePart } from "@/lib/coinholder/q4-live";
import base from "./coinholders.module.css";
import styles from "./live-voting.module.css";

const options = [
  { label: "Accept", color: base.v_approve },
  { label: "Reject", color: base.v_reject },
  { label: "Lower amount", color: base.v_rejectLower },
  { label: "Abstain", color: base.v_abstain },
];
const format = (value: number) => value.toLocaleString("en-US");
const sum = (values: number[]) => values.reduce((total, n) => total + n, 0);
const shareLabel = (n: number) => `${format(n)} ${n === 1 ? "share" : "shares"}`;
const proposalId = (q: Q4Question) => q.issue === null ? "FPF" : `#${q.issue}`;
type Props = { parts: Q4LivePart[] };

export function RefreshShares() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return <button type="button" className={base.segment} disabled={pending} onClick={() => start(() => router.refresh())}>
    {pending ? "Checking…" : "Refresh"}
  </button>;
}

export function PartSource({ source }: { source: Q4LivePart }) {
  const { part, url, status, fetchedAt } = source;
  return <div className={styles.source}>
    <a href={url} target="_blank" rel="noreferrer">Vote chain · {Q4_PARTS.find((p) => p.part === part)!.questions.length} proposals ↗</a>
    <span data-status={status}>
      {status === "unavailable" ? "Shares unavailable" : status === "stale" ? "Stale · last checked " : "Checked "}
      {fetchedAt && <time dateTime={fetchedAt}>{new Date(fetchedAt).toLocaleString("en-GB", {
        day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "UTC",
      })} UTC</time>}
    </span>
  </div>;
}

export function Shares({ question, source }: { question: Q4Question; source: Q4LivePart }) {
  const counts = source.counts?.[question.id];
  const total = counts && sum(counts);
  return <div className={base.vote}>
    <div className={styles.shareTotal}>
      <div className={base.voteBar} aria-hidden>
        {counts && total ? counts.map((n, i) => n > 0 &&
          <span key={i} className={options[i].color} style={{ width: `${n / total * 100}%` }} />) : null}
      </div>
      <span>{total === undefined ? "Shares unavailable" : shareLabel(total)}</span>
    </div>
    <dl className={styles.options} aria-label="Revealed shares by option">
      {options.slice(0, question.issue === null ? 2 : 4).map(({ label, color }, i) =>
        <div key={label}><dt><span className={`${base.dot} ${color}`} aria-hidden />{label}</dt>
          <dd>{counts ? format(counts[i]) : "—"}</dd></div>)}
    </dl>
    {source.status === "stale" && <p className={base.voteMissing}>Last known shares · stale</p>}
  </div>;
}

function QuestionLink({ q }: { q: Q4Question }) {
  return q.issue === null
    ? <a className={base.proposalLink} href={cycleAdministration("q4-2026")[0].url} target="_blank" rel="noreferrer">{q.title} ↗</a>
    : <Link className={base.proposalLink} href={`${ACTIVE_CYCLE.href}/${q.issue}`} prefetch={false}>{q.title}</Link>;
}

export function LiveBoard({ parts }: Props) {
  const [sort, setSort] = useState("amount");
  const [query, setQuery] = useState("");
  const search = query.trim().toLowerCase();
  const shown = Q4_QUESTIONS.filter((q) =>
    `${q.title} ${q.applicant} ${proposalId(q)}`.toLowerCase().includes(search));
  if (sort === "name") shown.sort((a, b) => a.title.localeCompare(b.title, "en"));
  if (sort === "amount") shown.sort((a, b) => b.usd - a.usd);
  return <>
    <div className={base.boardBar}>
      <div className={base.boardControls}>
        <label className={`ws-field ${base.boardSearch}`}>
          <span aria-hidden>⌕</span>
          <input type="search" aria-label="Search proposals or applicants" placeholder="Search proposals or applicants"
            value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <label className={base.boardSort}>Sort
          <select value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="amount">Requested amount</option>
            <option value="name">Name</option>
            <option value="ballot">Ballot order</option>
          </select>
        </label>
      </div>
      <div className={base.boardFoot}>
        <span className={base.boardCount}>Bars show revealed shares. Approval depends on ZEC weight.</span>
        <span className={base.boardCount} role="status">{search && `${shown.length} of `}{Q4_QUESTIONS.length} proposals</span>
      </div>
    </div>
    {shown.length ? <ul className={base.list} aria-label="Proposals">
      {shown.map((q) => <li key={q4Anchor(q)} id={q4Anchor(q)} className={`${base.row} ${styles.question}`}>
        <div className={base.rowText}>
          <p className={base.name}><span className={base.qnum}>{proposalId(q)} · </span><QuestionLink q={q} /></p>
          <p className={base.applicant}>{q.applicant}</p>
        </div>
        <p className={base.amount}>${format(q.usd)}<small>requested</small></p>
        <Shares question={q} source={parts.find((p) => p.part === q.part)!} />
      </li>)}
    </ul> : <p className={base.boardEmpty}>No proposals match this search.</p>}
  </>;
}

// The two source ballots restart at Q1. Keep the original pair as the key
// even though the chart and proposal picker span the entire round.
export function ActivityChart({ parts }: Props) {
  const [selected, setSelected] = useState(q4Anchor(Q4_QUESTIONS[0]));
  const rows = Q4_QUESTIONS.map((q) => {
    const source = parts.find((p) => p.part === q.part)!;
    const counts = source.counts?.[q.id];
    return { q, source, key: q4Anchor(q), total: counts && sum(counts) };
  });
  const current = rows.find((row) => row.key === selected)!;
  const known = rows.flatMap(({ total }) => total === undefined ? [] : [total]);
  const max = Math.max(0, ...known);
  return <section className={base.card} aria-label="Proposal activity">
    {known.length > 0 && <>
      <p className={base.voteMissing}>
        {shareLabel(sum(known))} across {known.length} proposals with data.
        {" "}Select a bar or choose a proposal to see the breakdown.
      </p>
      <div className={styles.chart} role="group" aria-label="Revealed shares per proposal">
        {rows.map(({ q, key, total, source }) => {
          const count = total === undefined ? "Shares unavailable" : shareLabel(total);
          const label = `${proposalId(q)} · ${q.title} · ${count}${source.status === "stale" ? " · stale" : ""}`;
          return <button key={key} type="button" aria-pressed={key === selected}
            aria-label={label} data-empty={total === 0 || undefined} data-status={source.status}
            title={label} onClick={() => setSelected(key)}>
            {total !== undefined && <span style={{ height: max ? `${total / max * 100}%` : "0%" }} />}
          </button>;
        })}
      </div>
    </>}
    <label className={`${base.boardSort} ${styles.picker}`}>Proposal
      <select value={selected} onChange={(event) => setSelected(event.target.value)}>
        {rows.map(({ q, key }) => <option key={key} value={key}>{proposalId(q)} · {q.title}</option>)}
      </select>
    </label>
    <div className={styles.breakdown} aria-live="polite">
      <div>
        <p className={base.name}><Link href={q4ResultHref(current.q)} className={base.proposalLink}>
          {proposalId(current.q)} · {current.q.title} →
        </Link></p>
        <p className={base.applicant}>{current.q.applicant} · ${format(current.q.usd)} requested</p>
      </div>
      <Shares question={current.q} source={current.source} />
    </div>
  </section>;
}
