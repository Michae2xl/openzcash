"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MarketDashboard } from "@/lib/markets/sources";

export function useMarketRefresh(initial: MarketDashboard) {
  const [data, setData] = useState(initial);
  const [refreshing, setRefreshing] = useState(false),
    [refreshFailed, setRefreshFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const request = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setRefreshing(true);
    const timeout = setTimeout(() => controller.abort(), 45_000);
    try {
      const r = await fetch("/api/markets", {
        signal: controller.signal,
        cache: "no-store",
      });
      if (!r.ok) throw Error();
      const next: MarketDashboard = await r.json();
      if (controller.signal.aborted ||
        !(Date.parse(next.snapshot.updatedAt) >= Date.parse(data.snapshot.updatedAt)) ||
        !Number.isFinite(Date.parse(next.snapshot.refreshAfter))) throw Error();
      setData(next);
      setRefreshFailed(next.snapshot.refreshFailed);
    } catch {
      setRefreshFailed(true);
    } finally {
      clearTimeout(timeout);
      request.current = null;
      setRefreshing(false);
      setAttempt(n => n + 1);
    }
  }, [data.snapshot.updatedAt]);
  useEffect(() => {
    // Re-arm after every attempt, including transport errors and older
    // responses that leave the previous snapshot untouched.
    if (refreshing) return;
    const due = Date.parse(data.snapshot.refreshAfter);
    // A page can immediately render the last snapshot while its replacement
    // is collecting. Join that collection without hiding the existing values.
    const delay = refreshFailed ? 60_000 : data.snapshot.refreshing
      ? 1_000
      : Math.max(5_000, Math.min(5 * 60_000, due - Date.now()));
    const update = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const timer = setTimeout(update, delay);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [data.snapshot, refresh, refreshing, refreshFailed, attempt]);
  useEffect(() => () => request.current?.abort(), []);
  return { data, refresh, refreshing, refreshFailed };
}
