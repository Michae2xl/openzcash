"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition, type KeyboardEvent } from "react";
import { IconClose, IconSearch } from "@/components/icons";
import { ACTIVE_CYCLE } from "@/lib/coinholder/cycles";
import { Q4_PARTS, Q4_QUESTIONS, q4ActivityHref, q4Anchor, q4ResultHref, type Q4Question, type Q4LivePart } from "@/lib/coinholder/q4-live";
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
// Denominator is the shares revealed for this one question, including abstentions.
// Keep tiny nonzero proportions distinct from zero and partial totals from 100%.
function sharePercent(count: number, total: number) {
  const percent = 100 * count / total;
  if (count > 0 && percent < 0.1) return "<0.1%";
  if (count < total && percent > 99.9) return ">99.9%";
  return `${Number(percent.toFixed(1))}%`;
}
const proposalId = (q: Q4Question) => q.issue === null ? "FPF" : `#${q.issue}`;
type Props = { parts: Q4LivePart[] };

export function RefreshShares() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return <button type="button" className={`${base.segment} ${styles.refresh}`} aria-busy={pending} disabled={pending} onClick={() => start(() => router.refresh())}>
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
  return <div className={`${base.vote} ${styles.shares}`} data-status={source.status}>
    <div className={styles.shareTotal}>
      <div className={base.voteBar} aria-hidden>
        {counts && total ? counts.map((n, i) => n > 0 &&
          <span key={i} className={options[i].color} style={{ width: `${n / total * 100}%` }} />) : null}
      </div>
      <span>{total === undefined ? "Shares unavailable" : shareLabel(total)}</span>
    </div>
    <dl className={styles.options} aria-label="Revealed shares by option, count and percentage" data-renewal={question.issue === null || undefined}>
      {options.slice(0, question.issue === null ? 2 : 4).map(({ label, color }, i) =>
        <div key={label}><dt><span className={`${base.dot} ${color}`} aria-hidden />{label}</dt>
          <dd aria-label={counts ? undefined : "Unavailable"}>
            <span>{counts ? format(counts[i]) : "—"}</span>
            {counts && total ? <small> {sharePercent(counts[i], total)}</small> : null}
          </dd></div>)}
    </dl>
    {source.status === "stale" && <p className={base.voteMissing}>Last known shares · stale</p>}
  </div>;
}

const proposalHref = (q: Q4Question) => `${ACTIVE_CYCLE.href}/${q.issue ?? "fpf"}`;

export function ProposalPicker() {
  const [choice, setChoice] = useState("");
  const selected = Q4_QUESTIONS.find(q => String(q.issue ?? "fpf") === choice);
  const id = useId();
  return <div className={styles.picker}>
    <label htmlFor={id}>View one proposal at a time</label>
    <select id={id} value={choice} onChange={event => setChoice(event.target.value)}>
      <option value="">Choose from {Q4_QUESTIONS.length} proposals</option>
      {Q4_QUESTIONS.map(q => <option key={q4Anchor(q)} value={q.issue ?? "fpf"}>
        {proposalId(q)} · {q.title}
      </option>)}
    </select>
    {selected ? <Link href={proposalHref(selected)} prefetch={false}>Open →</Link> : <span>Open →</span>}
  </div>;
}

function QuestionLink({ q }: { q: Q4Question }) {
  return <Link className={base.proposalLink} href={proposalHref(q)} prefetch={false}>{q.title}</Link>;
}

