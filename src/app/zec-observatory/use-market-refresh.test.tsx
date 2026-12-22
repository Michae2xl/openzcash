// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { MarketDashboard } from "@/lib/markets/sources";
import { useMarketRefresh } from "./use-market-refresh";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("recovers automatically after successive errors and a delayed stale response", async () => {
  vi.useFakeTimers();
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  const sample = (at: number) => ({ snapshot: {
    updatedAt: new Date(at).toISOString(), refreshAfter: new Date(at).toISOString(),
    refreshing: false, refreshFailed: false,
  } }) as MarketDashboard;
  const initial = sample(Date.now());
  const next = sample(Date.now() + 180_000);
  const fetcher = vi.fn().mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json(sample(Date.now() - 1000)))
    .mockResolvedValueOnce(Response.json(next));
  vi.stubGlobal("fetch", fetcher);
  const { result } = renderHook(() => useMarketRefresh(initial));
  for (const delay of [5000, 60_000, 60_000]) {
    await act(() => vi.advanceTimersByTimeAsync(delay));
    expect(result.current.data).toBe(initial);
    expect(result.current.refreshFailed).toBe(true);
  }
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(fetcher).toHaveBeenCalledTimes(4);
  expect(result.current.data).toEqual(next);
  expect(result.current.refreshFailed).toBe(false);
});
