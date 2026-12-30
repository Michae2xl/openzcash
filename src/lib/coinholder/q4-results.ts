import published from "../../../data/coinholder/q4-2026-fpf.json";
import part1 from "../../../data/coinholder/q4-2026-part1-summary.json";
import part2 from "../../../data/coinholder/q4-2026-part2-summary.json";
import { COINHOLDER_REPOSITORY, Q4_ANNOUNCEMENT, Q4_RESULTS_URL } from "./cycles";
import { Q4_PARTS } from "./q4-live";
import type { Round, RoundProposal } from "./types";

// Outcomes and ZEC are transcribed from FPF post 32. They are independent of
// the live comparison with Valar. The two ballots restart at question one.
const byIssue = new Map(published.map((row) => [row.id, row]));
const summaries = [part1, part2];
const proposals = Q4_PARTS.flatMap(({ part, questions }) =>
  questions.map(({ id: question, issue, title, applicant, usd }): RoundProposal => {
    const id = String(issue ?? "fpf");
    const result = byIssue.get(id);
    const source = summaries[part - 1].proposals.find((p) => p.id === question);
    if (!result || !source || result.usd !== usd || result.weights.length !== (issue ? 4 : 2))
      throw new Error(`Missing or mismatched Q4 result for ${id}`);
    const [approve, reject, rejectLower, abstain = 0] = result.weights;
    const links = [{ label: "Forum", href: `https://forum.zcashcommunity.com/t/${result.forum}` }];
    if (issue) links.push({ label: `GitHub #${id}`, href: `https://github.com/${COINHOLDER_REPOSITORY}/issues/${id}` });
    return {
      id, part, question, title, applicant, links,
      requestedUsdCents: result.usd * 100,
      summary: source.description.split("- Category:")[0].trim(),
      outcome: result.approved ? "funded" : "rejected",
      tally: { approve, reject, ...(issue ? { rejectLower } : {}), abstain },
      ...(!issue ? { notes: ["FPF administers the program and submitted this 2027 renewal. The ballot offered only Accept and Reject."] } : {}),
    };
  }),
);

export const Q4_2026: Round = {
  id: "q4-2026",
  label: "Q4 2026",
  announcedAs: "Q4 2026 Coinholder-Directed Retroactive Grant Program",
  status: "results",
  tagline: "11 of 55 approved",
  summary: "Coinholders approved 11 of 55 proposals for $1,771,880 of the $5,867,355 requested. All 55 reached the 420,000 ZEC minimum.",
  windows: [
    { label: "Proposals", value: "Oct 30 – Nov 13, 2026", start: "2026-10-30", end: "2026-11-13" },
    { label: "Review", value: "Nov 16 – Dec 16, 2026", start: "2026-11-16", end: "2026-12-16" },
    { label: "Voting", value: "Dec 17 – Dec 29, 2026 · 20:00 UTC", start: "2026-12-17", end: "2026-12-29" },
  ],
  ballot: [
    { key: "approve", label: "Accept" },
    { key: "reject", label: "Reject · do not support the project" },
    { key: "rejectLower", label: "Reject · would reconsider at a lower amount" },
    { key: "abstain", label: "Abstain" },
  ],
  votingSystem: "The Valar vote chain used two independently numbered ballots with a common snapshot at block 3,685,010.",
  turnout: "Participation ranged from 1,624,577.125 to 1,630,439 ZEC per question. The same ZEC can vote on multiple questions.",
  closePrice: { usd: 861.49, date: "2026-12-29" },
  talliesSource: { label: "both finalized Valar vote-chain summaries", href: "https://svote.valargroup.org/vote-status" },
  proposals,
  notes: [
    "Part 1 had 3 approvals out of 23 ($945,000). Part 2 had 8 out of 32 ($826,880), including $58,000 for FPF’s 2027 administration.",
    "Abstain led on 44 proposals. Three still passed because Accept exceeded both rejection choices combined. Abstentions count toward quorum only.",
    "FPF announced approvals on December 29. The fund records payments separately when confirmed.",
  ],
  changes: [
    "Two ballots covered 54 retroactive grants and one administration renewal. The renewal offered only Accept and Reject.",
  ],
  sources: [
    { label: "Official results (FPF)", href: Q4_RESULTS_URL },
    { label: "Voting rules (FPF)", href: Q4_ANNOUNCEMENT },
    { label: "Proposals (FPF)", href: "https://forum.zcashcommunity.com/t/59298" },
    ...Q4_PARTS.map(({ part, roundId }) => ({
      label: `Valar tally · Part ${part}`,
      href: `https://prod.vote-chain-primary.valargroup.org/shielded-vote/v1/vote-summary/${roundId}`,
    })),
    { label: "Bitfinex close · Dec 29 UTC", href: "https://api-pub.bitfinex.com/v2/candles/trade:1D:tZECUSD/hist?start=1798502400000&end=1798588799999" },
  ],
};
