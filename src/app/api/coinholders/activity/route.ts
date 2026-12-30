import { ACTIVE_CYCLE, Q4_RESULTS_URL, q4ResultsPublished, q4VotingOpen, roundParam } from "@/lib/coinholder/cycles";
import { Q4_PARTS } from "@/lib/coinholder/q4-live";
import { readCoinholderDashboard } from "@/lib/coinholder/analytics/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const archiveHeaders = { "Cache-Control": "public, max-age=60, stale-while-revalidate=60" };
const choices = {
  options: ["Accept", "Reject", "Lower amount", "Abstain"],
  administrationOptions: ["Accept", "Reject"],
};

/** Preserve the original Q3 default. Q4 uses independent questions on two ballots. */
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const id = roundParam(params.get("round") ?? undefined);
    if (id === "q4-2026") {
      if (q4ResultsPublished()) {
        const { readQ4Activity } = await import("@/lib/coinholder/q4-activity");
        const { parts, rows, activity, history } = await readQ4Activity();
        return Response.json({
          round: { id, label: ACTIVE_CYCLE.label, status: "FINALIZED", voteEndAt: ACTIVE_CYCLE.voteClose },
          source: { state: "snapshot", resultsUrl: Q4_RESULTS_URL },
          unit: "revealed_shares", weightUnit: "ZEC", ...choices,
          parts: parts.map(source => ({ ...source, ...Q4_PARTS.find(part => part.part === source.part) })),
          proposals: rows,
          ...(params.get("history") === "omit" ? { activityOmitted: true } : { activity, revealHistory: history }),
        }, { headers: archiveHeaders });
      }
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
        ...choices, parts,
      }, { headers, status: parts.some((p) => p.counts) ? 200 : 503 });
    }
    if (id && id !== "q3-2026") return Response.json({ error: "UNKNOWN_ROUND" }, { status: 404 });
    const dashboard = await readCoinholderDashboard();
    const headers = archiveHeaders;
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
