import { readQ4 } from "@/lib/coinholder/q4-server";
import { COINHOLDER_REPOSITORY, Q4, READY_FOR_VOTE_LABEL, q4Phase, q4Totals } from "@/lib/coinholder/q4";
import { ballotTotals, proposalDirectory } from "@/lib/coinholder/q4-proposal-archive";
import { Q4_RESULTS_URL, q4ResultsPublished } from "@/lib/coinholder/cycles";

export const dynamic = "force-dynamic";

export async function GET() {
  const snapshot = await readQ4();
  const directory = await proposalDirectory(snapshot);
  const { proposals, administration } = directory;
  if (q4ResultsPublished() && proposals) {
    return Response.json({
      round: { ...Q4, issuesUrl: `https://github.com/${COINHOLDER_REPOSITORY}/issues` },
      phase: q4Phase().label, status: "published", submissionsOpen: false, resultsUrl: Q4_RESULTS_URL,
      applications: { status: snapshot.status, fetchedAt: snapshot.fetchedAt },
      proposals, administration, totals: q4Totals(proposals), ballotTotals: ballotTotals(directory),
      notes: "The 54 grant applications make up totals. ballotTotals also includes the FPF renewal. Amounts are in USD cents. Each decision follows FPF’s published result. Approval share excludes abstentions. Approval does not confirm payment.",
    }, { headers: { "Cache-Control": "no-store" } });
  }
  return Response.json({
    round: Q4, phase: q4Phase().label, requiredLabel: READY_FOR_VOTE_LABEL,
    status: snapshot.status, fetchedAt: snapshot.fetchedAt,
    totals: proposals === null ? null : q4Totals(proposals), proposals,
    administration,
    notes: `Open ${Q4.label} submissions with FPF's ready-for-vote label, plus any hidden application provisionally retained by a linked FPF review decision. Amounts reflect the latest applicant request in USD cents. Program administration is listed separately in administration and excluded from totals.`,
  }, { status: snapshot.status === "unavailable" ? 503 : 200, headers: { "Cache-Control": "no-store" } });
}
