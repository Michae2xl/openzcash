import "server-only";
import { cached, LEDGER_TTL_MS } from "@/lib/cache/memo";
import { listProposals, type ProposalRow } from "./proposals-repo";
import { officialProposalListings } from "@/lib/participate/official-proposals-model";
import { getGrantApplications, type OfficeProposalDTO } from "./github-applications";
import { getIssueAmounts, getIssueDecisions, getMissingIssues } from "./issue-amounts";
import { publicationDay } from "./publication-policy";
import { PROPOSAL_STATUS_LABEL as STATUS_LABEL } from "./status-labels";
import { officialProposalVerdict } from "@/lib/coinholder/official-status";
import type { ProposalTableRow } from "@/app/zcg/proposals/proposals-table";
import { reconcileProposalRows } from "./reconcile-proposals";
import { spreadsheetSource } from "./source-links";
import { applyPublishedMinutes } from "./committee-minutes-projection";

function toTableRow(p: ProposalRow): ProposalTableRow {
  // A closed coinholder round shows FPF's official results, which the
  // spreadsheet (and its next-day publication) can still trail.
  const status =
    (p.program === "coinholder" ? officialProposalVerdict(p)?.status : null) ??
    p.status;
  return {
    id: p.id,
    program: p.program,
    title: p.title,
    platformLink: p.platformLink ?? null,
    applicant: p.applicantsRaw ?? "",
    submitted: p.submittedDate ?? "",
    decisionDate: p.decisionDate,
    status,
    statusRaw: p.statusRaw,
    ...(p.origin === "sheet" && !p.locked ? { statusSourceUrl: spreadsheetSource(p.sourceSheetGid, p.sourceRowIndex).sourceUrl ?? undefined } : {}),
    statusLabel: STATUS_LABEL[status] ?? status,
    source: "sheet",
  };
}

/** Shared source reads, not a second Participate snapshot or archive mutation. */
export async function readPublishedProposals() {
  const [all, applications, missingIssues, issueDecisions] = await Promise.all([
    cached(`listProposals:all:${publicationDay()}`, LEDGER_TTL_MS, () => listProposals({})),
    getGrantApplications(1000),
    getMissingIssues(),
    getIssueDecisions(),
  ]);
  const reconciled = reconcileProposalRows(all.map(toTableRow), applications, missingIssues, issueDecisions, getIssueAmounts());
  const published = applyPublishedMinutes(reconciled.rows);
  const queue = officialProposalListings(published.rows).filter(p => p.outcome === "under_review");
  return { all, ...reconciled, ...published, queue };
}

/** Use the same published issues as Participate, including records with only
 * a spreadsheet entry. A missing GitHub bio is not a missing proposal. */
export async function officeUnderReview(limit = 100): Promise<OfficeProposalDTO[]> {
  const { queue, applications } = await readPublishedProposals();
  const byNumber = new Map(applications.map(a => [a.number, a]));
  return queue.slice(0, limit).map(p => {
    const app = byNumber.get(p.issueNumber);
    return {
      number: p.issueNumber, title: p.title, amount: p.requestedUsd,
      applicant: app?.applicant ?? "", createdAt: p.submitted,
      summary: app?.summary ?? null, url: p.url,
    };
  });
}
