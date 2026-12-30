"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition, type KeyboardEvent } from "react";
import { IconClose, IconSearch } from "@/components/icons";
import { Q4_PARTS, Q4_QUESTIONS, q4Anchor, q4ProposalHref, type Q4Question, type Q4LivePart } from "@/lib/coinholder/q4-live";
import base from "./coinholders.module.css";
import styles from "./live-voting.module.css";
import { ResultBar, ResultComparison, ResultHeader, ResultMode, sharePercent, shareValue, VoteDistribution, voteOptions } from "./result-bar";
import results from "./result-bar.module.css";
import { placeVoteLabels } from "./vote-labels";

const options = voteOptions.map(({ label, key }) => ({ label, color: base[`v_${key}`] }));
const format = (value: number) => value.toLocaleString("en-US");
const sum = (values: number[]) => values.reduce((total, n) => total + n, 0);
const shareLabel = (n: number) => `${format(n)} ${n === 1 ? "share" : "shares"}`;
const proposalId = (q: Q4Question) => q.issue === null ? "FPF" : `#${q.issue}`;
// A proposal with no revealed shares has no percentage and sorts after every real one.
const optionShare = (counts: number[] | undefined, total: number, key: string) =>
  counts && total > 0 ? shareValue(counts[voteOptions.findIndex(option => option.key === key)], total) : -1;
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
  return <VoteBreakdown question={question} status={source.status} counts={source.counts?.[question.id]} unit="shares" />;
}

export function VoteBreakdown({ question, status, counts, unit }: {
  question: Q4Question;
  status: Q4LivePart["status"];
  counts?: number[];
  unit: "shares" | "ZEC";
}) {
  const weighted = unit === "ZEC";
  const labelFor = weighted ? (n: number) => `${format(n)} ZEC` : shareLabel;
  const total = counts && sum(counts);
  const choices = options.slice(0, question.issue === null ? 2 : 4)
    .map((choice, i) => ({ ...choice, count: counts?.[i] }));
  // Zero shares have no segment. Keep them in the record without taking
  // any space from the positive options. Empty and unavailable stay distinct.
  const plotted = choices.filter(({ count }) => !total || count !== 0);
  const zeros = total ? choices.filter(({ count }) => count === 0) : [];
  const legend = useRef<HTMLDListElement>(null);

  useEffect(() => {
    const list = legend.current;
    if (!list || !counts || !total || typeof ResizeObserver === "undefined") return;
    const names = Array.from(list.querySelectorAll("dt"));
    const values = Array.from(list.querySelectorAll("dd"));
    const segments = Array.from(list.parentElement!.querySelectorAll<HTMLElement>(`.${results.track} > span`));
    const positive = counts.filter(count => count > 0);
    const fit = () => {
      const width = list.clientWidth;
      if (!width) return;
      // Follow the rendered cells when tiny percentages need extra room.
      const widths = segments.map(segment => segment.getBoundingClientRect().width);
      let start = 0;
      const labels = names.map((name, i) => {
        const segment = widths[i] || width * positive[i] / total;
        const center = start + segment / 2;
        start += segment;
        // Exact eighths of a ZEC can be wider than the option name.
        return { center, size: Math.max(name.getBoundingClientRect().width, weighted ? values[i].getBoundingClientRect().width : 0) };
      });
      placeVoteLabels(width, labels, 10).forEach(({ offset, lane }, i) => {
        names[i].parentElement!.style.flexBasis = widths[i] ? widths[i] + "px" : "";
        names[i].style.setProperty("--key-offset", `${offset}px`);
        if (weighted) values[i].style.translate = `${offset}px 0`;
        names[i].parentElement!.style.setProperty("--lane", String(lane));
      });
    };
    const observer = new ResizeObserver(fit);
    observer.observe(list);
    segments.forEach(segment => observer.observe(segment));
    names.forEach(name => observer.observe(name));
    if (weighted) values.forEach(value => observer.observe(value));
    return () => {
      observer.disconnect();
      if (weighted) values.forEach(value => value.style.removeProperty("translate"));
      names.forEach(name => {
        name.style.removeProperty("--key-offset");
        name.parentElement?.style.removeProperty("--lane");
        name.parentElement?.style.removeProperty("flex-basis");
      });
    };
  }, [counts, total, weighted]);

  function option({ label, color, count }: typeof choices[number]) {
    const value = count === undefined ? "Unavailable" : total
      ? `${labelFor(count)}, ${sharePercent(count, total)}` : labelFor(count);
    return <div key={label} style={{ flexGrow: count }}>
      <dt><span className={`${base.dot} ${color}`} aria-hidden />{label}</dt>
      <dd aria-label={value}>{count === undefined ? "—" : format(count)}</dd>
    </div>;
  }
  return <div className={`${base.vote} ${styles.shares}`} data-status={status}>
    <div className={styles.shareTotal}>
      {counts ? <VoteDistribution values={counts} options={voteOptions} unit={unit} /> : <div aria-hidden />}
      <span className={styles.totalCount}>{total === undefined ? (weighted ? "Tally unavailable" : "Shares unavailable") : labelFor(total)}</span>
      <dl ref={legend} className={styles.options} data-aligned={total ? true : undefined} aria-label={weighted ? "Final ZEC by option" : "Revealed shares by option"}>
        {plotted.map(option)}
      </dl>
      {zeros.length > 0 && <dl className={styles.zeros} aria-label={weighted ? "Options with no ZEC" : "Options with no revealed shares"}>
        {zeros.map(option)}
      </dl>}
    </div>
    {status === "stale" && <p className={base.voteMissing}>Last known {unit} · stale</p>}
  </div>;
}

