import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const reader = vi.hoisted(() => ({ readCoinholderDashboard: vi.fn() }));
vi.mock("@/lib/coinholder/analytics/server", () => reader);
const live = vi.hoisted(() => vi.fn());
vi.mock("@/lib/coinholder/q4-live-server", () => ({ readQ4Live: live }));
afterEach(() => { vi.restoreAllMocks(); live.mockReset(); });
import { GET } from "./route";

const dashboard = {
  round: { id: "q3-2026" },
  sourceState: "verified",
  activity: { buckets: [{ casts: 12 }] },
  revealHistory: { days: ["2026-09-17"] },
  proposals: [{ id: 8 }],
};
const get = (query = "") => GET(new Request(`https://openzcash.org/api/coinholders/activity${query}`));

beforeEach(() => {
  reader.readCoinholderDashboard.mockReset();
  reader.readCoinholderDashboard.mockResolvedValue(dashboard);
});

describe("public Coinholder activity", () => {
  it("serves active shares per part only on explicit Q4 requests", async () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-19T10:00:00Z"));
    const missing = { part: 2, status: "unavailable", counts: null };
    live.mockResolvedValue([{ part: 1, status: "current", counts: { 1: [4, 0, 0, 1] } }, missing]);
    const response = await get("?round=Q4-2026");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const data = await response.json();
    expect(data.unit).toBe("revealed_shares");
    expect(data.parts[0].questions).toHaveLength(23);
    expect(data.parts[1].questions).toHaveLength(32);
    expect(data.parts[1].counts).toBeNull();
    live.mockResolvedValue([{ ...missing, part: 1 }, missing]);
    expect((await get("?round=q4-2026")).status).toBe(503);
    now.mockReturnValue(Date.parse("2026-12-29T20:00:00Z"));
    expect((await get("?round=q4-2026")).status).toBe(409);
    expect((await get("?round=q4-2099")).status).toBe(404);
    expect(live).toHaveBeenCalledTimes(2);
    expect(reader.readCoinholderDashboard).not.toHaveBeenCalled();
  });

  it("serves the verified series without a community or session", async () => {
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("public, max-age=60, stale-while-revalidate=60");
    expect(await response.json()).toEqual(dashboard);
    expect(reader.readCoinholderDashboard).toHaveBeenCalledOnce();
  });

  it("omits fixed historical series from subsequent source checks", async () => {
    const response = await get("?history=omit");
    const body = await response.json();
    expect(body).toEqual({ round: dashboard.round, sourceState: "verified", proposals: dashboard.proposals, activityOmitted: true });
    expect(body).not.toHaveProperty("activity");
    expect(body).not.toHaveProperty("revealHistory");
  });

  it("returns a non-cacheable failure without leaking internal diagnostics", async () => {
    reader.readCoinholderDashboard.mockRejectedValue(new Error("private infrastructure detail"));
    const response = await get();
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ error: "COINHOLDER_READ_FAILED" });
  });
});
