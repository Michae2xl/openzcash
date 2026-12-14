"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { nu8Progress, nu8Timing, type Tip } from "@/lib/governance/nu8";

const TipContext = createContext<Tip | null>(null);

/** Use the public tip feed, never a wall-clock countdown, to establish that a height was reached. */
export function Nu8TipProvider({ children }: { children: ReactNode }) {
  const [tip, setTip] = useState<Tip | null>(null);
  useEffect(() => {
    let controller: AbortController | undefined;
    async function refresh() {
      controller?.abort();
      if (document.hidden) return;
      const request = new AbortController();
      controller = request;
      try {
        const response = await fetch("/api/chain-tip", { cache: "no-store", signal: request.signal });
        const data = response.ok ? await response.json() : null;
        if (!request.signal.aborted) {
          setTip(data && !data.stale && Number.isSafeInteger(data.height) &&
            Number.isFinite(data.observedAt) && Math.abs(Date.now() - data.observedAt) < 120_000
            ? { height: data.height, observedAt: data.observedAt } : null);
        }
      } catch {
        if (!request.signal.aborted) setTip(null);
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller?.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return <TipContext.Provider value={tip}>{children}</TipContext.Provider>;
}

export function ActivationTiming() {
  return <span>{nu8Timing(useContext(TipContext))}</span>;
}

export function ReadinessTiming() {
  const progress = nu8Progress(useContext(TipContext));
  if (!progress) return <>Check Mainnet compatibility for your version.</>;
  return progress.remaining === 0
    ? <>Mainnet has reached the NU8 activation block. Check your installed version before sending ZEC.</>
    : <>Check your installed version before NU8 activates on Mainnet.</>;
}