export function ProposalPicker() {
  const [choice, setChoice] = useState("");
  const selected = Q4_QUESTIONS.find(q => String(q.issue ?? "fpf") === choice);
  const id = useId();
  return <div className={styles.picker}>
    <label htmlFor={id}>View one proposal at a time</label>
    <select id={id} value={choice} onChange={event => setChoice(event.target.value)}>
      <option value="">Choose a proposal</option>
      {Q4_QUESTIONS.map(q => <option key={q4Anchor(q)} value={q.issue ?? "fpf"}>
        {proposalId(q)} · {q.title}
      </option>)}
    </select>
    {selected ? <Link href={q4ProposalHref(selected)} prefetch={false}>Open →</Link> : <span>Open →</span>}
  </div>;
}

function QuestionLink({ q }: { q: Q4Question }) {
  return <Link className={base.proposalLink} href={q4ProposalHref(q)} prefetch={false}>{q.title}</Link>;
}

function ProposalRow({ q, source, compare }: { q: Q4Question; source: Q4LivePart; compare: boolean }) {
  const detail = source.details?.[q.id];
  const counts = source.counts?.[q.id] ?? null;
  const twoOptions = q.issue === null;
  const stale = source.status === "stale";
  return <li id={q4Anchor(q)} className={results.row}>
    <div className={results.proposal}>
      <div className={results.identity}>
        <span className={results.number}>{proposalId(q)}</span>
        <div className={results.description}>
          <QuestionLink q={q} />
          <div className={results.meta}><span>{q.applicant}</span></div>
        </div>
      </div>
    </div>
    <div className={results.amount}><span className="sr-only">Requested </span>${format(q.usd)}</div>
    {compare
      ? <ResultComparison unit="shares" values={counts} stale={stale} twoOptions={twoOptions} />
      : <ResultBar proposal={proposalId(q)} unit="shares" values={counts}
          options={twoOptions ? voteOptions.slice(0, 2) : voteOptions} stale={stale}>
          {detail?.summary && <p><strong>{detail.category || "Ballot summary"}</strong> · {detail.summary}</p>}
        </ResultBar>}
  </li>;
}

