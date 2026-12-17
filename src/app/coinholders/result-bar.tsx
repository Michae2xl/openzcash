"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { BallotOption } from "@/lib/coinholder/types";
import base from "./coinholders.module.css";
import styles from "./result-bar.module.css";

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

// Keep geometric widths exact. Below the label threshold the number moves
// beneath the bar with its swatch, including subpixel positive results.
export function VoteDistribution({ values, options, unit }: { values: number[]; options: BallotOption[]; unit: Unit }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState<number | null>(null);
  useEffect(() => {
    if (!ref.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  const total = values.reduce((a, b) => a + b, 0);
  const pieces = options.flatMap(({ key, label }, i) => {
    if (!values[i]) return [];
    const part = values[i] / total;
    const percent = sharePercent(values[i], total);
    const outside = width !== null && part * width < 12 + 8 * percent.length;
    return [{ key, label, part, percent, outside }];
  });
  const small = pieces.filter(p => p.outside);
  return <span className={styles.distribution} aria-hidden>
    <span ref={ref} className={base.voteBar + " " + styles.track}>
      {pieces.map(({ key, label, part, percent, outside }) =>
        <span key={key} className={base["v_" + key]} title={label + " " + percent} style={{ width: (100 * part) + "%" }}>
          {!outside && <b>{percent}</b>}
        </span>)}
      {!total && <b>{unit === "ZEC" ? "No ZEC cast" : "No shares yet"}</b>}
    </span>
    {small.length > 0 && <span className={styles.tiny}>{small.map(({ key, label, percent }) =>
      <b key={key} title={label}><i className={base["v_" + key]} />{percent}</b>)}</span>}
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
  const [mode, setMode] = useState<"above" | "below" | "expanded" | null>(null);
  const total = values?.reduce((a, b) => a + b, 0) ?? 0;
  const unitLabel = unit === "shares" && total === 1 ? "share" : unit;
  const totalLabel = total.toLocaleString("en-US") + " " + unitLabel;
  const preview = () => {
    if (!root.current || mode) return;
    // A preview must clear the pinned header and the treasury strip.
    const { top, bottom } = root.current.getBoundingClientRect();
    setMode(top - 125 > window.innerHeight - bottom - 80 ? "above" : "below");
  };

  useEffect(() => {
    if (!mode) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMode(null);
    };
    // Wait for click, so collapsing an expanded row cannot move the next
    // target out from under a finger between pointerdown and pointerup.
    const outside = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setMode(null);
    };
    document.addEventListener("keydown", dismiss);
    document.addEventListener("click", outside);
    return () => {
      document.removeEventListener("keydown", dismiss);
      document.removeEventListener("click", outside);
    };
  }, [mode]);

  if (!values) return <p className={styles.missing}>{unit === "shares" ? "Shares unavailable" : "No tally published."}</p>;

  return <div ref={root} className={styles.inspector} data-mode={mode}
    onPointerEnter={event => { if (event.pointerType === "mouse") preview(); }}
    onPointerLeave={() => { if (mode !== "expanded") setMode(null); }}>
    <button type="button" className={styles.trigger} aria-expanded={!!mode}
      aria-controls={mode ? id : undefined} aria-describedby={mode ? id : undefined}
      aria-label={`${proposal}, ${totalLabel}${stale ? ", stale" : ""}, vote breakdown`}
      onFocus={event => { if (event.currentTarget.matches(":focus-visible")) preview(); }}
      onBlur={() => { if (mode !== "expanded") setMode(null); }}
      onClick={() => setMode(mode === "expanded" ? null : "expanded")}>
      <VoteDistribution values={values} options={options} unit={unit} />
      <Total total={total} unit={unit} stale={stale} />
    </button>
    {mode && <div className={styles.panel} id={id}>
      <dl aria-label={unit === "ZEC" ? "Final ZEC by option" : "Revealed shares by option"}>
        {options.map(({ key, label }, i) => <div key={key}>
          <dt><span className={`${base.dot} ${base[`v_${key}`]}`} aria-hidden />{label}</dt>
          <dd><span>{values[i].toLocaleString("en-US")}</span>
            {total > 0 && <small>{sharePercent(values[i], total)}</small>}
          </dd>
        </div>)}
      </dl>
      {(unit === "ZEC" || mode === "expanded") && children}
    </div>}
  </div>;
}