function ProposalRow({ q, source }: { q: Q4Question; source: Q4LivePart }) {
  const [expanded, setExpanded] = useState(false);
  const detail = source.details?.[q.id];
  const id = q4Anchor(q);
  return <li id={id} className={`${base.row} ${styles.question}`}>
    <div className={base.rowText}>
      <p className={base.name}><span className={base.qnum}>{proposalId(q)} · </span><QuestionLink q={q} /></p>
      <p className={base.applicant}>{q.applicant}</p>
      <div className={styles.actions}>
        {detail?.summary && <button type="button" aria-expanded={expanded} aria-controls={`${id}-summary`}
          aria-label={`Ballot summary for ${proposalId(q)}`} onClick={() => setExpanded(!expanded)}>
          Summary <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden><path d="m2 4 4 4 4-4" stroke="currentColor" strokeWidth="1.5" /></svg>
        </button>}
        <Link href={q4ActivityHref(q)} prefetch={false} aria-label={`Activity for ${proposalId(q)}`}>Activity →</Link>
      </div>
    </div>
    <p className={base.amount}>${format(q.usd)}<small>requested</small></p>
    <Shares question={q} source={source} />
    {detail?.summary && <div hidden={!expanded} id={`${id}-summary`} className={styles.preview}>
      <span>{detail.category || "Ballot summary"}</span>
      <p>{detail.summary}</p>
      <Link href={proposalHref(q)} prefetch={false}>Open proposal {proposalId(q)} →</Link>
    </div>}
  </li>;
}

