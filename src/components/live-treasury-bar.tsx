"use client";

import { useState } from "react";
import type { TreasurySummary } from "@/lib/zcash/treasury-summary";
import { useVisiblePoll } from "./use-visible-poll";
import { TreasuryPool } from "./treasury-pool";

export function LiveTreasuryBar({ initial }: { initial: TreasurySummary | null }) {
  const [t, setSummary] = useState(initial);
  useVisiblePoll<TreasurySummary>("/api/treasury-summary", 15_000, setSummary, !initial);
  if (!t || (!t.operating && !t.lockbox && !t.devLegal && !t.nsm)) return null;
  const pools = [t.operating, t.lockbox, t.devLegal, t.nsm].filter(
    (p): p is NonNullable<typeof p> => p !== null,
  );
  return (
    <div className="rd-treasury-inner">
      <div className="rd-treasury-pools">
        {pools.map((p) => (
          <TreasuryPool
            key={p.name}
            href={p.href}
            className={
              p.asOf ? "rd-treasury-pool is-dated" : "rd-treasury-pool"
            }
            title={p.exact}
          >
            {/* One name line, so the pool is always wide enough for both. */}
            <span className="rd-treasury-head">
              <span className="rd-treasury-name">{p.name}</span>
              {p.asOf ? (
                // Only when the sheet figure is stale or flagged: its date, quietly.
                <span className="rd-treasury-asof tnum" title={p.asOf.title}>
                  {p.asOf.date ? (
                    <>
                      <span className="rd-treasury-asof-lead">as of </span>
                      {p.asOf.date}
                    </>
                  ) : (
                    "undated"
                  )}
                </span>
              ) : null}
            </span>
            <span className="rd-treasury-zec tnum">
              {p.zec} <small>ZEC</small>
            </span>
            {p.usd ? (
              <span className="rd-treasury-usd tnum">
                ≈ {p.usd}
                {p.sub ? ` · ${p.sub}` : ""}
              </span>
            ) : null}
          </TreasuryPool>
        ))}
      </div>
      <span className="rd-treasury-meta tnum">
        {t.height ? <span>block {t.height}</span> : null}
        {t.height && t.price ? <span className="rd-treasury-dot"> · </span> : null}
        {t.price ? <span className="rd-treasury-price">ZEC {t.price}</span> : null}
      </span>
    </div>
  );
}