export function LiveBoard({ parts }: Props) {
  const [sort, setSort] = useState("volume");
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
    const volume = counts ? sum(counts) : -1;
    return { q, source, topic: source.details?.[q.id]?.category, volume,
      accepted: optionShare(counts, volume, "approve"), rejected: optionShare(counts, volume, "reject") };
  });
  const categories = [...new Set(entries.flatMap(row => row.topic ? [row.topic] : []))].sort();
  if (category && !categories.includes(category)) categories.push(category);
  const shown = entries.filter(({ q, topic }) =>
    (!category || topic === category) && (issue ? q.issue === Number(issue)
      : `${q.title} ${q.applicant} ${proposalId(q)} ${topic ?? ""}`.toLowerCase().includes(search)));
  if (sort === "volume") shown.sort((a, b) => b.volume - a.volume);
  if (sort === "accepted" || sort === "rejected") {
    // Equal shares fall back to more shares, then the lower proposal number (FPF has none and goes last).
    const number = (q: Q4Question) => q.issue ?? Number.MAX_SAFE_INTEGER;
    shown.sort((a, b) => b[sort] - a[sort] || b.volume - a.volume || number(a.q) - number(b.q));
  }
  if (sort === "name") shown.sort((a, b) => a.q.title.localeCompare(b.q.title, "en"));
  if (sort === "amount") shown.sort((a, b) => b.q.usd - a.q.usd);
  return <>
    <div className={results.controls}>
      <div className={"ws-field " + results.search}>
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
      {categories.length > 0 && <label className={results.filter}>
        <select aria-label="Category" aria-controls={listId} value={category} onChange={event => setCategory(event.target.value)}>
          <option value="">All categories</option>
          {categories.map(name => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>}
      <label className={results.sort}><span>Sort by</span>
        <select aria-label="Sort by" aria-controls={listId} value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="volume">Most shares</option>
          <option value="accepted">Most accepted</option>
          <option value="rejected">Most rejected</option>
          <option value="amount">Requested amount</option>
          <option value="name">Name</option>
          <option value="ballot">Ballot order</option>
        </select>
      </label>
      <ResultMode compare={compare} onChange={setCompare} />
    </div>
    {(search || category) && <p className={results.caption} role="status">{shown.length} of {Q4_QUESTIONS.length} proposals</p>}
    {shown.length ? (
      <div id={listId} data-unit="shares" className={`${results.board} ${compare ? results.compare : ""}`}>
        <ResultHeader unit="shares" compare={compare} sort={sort} onSort={setSort} />
        <ul className={base.list} aria-label="Proposals">
          {shown.map(({ q, source }) => <ProposalRow key={q4Anchor(q)} q={q} source={source} compare={compare} />)}
        </ul>
      </div>
    ) : <p id={listId} className={base.boardEmpty}>No proposals match this search.{category && <>{" "}<button type="button" className={base.boardButton}
        onClick={() => { setCategory(""); clear(); }}>Clear filters</button></>}</p>}
  </>;
}

// The two source ballots restart at Q1. Keep the original pair as the key
// even though the chart and proposal picker span the entire round.
export function ActivityChart({ parts, onSelectBallot }: Props & {
  onSelectBallot: (ballot: number) => void;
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
  const inspected = rows[hover ?? focus ?? -1];
  const known = rows.flatMap(({ total }) => total === undefined ? [] : [total]);
  const hasCounts = known.length > 0;
  const max = Math.max(0, ...known);

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = event.key === "ArrowLeft" ? index - 1 : event.key === "ArrowRight" ? index + 1
      : event.key === "Home" ? 0 : event.key === "End" ? rows.length - 1 : null;
    if (next === null) return;
    event.preventDefault();
    setHover(null);
    const bar = chart.current?.children[next];
    if (bar instanceof HTMLButtonElement) bar.focus();
  }

  if (!hasCounts) return null;
  return <section className={styles.distribution} aria-label="Proposal activity">
    <p className={base.voteMissing}>
      {shareLabel(sum(known))} across {known.length} proposals with data.
      {" "}Select a bar to open the proposal.
    </p>
    <ul className={base.voteLegend} aria-label="Proposal bar legend">
      {options.map(({ label, color }) => <li key={label}>
        <span className={base.dot + " " + color} aria-hidden />{label}
      </li>)}
    </ul>
    <p className="coin-sr-only" id={hint}>Use left or right arrows, Home and End to inspect. Press Enter to open a proposal.</p>
    <div className={styles.plot}>
      <div className={styles.scale} aria-hidden="true">
        {max > 0 && <span>{format(max)}</span>}<span>0</span>
      </div>
      <div ref={chart} className={styles.chart} role="group" aria-label="Revealed shares per proposal" aria-describedby={hint}
        onPointerLeave={() => setHover(null)} onBlur={() => setFocus(null)}>
        {rows.map(({ q, key, total, source }, index) => {
          const count = total === undefined ? "Shares unavailable" : shareLabel(total);
          const label = `${proposalId(q)} · ${q.title} · ${count}${source.status === "stale" ? " · stale" : ""}`;
          return <button key={key} type="button"
            tabIndex={index === (focus ?? 0) ? 0 : -1}
            aria-label={label} data-empty={total === 0 || undefined} data-status={source.status}
            onPointerEnter={(event) => { if (event.pointerType === "mouse") setHover(index); }}
            onFocus={() => setFocus(index)} onKeyDown={(event) => navigate(event, index)}
            title={label} onClick={() => onSelectBallot(q.issue ?? 0)}>
            {total !== undefined && <span aria-hidden className={styles.stack} style={{ height: max ? `${total / max * 100}%` : "0%" }}>
              {total > 0 && source.counts?.[q.id].map((n, i) => n > 0 &&
                <span key={i} className={options[i].color} style={{ height: `${n / total * 100}%` }} />)}
            </span>}
          </button>;
        })}
      </div>
    </div>
    <div className={styles.readout} aria-hidden="true">
      {inspected ? <>
        <span>{proposalId(inspected.q)} · {inspected.q.title}</span>
        <strong>{inspected.total === undefined ? "Unavailable" : shareLabel(inspected.total)}{inspected.source.status === "stale" ? " · stale" : ""}</strong>
      </> : <>
        <span>Proposals in ballot order</span>
        <strong className={styles.scrollHint}>Scroll ↔</strong>
      </>}
    </div>
  </section>;
}
