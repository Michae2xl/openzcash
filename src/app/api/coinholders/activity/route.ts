import { q4VotingOpen, roundParam } from "@/lib/coinholder/cycles";
import { Q4_PARTS } from "@/lib/coinholder/q4-live";
import { readCoinholderDashboard } from "@/lib/coinholder/analytics/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Keep the default Q3 archive contract. Q4 shares require an explicit round. */
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const id = roundParam(params.get("round") ?? undefined);
    if (id === "q4-2026") {
      const headers = { "Cache-Control": "no-store" };
      if (!q4VotingOpen()) return Response.json({ round: { id }, error: "VOTING_NOT_OPEN" }, { status: 409, headers });
      const { readQ4Live } = await import("@/lib/coinholder/q4-live-server");
      const live = await readQ4Live();
      const parts = live.map((source) => {
        const { roundId, questions } = Q4_PARTS.find((p) => p.part === source.part)!;
        return { ...source, roundId, questions };
      });
      return Response.json({
        round: { id }, unit: "revealed_shares",
        options: ["Accept", "Reject", "Lower amount", "Abstain"],
        administrationOptions: ["Accept", "Reject"], parts,
      }, { headers, status: parts.some((p) => p.counts) ? 200 : 503 });
    }
    if (id && id !== "q3-2026") return Response.json({ error: "UNKNOWN_ROUND" }, { status: 404 });
    const dashboard = await readCoinholderDashboard();
    const headers = { "Cache-Control": "public, max-age=60, stale-while-revalidate=60" };
    if (params.get("history") === "omit") {
      const { activity, revealHistory, ...refresh } = dashboard;
      void activity;
      void revealHistory;
      return Response.json({ ...refresh, activityOmitted: true }, { headers });
    }
    return Response.json(dashboard, { headers });
  } catch {
    return Response.json({ error: "COINHOLDER_READ_FAILED" }, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
