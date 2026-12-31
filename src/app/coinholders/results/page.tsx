import { ACTIVE_CYCLE, q4ResultsPublished, q4VotingOpen, roundParam } from "@/lib/coinholder/cycles";
import { ROUNDS } from "@/lib/coinholder/rounds";
import { PROGRAM } from "@/lib/coinholder/program";
import { LiveVoting } from "../live-voting";
import { ResultsView } from "../round-view";
import { pageMetadata } from "@/lib/seo/page-metadata";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: `Results · ${PROGRAM.officialName} · OpenZcash`,
  description: `Every ${PROGRAM.officialName} round: each proposal's outcome, requested amount and the ZEC voted for each answer.`,
  path: "/coinholders/results",
  card: {
    title: "Results",
    stat: `${ACTIVE_CYCLE.label} · Final results`,
  },
});

/**
 * ?round=<id> picks a round, ?round=all lists every verdict; the active cycle is the default.
 * Ids are matched case-insensitively: old links such as /coinholders/Q1-2026 redirect here as ?round=Q1-2026.
 */
export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ round?: string | string[] }>;
}) {
  const { round } = await searchParams;
  const id = roundParam(round);
  const match = ROUNDS.find((r) => r.id === id) ?? ROUNDS.find((r) => r.id === ACTIVE_CYCLE.id);
  const selected = id === "all" ? "all" :
    match && (match.id !== "q4-2026" || q4ResultsPublished()) ? match : "pending";
  if (selected === "pending" && q4VotingOpen()) {
    const { readQ4Live } = await import("@/lib/coinholder/q4-live-server");
    return <ResultsView selected={selected} current={<LiveVoting parts={await readQ4Live()} />} />;
  }
  return <ResultsView selected={selected} />;
}