function Comparison({ id, entries }: {
  id: string;
  entries: { q: Q4Question; source: Q4LivePart }[];
}) {
  return <>
    <p className={styles.swipe}>Scroll across to compare all four options →</p>
    <div className={styles.compare} id={id} tabIndex={0} role="region" aria-label="Compare revealed shares">
      <table aria-label="Revealed shares and percentages by proposal">
        <thead><tr>
          <th scope="col">Proposal</th>
          <th scope="col">Shares</th>
          {options.map(({ label, color }) => <th scope="col" key={label}>
            <span className={`${base.dot} ${color}`} aria-hidden /> {label}
          </th>)}
          <th scope="col">Requested</th>
        </tr></thead>
        <tbody>{entries.map(({ q, source }) => {
          const counts = source.counts?.[q.id];
          const total = counts && sum(counts);
          return <tr key={q4Anchor(q)} id={q4Anchor(q)}>
            <th scope="row"><span>{proposalId(q)}</span>{" "}<QuestionLink q={q} /></th>
            <td>
              {total === undefined ? <span aria-label="Unavailable">—</span> :
                <Link href={q4ActivityHref(q)} prefetch={false} aria-label={`${shareLabel(total)}, activity for ${proposalId(q)}`}>{format(total)} ↗</Link>}
              {source.status === "stale" && <small>Stale</small>}
            </td>
            {options.map(({ label }, i) => <td key={label}>
              {q.issue === null && i >= 2 ? <abbr title="Option not on this ballot">N/A</abbr> :
                counts ? <>{format(counts[i])}{total ? <small> {sharePercent(counts[i], total)}</small> : null}</> :
                  <span aria-label="Unavailable">—</span>}
            </td>)}
            <td>${format(q.usd)}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
  </>;
}

export function LiveBoard({ parts }: Props) {
  const [sort, setSort] = useState("amount");
  const [compare, setCompare] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const clear = () => {
    setQuery("");
    input.current?.focus();
  };
  const search = query.trim().toLowerCase();
  const issue = /^#([0-9]+)$/.exec(search)?.[1];
  const entries = Q4_QUESTIONS.map(q => {
    const source = parts.find(p => p.part === q.part)!;
    const counts = source.counts?.[q.id];
    return { q, source, topic: source.details?.[q.id]?.category, volume: counts ? sum(counts) : -1 };
  });
  const categories = [...new Set(entries.flatMap(row => row.topic ? [row.topic] : []))].sort();
  if (category && !categories.includes(category)) categories.push(category);
  const shown = entries.filter(({ q, topic }) =>
    (!category || topic === category) && (issue ? q.issue === Number(issue)
      : `${q.title} ${q.applicant} ${proposalId(q)} ${topic ?? ""}`.toLowerCase().includes(search)));
  if (sort === "shares") shown.sort((a, b) => b.volume - a.volume);
  if (sort === "name") shown.sort((a, b) => a.q.title.localeCompare(b.q.title, "en"));
  if (sort === "amount") shown.sort((a, b) => b.q.usd - a.q.usd);
  return <>
    <div className={base.boardBar}>
      <div className={base.boardControls}>
        <div className={`ws-field ${base.boardSearch} ${styles.search}`}>
          <label htmlFor={`${listId}-search`}><IconSearch className={styles.icon} /></label>
          <input ref={input} id={`${listId}-search`} type="search" aria-controls={listId} aria-label="Search proposals or applicants"
            placeholder="Proposal, number or applicant" value={query} onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape" && query) {
                event.preventDefault();
                clear();
              }
            }} />
          {query && <button type="button" className={styles.clear} onClick={clear} aria-label="Clear search">
            <IconClose className={styles.icon} />
          </button>}
        </div>
        {categories.length > 0 && <label className={`${base.boardSort} ${styles.topic}`}>Category
          <select aria-controls={listId} value={category} onChange={event => setCategory(event.target.value)}>
            <option value="">All categories</option>
            {categories.map(name => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>}
        <label className={base.boardSort}>Sort
          <select aria-controls={listId} value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="amount">Requested amount</option>
            <option value="shares">Most shares</option>
            <option value="name">Name</option>
            <option value="ballot">Ballot order</option>
          </select>
        </label>
      </div>
      <div className={base.boardFoot}>
        <div className={base.segmented} role="group" aria-label="Display proposals">
          <button className={base.segment} type="button" aria-pressed={!compare} aria-controls={listId} onClick={() => setCompare(false)}>List</button>
          <button className={base.segment} type="button" aria-pressed={compare} aria-controls={listId} onClick={() => setCompare(true)}>Compare</button>
        </div>
        <span className={base.boardCount} role="status">{(search || category) && `${shown.length} of `}{Q4_QUESTIONS.length} proposals</span>
      </div>
    </div>
    {shown.length > 0 && compare ? <Comparison id={listId} entries={shown} /> : shown.length ? <ul id={listId} className={base.list} aria-label="Proposals">
      {shown.map(({ q, source }) => <ProposalRow key={q4Anchor(q)} q={q} source={source} />)}
    </ul> : <p id={listId} className={base.boardEmpty}>No proposals match this search.{category && <>{" "}<button type="button" className={base.boardButton}
        onClick={() => { setCategory(""); clear(); }}>Clear filters</button></>}</p>}
  </>;
}

// The two source ballots restart at Q1. Keep the original pair as the key
// even though the chart and proposal picker span the entire round.
export function ActivityChart({ parts, selectedBallot, onSelectBallot, open }: Props & {
  selectedBallot: number | null;
  onSelectBallot: (ballot: number | null) => void;
  open: boolean;
}) {
  const chart = useRef<HTMLDivElement>(null);
  const hint = useId();
  const [hover, setHover] = useState<number | null>(null);
  const [focus, setFocus] = useState<number | null>(null);
  const rows = Q4_QUESTIONS.map((q) => {
    const source = parts.find((p) => p.part === q.part)!;
    const counts = source.counts?.[q.id];
    return { q, source, key: q4Anchor(q), total: counts && sum(counts) };
  });
  const selected = rows.findIndex(({ q }) => (q.issue ?? 0) === selectedBallot);
  const current = rows[selected];
  const inspected = rows[hover ?? focus ?? selected];
  const known = rows.flatMap(({ total }) => total === undefined ? [] : [total]);
  const hasCounts = known.length > 0;
  const max = Math.max(0, ...known);

  // Follow the shared selector without moving the page away from its current chart.
  useEffect(() => {
    const strip = chart.current;
    const bar = strip?.children[selected];
    if (!strip || !bar) return;
    const reveal = () => {
      if (strip.scrollWidth <= strip.clientWidth) return;
      const bounds = strip.getBoundingClientRect();
      const target = bar.getBoundingClientRect();
      if (target.left < bounds.left || target.right > bounds.right) {
        strip.scrollLeft += target.left - bounds.left - (bounds.width - target.width) / 2;
      }
    };
    reveal();
    const resize = new ResizeObserver(reveal);
    resize.observe(strip);
    return () => resize.disconnect();
  }, [selected, hasCounts]);

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === "Escape") {
      onSelectBallot(null);
      return;
    }
    const next = event.key === "ArrowLeft" ? index - 1 : event.key === "ArrowRight" ? index + 1
      : event.key === "Home" ? 0 : event.key === "End" ? rows.length - 1 : null;
    if (next === null) return;
    event.preventDefault();
    setHover(null);
    const bar = chart.current?.children[next];
    if (bar instanceof HTMLButtonElement) bar.focus();
  }

  if (!hasCounts && !current) return null;
  return <section className={styles.distribution} aria-label="Proposal activity">
    {hasCounts && <>
      <p className={base.voteMissing}>
        {shareLabel(sum(known))} across {known.length} proposals with data.
        {" "}Select a bar or choose a proposal to see the breakdown.
      </p>
      <ul className={base.voteLegend} aria-label="Proposal bar legend">
        {options.map(({ label, color }) => <li key={label}>
          <span className={base.dot + " " + color} aria-hidden />{label}
        </li>)}
      </ul>
      <p className="coin-sr-only" id={hint}>Use left or right arrows, Home and End to inspect. Press Enter to select a proposal or Escape to clear.</p>
      <div className={styles.plot}>
        <div className={styles.scale} aria-hidden="true">
          {max > 0 && <span>{format(max)}</span>}<span>0</span>
        </div>
        <div ref={chart} className={styles.chart} role="group" aria-label="Revealed shares per proposal" aria-describedby={hint}
          onPointerLeave={() => setHover(null)} onBlur={() => setFocus(null)}>
          {rows.map(({ q, key, total, source }, index) => {
            const count = total === undefined ? "Shares unavailable" : shareLabel(total);
            const label = `${proposalId(q)} · ${q.title} · ${count}${source.status === "stale" ? " · stale" : ""}`;
            return <button key={key} type="button" aria-pressed={index === selected}
              tabIndex={index === (focus ?? Math.max(0, selected)) ? 0 : -1}
              aria-label={label} data-empty={total === 0 || undefined} data-status={source.status}
              onPointerEnter={(event) => { if (event.pointerType === "mouse") setHover(index); }}
              onFocus={() => setFocus(index)} onKeyDown={(event) => navigate(event, index)}
              title={label} onClick={() => onSelectBallot(index === selected ? null : (q.issue ?? 0))}>
              {total !== undefined && <span aria-hidden className={styles.stack} style={{ height: max ? `${total / max * 100}%` : "0%" }}>
                {total > 0 && source.counts?.[q.id].map((n, i) => n > 0 &&
                  <span key={i} className={options[i].color} style={{ height: `${n / total * 100}%` }} />)}
              </span>}
            </button>;
          })}
        </div>
      </div>
      <div className={styles.readout} aria-hidden="true">
        {inspected && inspected !== current ? <>
          <span>{proposalId(inspected.q)} · {inspected.q.title}</span>
          <strong>{inspected.total === undefined ? "Unavailable" : shareLabel(inspected.total)}{inspected.source.status === "stale" ? " · stale" : ""}</strong>
        </> : <>
          <span>Proposals in ballot order</span>
          <strong className={styles.scrollHint}>Scroll ↔</strong>
        </>}
      </div>
    </>}
    {current && <div className={styles.breakdown} aria-live="polite">
      <div>
        <p className={base.name}>{open ? <Link href={q4ResultHref(current.q)} className={base.proposalLink}>
          {proposalId(current.q)} · {current.q.title} →
        </Link> : <QuestionLink q={current.q} />}</p>
        <p className={base.applicant}>{current.q.applicant} · ${format(current.q.usd)} requested</p>
      </div>
      <Shares question={current.q} source={current.source} />
    </div>}
  </section>;
}
