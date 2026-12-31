import { cycleAdministration, type AdministrationRequest } from "./administration";
import { q4ResultsPublished } from "./cycles";
import { approvalShare, castZec } from "./derive";
import { proposalVerifyHref } from "./proposal-decision";
import { COINHOLDER_REPOSITORY, Q4, q4Summary, q4Totals, type Q4ProposalSummary, type Q4Result, type Q4Snapshot } from "./q4";
import { Q4_QUESTIONS, type Q4Question } from "./q4-live";
import { ROUNDS } from "./rounds";

type Directory = {
  proposals: Q4ProposalSummary[] | null;
  administration: (AdministrationRequest & { result?: Q4Result })[];
};

/** The source question number repeats on the second ballot. Join using the public ID. */
export function archivedResult(question: Q4Question): Q4Result {
  const id = String(question.issue ?? "fpf");
  const round = ROUNDS.find(r => r.id === Q4.id);
  const proposal = round?.proposals.find(p => p.id === id);
  if (!proposal?.tally || proposal.question !== question.id || proposal.part !== question.part) {
    throw new Error(`Missing Q4 result for ${id}`);
  }
  const { tally } = proposal;
  return {
    id, part: question.part, question: question.id,
    decision: proposal.outcome === "funded" ? "approved" : "rejected",
    tallyZec: question.issue === null ? { approve: tally.approve, reject: tally.reject } : tally,
    totalZec: castZec(tally), approvalShare: approvalShare(tally),
    verifyUrl: proposalVerifyHref(Q4.id, id),
  };
}

/** Once published, the two ballots determine the entire roster, identity and amount.
 * GitHub only supplements the archive with usernames, application text and tags. */
export async function proposalDirectory(snapshot: Q4Snapshot): Promise<Directory> {
  const administration = cycleAdministration();
  if (!q4ResultsPublished()) return { proposals: snapshot.proposals?.map(q4Summary) ?? null, administration };
  const { readQ4Archive } = await import("./q4-tally-archive");
  const parts = readQ4Archive();
  const applications = new Map(snapshot.proposals?.map(p => [p.number, p]));
  const proposals: Q4ProposalSummary[] = [];
  const requests: Directory["administration"] = [];
  for (const question of Q4_QUESTIONS) {
    const result = archivedResult(question);
    if (question.issue === null) {
      const request = administration.find(r => r.id === "fpf-admin-2027");
      if (!request) throw new Error("Missing Q4 administration request");
      requests.push({ ...request, result });
      continue;
    }
    const application = applications.get(question.issue);
    const detail = parts.find(p => p.part === question.part)?.details?.[question.id];
    proposals.push({
      number: question.issue, title: question.title, organization: question.applicant,
      requestedUsdCents: question.usd * 100, result,
      url: `https://github.com/${COINHOLDER_REPOSITORY}/issues/${question.issue}`,
      applicant: application?.applicant ?? question.applicant,
      createdAt: application?.createdAt ?? null, updatedAt: application?.updatedAt ?? null,
      summary: detail?.summary || application?.summary || null,
      category: application?.category || detail?.category || null,
      topicAnalysis: application?.topicAnalysis,
    });
  }
  return { proposals, administration: requests };
}

export function ballotTotals({ proposals, administration }: Directory) {
  if (!proposals) return null;
  const ballot = [...proposals, ...administration];
  const approved = ballot.filter(p => p.result?.decision === "approved");
  return {
    ...q4Totals(ballot), proposals: ballot.length,
    approved: approved.length, approvedUsdCents: q4Totals(approved).requestedUsdCents,
  };
}
