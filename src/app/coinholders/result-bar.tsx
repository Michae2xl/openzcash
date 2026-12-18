"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { BallotOption } from "@/lib/coinholder/types";
import base from "./coinholders.module.css";
import styles from "./result-bar.module.css";
import { placeVoteLabels } from "./vote-labels";

export const voteOptions: BallotOption[] = [
  { key: "approve", label: "Accept" },
  { key: "reject", label: "Reject" },
  { key: "rejectLower", label: "Lower amount" },
  { key: "abstain", label: "Abstain" },
];

type Unit = "ZEC" | "shares";
type SortKey = "name" | "amount" | "volume";

export function ResultMode({ compare, onChange }: {
  compare: boolean;
  onChange: (compare: boolean) => void;
}) {
  return <div className={styles.modes} role="group" aria-label="Display proposals">
    <button type="button" aria-pressed={!compare} onClick={() => onChange(false)}>
      <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M1 3h14M1 8h8M1 13h11" /></svg>
      Bars
    </button>
    <button type="button" aria-pressed={compare} onClick={() => onChange(true)}>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><rect x="1" y="2" width="14" height="12" rx="1.5" /><path d="M1 6h14M8 6v8" /></svg>
      Compare
    </button>
  </div>;
}

export function ResultHeader({ unit, compare, sort, onSort }: {
  unit: Unit;
  compare: boolean;
  sort: string;
  onSort: (key: SortKey) => void;
}) {
  function heading(key: SortKey, label: string) {
    return <button type="button" onClick={() => onSort(key)} aria-pressed={sort === key}>
      {label}{sort === key && <span aria-hidden>{key === "name" ? "↑" : "↓"}</span>}
    </button>;
  }
  return <div className={styles.header}>
    {heading("name", "Proposal")}
    {heading("amount", "Requested")}
    <ul className={styles.legend} aria-label="Vote bar legend">
      {voteOptions.map(({ key, label }) =>
        <li key={key}><span className={base['v_' + key]} aria-hidden />{label}</li>)}
    </ul>
    {heading("volume", unit === "shares" ? "Shares" : "Total ZEC")}
    <span className="sr-only">{compare ? "Percentage and amount by option" : "Select a bar for details"}</span>
  </div>;
}

