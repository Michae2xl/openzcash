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
    <a href={url} target="_blank" rel="noreferrer">Part {part} · Vote chain ↗</a>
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
    <div className={base.voteBar} aria-hidden>
      {counts && total ? counts.map((n, i) => n > 0 &&
        <span key={i} className={options[i].color} style={{ width: `${n / total * 100}%` }} />) : null}
    </div>
    <dl className={styles.options} aria-label="Revealed shares by option">
      {options.slice(0, question.issue === null ? 2 : 4).map(({ label, color }, i) =>
        <div key={label}><dt><span className={`${base.dot} ${color}`} aria-hidden />{label}</dt>
          <dd>{counts ? format(counts[i]) : "—"}</dd></div>)}
    </dl>
    {source.status !== "current" && <p className={base.voteMissing}>
      {counts ? "Last known shares · stale" : "Shares unavailable"}
    </p>}
  </div>;
}

function QuestionLink({ q }: { q: Q4Question }) {
  return q.issue === null
    ? <a className={base.proposalLink} href={cycleAdministration("q4-2026")[0].url} target="_blank" rel="noreferrer">{q.title} ↗</a>
    : <Link className={base.proposalLink} href={`${ACTIVE_CYCLE.href}/${q.issue}`} prefetch={false}>{q.title}</Link>;
}

export function LiveBoard({ parts }: Props) {
  const [filter, setFilter] = useState(0);
  const [sort, setSort] = useState("ballot");
  const [query, setQuery] = useState("");
  const search = query.trim().toLowerCase();
  const shown = Q4_QUESTIONS.filter((q) => (!filter || q.part === filter) &&
    `${q.title} ${q.applicant} #${q.issue ?? "FPF"}`.toLowerCase().includes(search));
  if (sort === "name") shown.sort((a, b) => a.title.localeCompare(b.title, "en"));
  if (sort === "amount") shown.sort((a, b) => b.usd - a.usd);
  return <>
    <div className={base.boardBar}>
      <div className={base.boardControls}>
        <div className={base.segmented} role="group" aria-label="Filter by ballot">
          {[{ part: 0, questions: Q4_QUESTIONS }, ...Q4_PARTS].map(({ part, questions }) =>
            <button type="button" key={part} className={base.segment} aria-pressed={filter === part} onClick={() => setFilter(part)}>
              {part ? `Part ${part}` : "All"} <span className={base.segmentCount}>{questions.length}</span>
            </button>)}
        </div>
        <label className={`ws-field ${base.boardSearch}`}>
          <input type="search" aria-label="Search proposals or applicants" placeholder="Search proposals or applicants"
            value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <label className={base.boardSort}>Sort
          <select value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="ballot">Ballot order</option><option value="amount">Requested amount</option><option value="name">Name</option>
          </select>
        </label>
      </div>
      <div className={base.boardFoot}>
        {parts.filter((s) => !filter || s.part === filter).map((source) => <PartSource key={source.part} source={source} />)}
        <span className={base.boardCount} role="status">{shown.length} of {Q4_QUESTIONS.length} proposals</span>
      </div>
    </div>
    {shown.length ? <ul className={base.list} aria-label="Ballot questions">
      {shown.map((q) => <li key={q4Anchor(q)} id={q4Anchor(q)} className={`${base.row} ${styles.question}`}>
        <div className={base.rowText}>
          <p className={base.name}><span className={base.qnum}>Part {q.part} · Q{q.id} · </span><QuestionLink q={q} /></p>
          <p className={base.applicant}>{q.applicant}{q.issue && ` · #${q.issue}`}</p>
        </div>
        <p className={base.amount}>${format(q.usd)}<small>requested</small></p>
        <Shares question={q} source={parts.find((p) => p.part === q.part)!} />
      </li>)}
    </ul> : <p className={base.boardEmpty}>No proposals match this search.</p>}
  </>;
}

function PartChart({ source }: { source: Q4LivePart }) {
  const questions = Q4_QUESTIONS.filter((q) => q.part === source.part);
  const [selected, setSelected] = useState(1);
  const current = questions.find((q) => q.id === selected)!;
  const counts = source.counts;
  const totals = counts && questions.map((q) => sum(counts[q.id]));
  const max = totals && Math.max(...totals);
  return <section className={base.card} aria-label={`Part ${source.part} activity`}>
    <div className={styles.toolbar}>
      <h3 className={base.cardTitle}>Part {source.part} · {questions.length} questions</h3>
      <PartSource source={source} />
    </div>
    {totals && <>
      <p className={base.voteMissing}>
        {format(sum(totals))} shares across {totals.filter(Boolean).length} of {questions.length} questions. Select a bar to see the breakdown.
      </p>
      <div className={styles.chart} role="group" aria-label="Revealed shares per question">
        {questions.map((q, index) => {
          const label = `Q${q.id} · ${q.title} · ${format(totals[index])} shares`;
          return <button key={q.id} type="button" aria-pressed={q.id === selected}
            aria-label={label} data-empty={totals[index] === 0 || undefined} title={label} onClick={() => setSelected(q.id)}>
            <span style={{ height: max ? `${totals[index] / max * 100}%` : "0%" }} />
          </button>;
        })}
      </div>
    </>}
    <label className={`${base.boardSort} ${styles.picker}`}>Question
      <select value={selected} onChange={(event) => setSelected(Number(event.target.value))}>
        {questions.map((q) => <option key={q.id} value={q.id}>Q{q.id} · {q.title}</option>)}
      </select>
    </label>
    <div className={styles.breakdown} aria-live="polite">
      <p className={base.name}><Link href={q4ResultHref(current)} className={base.proposalLink}>Q{current.id} · {current.title} →</Link></p>
      <Shares question={current} source={source} />
    </div>
  </section>;
}

export function ActivityCharts({ parts }: Props) {
  return parts.map((source) => <PartChart key={source.part} source={source} />);
}
