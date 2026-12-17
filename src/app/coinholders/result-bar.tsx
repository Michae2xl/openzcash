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

export function ResultHeader() {
  return <div className={styles.header}>
    <span><span className={styles.heading}>Proposal · </span><span className={styles.hint}>Select a bar for details</span></span>
    <span>Requested</span>
    <ul className={base.voteLegend} aria-label="Vote bar legend">
      {voteOptions.map(({ key, label }) =>
        <li key={key}><span className={`${base.dot} ${base[`v_${key}`]}`} aria-hidden />{label}</li>)}
    </ul>
  </div>;
}

// Percentages describe the bar, including abstentions. Do not round a small
// nonzero segment to zero, or a partial result to 100%.
export function sharePercent(count: number, total: number) {
  const percent = 100 * count / total;
  if (count > 0 && percent < 0.1) return "<0.1%";
  if (count < total && percent > 99.9) return ">99.9%";
  return `${Number(percent.toFixed(1))}%`;
}

type Props = {
  proposal: string;
  options: BallotOption[];
  values: number[];
  unit: "ZEC" | "shares";
  stale?: boolean;
  children?: ReactNode;
};

export function ResultBar({ proposal, options, values, unit, stale, children }: Props) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"above" | "below" | "expanded" | null>(null);
  const total = values.reduce((a, b) => a + b, 0);
  const totalLabel = `${total.toLocaleString("en-US")} ${unit === "shares" && total === 1 ? "share" : unit}`;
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

  return <div ref={root} className={styles.inspector} data-mode={mode}
    onPointerEnter={event => { if (event.pointerType === "mouse") preview(); }}
    onPointerLeave={() => { if (mode !== "expanded") setMode(null); }}>
    <button type="button" className={styles.trigger} aria-expanded={!!mode}
      aria-controls={mode ? id : undefined} aria-describedby={mode ? id : undefined}
      aria-label={`${proposal}, ${totalLabel}${stale ? ", stale" : ""}, vote breakdown`}
      onFocus={event => { if (event.currentTarget.matches(":focus-visible")) preview(); }}
      onBlur={() => { if (mode !== "expanded") setMode(null); }}
      onClick={() => setMode(mode === "expanded" ? null : "expanded")}>
      <span className={base.voteBar} aria-hidden>
        {options.map(({ key }, i) => values[i] > 0 ?
          <span key={key} className={base[`v_${key}`]} style={{ width: `${100 * values[i] / total}%` }} /> : null)}
      </span>
      <span className={styles.total} data-unit={unit}>{totalLabel}{stale && <small>Stale</small>}</span>
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
        <path d="m2 4 4 4 4-4" stroke="currentColor" strokeWidth="1.5" />
      </svg>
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
      {children}
    </div>}
  </div>;
}