export function sharePercent(count: number, total: number) {
  if (!total) return "—";
  const percent = 100 * count / total;
  if (count > 0 && percent < 0.1) return "<0.1%";
  if (count < total && percent > 99.9) return ">99.9%";
  return percent.toFixed(1) + "%";
}

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumSignificantDigits: 4 });
const exactZec = new Intl.NumberFormat("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

function Total({ total, unit, stale }: { total: number | null; unit: Unit; stale?: boolean }) {
  return <span className={styles.total} data-unit={unit}>
    {total === null ? "—" : unit === "ZEC" ? exactZec.format(total) : total.toLocaleString("en-US")}
    <span className={styles.unit}> {unit === "shares" && total === 1 ? "share" : unit}</span>
    {stale && <small>Stale</small>}
  </span>;
}

type Distribution = { values: number[] | null; unit: Unit; stale?: boolean };

export function ResultComparison({ values, unit, stale, twoOptions }: Distribution & { twoOptions?: boolean }) {
  const total = values?.reduce((a, b) => a + b, 0) ?? null;
  return <div className={styles.comparison}>
    <div className={styles.cells}>
      {voteOptions.map(({ key, label }, i) => {
        const n = values?.[i];
        const absent = twoOptions && i > 1;
        const amount = n == null ? null : unit === "ZEC" ? exactZec.format(n) : n.toLocaleString("en-US");
        return <span key={key} className={styles.value} data-zero={n === 0 || undefined}>
          <span className="sr-only">{label} </span>
          {absent ? <abbr title="Not on this ballot">N/A</abbr> : n == null || total == null ?
            <span aria-label="Unavailable">—</span> :
            <>
              <span className={styles.chip + " " + base["v_" + key]}>{sharePercent(n, total)}</span>
              <i aria-hidden>/</i>
              <span className={styles.raw} title={amount + " " + unit}>{amount}</span>
              {unit === "ZEC" && <span className={styles.short} aria-hidden>{compact.format(n)}</span>}
            </>}
        </span>;
      })}
    </div>
    <Total unit={unit} total={total} stale={stale} />
  </div>;
}

// Keep a single label for each unrounded segment. Move it just below the
// bar in the same colour if its text and the divider no longer fit.
export function VoteDistribution({ values, options, unit }: { values: number[]; options: BallotOption[]; unit: Unit }) {
  const total = values.reduce((a, b) => a + b, 0);
  const track = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const bar = track.current;
    if (!bar || !total || typeof ResizeObserver === "undefined") return;
    const labels = Array.from(bar.querySelectorAll<HTMLElement>(":scope > span > b"));
    const fit = () => {
      const rect = bar.getBoundingClientRect();
      if (!rect.width) return;
      const narrow = labels.map(label => {
        const segment = label.parentElement!.getBoundingClientRect();
        const size = label.getBoundingClientRect().width;
        return { label, size, center: segment.left - rect.left + segment.width / 2, width: segment.width };
      }).filter(({ size, width }) => size + 2 > width);
      const positions = placeVoteLabels(rect.width, narrow, 4);
      labels.forEach(label => {
        const index = narrow.findIndex(item => item.label === label);
        const position = positions[index];
        label.toggleAttribute("data-outside", !!position);
        label.style.setProperty("--offset", `${position?.offset ?? 0}px`);
        label.style.setProperty("--lane", String(position?.lane ?? 0));
      });
      const lines = Math.max(0, ...positions.map(p => p.lane + 1));
      bar.style.setProperty("--extra-lines", String(lines));
    };
    const observer = new ResizeObserver(fit);
    observer.observe(bar);
    labels.forEach(label => observer.observe(label));
    return () => observer.disconnect();
  }, [values, total]);

  return <span className={styles.distribution} aria-hidden>
    <span key={total ? "votes" : "empty"} ref={track} className={base.voteBar + " " + styles.track}>
      {options.map(({ key }, i) => {
        if (!values[i]) return null;
        const percent = sharePercent(values[i], total);
        return <span key={key} className={base["v_" + key]} style={{ width: (100 * values[i] / total) + "%" }}>
          <b data-short={percent.length === 4 || undefined}>{percent}</b>
        </span>;
      })}
      {!total && <b>{unit === "ZEC" ? "No ZEC cast" : "No shares yet"}</b>}
    </span>
  </span>;
}

type Props = Distribution & {
  proposal: string;
  options: BallotOption[];
  children?: ReactNode;
};

export function ResultBar({ proposal, options, values, unit, stale, children }: Props) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const total = values?.reduce((a, b) => a + b, 0) ?? 0;
  const unitLabel = unit === "shares" && total === 1 ? "share" : unit;
  const totalLabel = total.toLocaleString("en-US") + " " + unitLabel;

  useEffect(() => {
    if (!expanded) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
    };
    // Wait for click, so collapsing an expanded row cannot move the next
    // target out from under a finger between pointerdown and pointerup.
    const outside = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setExpanded(false);
    };
    document.addEventListener("keydown", dismiss);
    document.addEventListener("click", outside);
    return () => {
      document.removeEventListener("keydown", dismiss);
      document.removeEventListener("click", outside);
    };
  }, [expanded]);

  if (!values) return <p className={styles.missing}>{unit === "shares" ? "Shares unavailable" : "No tally published."}</p>;

  return <div ref={root} className={styles.inspector}>
    <button type="button" className={styles.trigger} aria-expanded={expanded}
      aria-controls={expanded ? id : undefined} aria-describedby={expanded ? id : undefined}
      aria-label={`${proposal}, ${totalLabel}${stale ? ", stale" : ""}, vote breakdown`}
      onClick={() => setExpanded(open => !open)}>
      <VoteDistribution values={values} options={options} unit={unit} />
      <Total total={total} unit={unit} stale={stale} />
    </button>
    {expanded && <div className={styles.panel} id={id}>
      <dl aria-label={unit === "ZEC" ? "Final ZEC by option" : "Revealed shares by option"}>
        {options.map(({ key, label }, i) => <div key={key}>
          <dt><span className={`${base.dot} ${base[`v_${key}`]}`} aria-hidden />{label}</dt>
          <dd><span>{values[i].toLocaleString("en-US")}</span>
            {total > 0 && <small>{sharePercent(values[i], total)}</small>}
          </dd>
        </div>)}
      </dl>
      {children}
    </div>}
  </div>;
}
