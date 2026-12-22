// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useLiveZecUsd, useVisiblePoll } from "./use-visible-poll";

const fetcher = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetcher.mockReset());
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("keeps the server reading, retries after failure and pauses in the background", async () => {
  fetcher.mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ height: "3,702,254" }))
    .mockResolvedValueOnce(Response.json({ height: "3,702,255" }));
  const receive = vi.fn();
  const { unmount } = renderHook(() => useVisiblePoll("/api/treasury-summary", 15_000, receive));
  expect(fetcher).not.toHaveBeenCalled();
  await act(() => vi.advanceTimersByTimeAsync(30_000));
  expect(receive).toHaveBeenCalledExactlyOnceWith({ height: "3,702,254" });
  const visibility = vi.spyOn(document, "visibilityState", "get");
  visibility.mockReturnValue("hidden");
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(fetcher).toHaveBeenCalledTimes(2);
  visibility.mockReturnValue("visible");
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("focus"));
  });
  expect(receive).toHaveBeenLastCalledWith({ height: "3,702,255" });
  expect(fetcher).toHaveBeenCalledTimes(3);
  unmount();
  window.dispatchEvent(new Event("focus"));
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(fetcher).toHaveBeenCalledTimes(3);
});

it("aborts an in-flight navigation count on unmount", async () => {
  const receive = vi.fn();
  let finish!: (value: Response) => void;
  fetcher.mockImplementation(() => new Promise<Response>(resolve => { finish = resolve; }));
  const { unmount } = renderHook(() => useVisiblePoll("/api/nav-counts", 300_000, receive, true));
  unmount();
  expect(fetcher.mock.calls[0][1].signal.aborted).toBe(true);
  await act(async () => finish(Response.json({ "/zcg/office": "60" })));
  expect(receive).not.toHaveBeenCalled();
});

it("only replaces a ZEC valuation with a fresh positive USD quote", async () => {
  for (const [usd, stale] of [[900, true], [0, false], [610, false]]) {
    fetcher.mockResolvedValueOnce(Response.json({ asset: "ZEC", currency: "USD", quote: { usd, stale } }));
  }
  const { result } = renderHook(() => useLiveZecUsd(600));
  await act(() => vi.advanceTimersByTimeAsync(600_000));
  expect(result.current).toBe(600);
  await act(() => vi.advanceTimersByTimeAsync(300_000));
  expect(result.current).toBe(610);
});
