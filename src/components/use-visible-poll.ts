"use client";

import { useEffect, useEffectEvent, useState } from "react";

/** Keep a server reading current without polling hidden tabs or overlapping requests. */
export function useVisiblePoll<T>(
  url: string, interval: number, onData: (value: T) => void, immediate = false,
) {
  const receive = useEffectEvent(onData);
  useEffect(() => {
    let pending: AbortController | undefined;
    async function refresh() {
      if (document.visibilityState !== "visible" || pending) return;
      const request = new AbortController();
      pending = request;
      const timeout = setTimeout(() => request.abort(), 12_000);
      try {
        const response = await fetch(url, { cache: "no-store", signal: request.signal });
        if (!response.ok) return;
        const value = await response.json();
        if (!request.signal.aborted && value != null) receive(value);
      } catch {
        // Keep the last reading. The next tick can recover without a reload.
      } finally {
        clearTimeout(timeout);
        if (pending === request) pending = undefined;
      }
    }
    function resume() {
      if (document.visibilityState === "hidden") {
        pending?.abort();
        pending = undefined;
      } else {
        void refresh();
      }
    }
    if (immediate) void refresh();
    const timer = setInterval(refresh, interval);
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("focus", resume);
    return () => {
      pending?.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("focus", resume);
    };
  }, [url, interval, immediate]);
}

type PriceResponse = { asset: string; currency: string; quote: { usd: number; stale: boolean } | null };

export function useLiveZecUsd(initial: number): number;
export function useLiveZecUsd(initial: number | null): number | null;
export function useLiveZecUsd(initial: number | null) {
  const [price, setPrice] = useState(initial);
  useVisiblePoll<PriceResponse>("/api/zec-price", 300_000, ({ asset, currency, quote }) => {
    if (asset === "ZEC" && currency === "USD" && quote?.stale === false &&
      Number.isFinite(quote.usd) && quote.usd > 0) setPrice(quote.usd);
  }, initial === null);
  return price;
}
