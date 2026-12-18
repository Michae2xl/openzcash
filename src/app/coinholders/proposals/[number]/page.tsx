import Link from "next/link";
import { notFound } from "next/navigation";
import { ProposalMarkdown } from "@/components/participate/workspace/proposal-markdown";
import { CopyPageLink } from "@/components/record-actions";
import { SourceRefresh } from "@/components/source-refresh";
import { cycleAdministration } from "@/lib/coinholder/administration";
import { cyclePhase, Q4_ANNOUNCED_AT } from "@/lib/coinholder/cycles";
import { displayProposalTopics } from "@/lib/coinholder/proposal-topics";
import { COINHOLDER_REPOSITORY, Q4, q4Timestamp, q4Usd } from "@/lib/coinholder/q4";
import { Q4_QUESTIONS, q4ResultHref, type Q4Question } from "@/lib/coinholder/q4-live";
import { readQ4 } from "@/lib/coinholder/q4-server";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { PartSource, Shares } from "../../live-board";
import { CycleStatus } from "../../cycle-view";
import { Q4Charts } from "../../activity/q4-dashboard";
import "../../analytics.css";
import { SourceStatus } from "../source-status";
import base from "../../coinholders.module.css";
import styles from "../proposals.module.css";
import detail from "./detail.module.css";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ number: string }> };

function ballotContext(slug: string, now = Date.now()) {
  const question = Q4.id === "q4-2026" && now >= Date.parse(Q4_ANNOUNCED_AT)
    ? Q4_QUESTIONS.find((q) => String(q.issue ?? "fpf") === slug) : undefined;
  return { question, phase: cyclePhase(Q4, now) };
}

export async function generateMetadata({ params }: Props) {
  const { number } = await params;
  const { question } = ballotContext(number);
  if (!question) return { title: "Proposal · Coinholder Grants · OpenZcash" };
  return pageMetadata({
    title: `${question.title} · ${Q4.label} · OpenZcash`,
    description: `${question.applicant} requested ${q4Usd(question.usd * 100)} in the ${Q4.label} Coinholder Grants round.`,
    path: `${Q4.href}/${number}`,
  });
}

function Neighbor({ question, previous = false }: { question?: Q4Question; previous?: boolean }) {
  const label = previous ? "Previous" : "Next";
  const text = previous ? "← Previous" : "Next →";
  if (!question) return <span className={detail.boundary} aria-hidden>{text}</span>;
  return <Link href={`${Q4.href}/${question.issue ?? "fpf"}`} prefetch={false}
    rel={previous ? "prev" : "next"} aria-label={`${label} proposal: ${question.title}`} title={question.title}>{text}</Link>;
}

function ProposalMenu({ question }: { question?: Q4Question }) {
  // Both ballots start at question 1. Keep the same combined order as Activity.
  const index = question ? Q4_QUESTIONS.indexOf(question) : -1;
  return <div className={detail.toolbar}>
    <Link href={Q4.href} className={detail.directory}>All proposals</Link>
    {index >= 0 && <nav aria-label="Proposals in ballot order" className={detail.pager}>
      <Neighbor question={Q4_QUESTIONS[index - 1]} previous />
      <span className={detail.position} title="Browse one proposal at a time in ballot order">{index + 1} of {Q4_QUESTIONS.length}</span>
      <Neighbor question={Q4_QUESTIONS[index + 1]} />
    </nav>}
    <CopyPageLink />
  </div>;
}

export default async function ProposalPage({ params }: Props) {
  const { number } = await params;
  const request = number === "fpf" ? cycleAdministration(Q4.id).find((r) => r.id === "fpf-admin-2027") : undefined;
  if (!request && !/^[1-9]\d*$/.test(number)) notFound();
  const { question, phase } = ballotContext(number);
  // A GitHub listing can change without changing the ballot. The FPF renewal
  // is sourced entirely from the forum and never needs that listing.
  const [snapshot, voting] = await Promise.all([
    request ? null : readQ4(),
    question ? import("@/lib/coinholder/q4-activity").then(m => m.readQ4Activity(question.issue ?? 0)) : null,
  ]);
  const proposal = snapshot?.proposals?.find((p) => p.number === Number(number));
  if (!proposal && !request && !question) {
    if (!snapshot || snapshot.status === "current") notFound();
    return <div className={`${base.page} ${styles.page}`}>
      <SourceStatus snapshot={snapshot} />
      <p className={base.lede}>This submission could not be checked. Please open the source above or try again shortly.</p>
    </div>;
  }

  const source = question && voting?.parts.find((p) => p.part === question.part);
  const ballot = question && source?.details?.[question.id];
  // The text of a GitHub submission can change after the ballot is frozen.
  const title = question?.title ?? request?.title ?? proposal!.title;
  const applicant = question?.applicant || request?.applicant || proposal?.organization || proposal?.applicant;
  const category = request ? "Program administration" : ballot?.category || proposal?.category;
  const topics = proposal?.topicAnalysis?.tags.length ? displayProposalTopics(proposal)
    .filter((topic) => topic.label.toLowerCase() !== category?.toLowerCase()) : [];
  const amount = question ? question.usd * 100 : request?.requestedUsdCents ?? proposal?.requestedUsdCents ?? null;
  const submittedAmount = proposal?.requestedUsdCents;
  const missingApplication = !request && !proposal;
  const status = question ? phase.label : proposal?.reviewDecisionUrl ? "Provisionally listed by FPF" : "Ready for vote";
  const url = request?.url ?? proposal?.url ?? `https://github.com/${COINHOLDER_REPOSITORY}/issues/${number}`;
  const sourceDate = request?.filedAt ?? proposal?.updatedAt;
  const summary = request?.summary || ballot?.summary || proposal?.summary;
  const showSummary = summary && summary !== title && !proposal?.body?.trim().includes(summary);

  return <div className={`${base.page} ${styles.page}`}>
    <ProposalMenu question={question} />
    <header className={detail.header}>
      <div>
        <div className={detail.eyebrow}>
          <span>{Q4.label}{question && " ballot"} · {request ? "FPF renewal" : `#${number}`}</span>
          <CycleStatus label={status} />
        </div>
        <h1 className={detail.title}>{title}</h1>
        {(applicant || category) && <div className={detail.identity}>
          {applicant && <span className={detail.applicant}>{applicant}</span>}
          {category && <span className={detail.category}>{category}</span>}
        </div>}
        {topics.length > 0 && <div className={detail.topics}>{topics.map((topic) =>
          <span key={topic.id} className={styles.category} data-tone={topic.tone} title={topic.note}>{topic.label}</span>
        )}</div>}
      </div>
      <dl className={detail.amount}>
        <dt>Requested · USD</dt>
        <dd>{amount === null ? "Not specified" : q4Usd(amount)}</dd>
      </dl>
    </header>

    {showSummary && <p className={detail.summary}>{summary}</p>}
    {request && <p className={detail.disclosure}>{request.disclosure}</p>}
    {question && voting && source && <section className={detail.activity} aria-labelledby="voting-activity">
      <SourceRefresh />
      <div className={base.shareHeading}>
        <h2 className={detail.sectionTitle} id="voting-activity">Voting activity</h2>
        <div className={detail.shortcuts}>
          {proposal && <a href="#application">Application ↓</a>}
          {voting.open && <Link href={q4ResultHref(question)} aria-label="Revealed shares in results">Results</Link>}
        </div>
      </div>
      <div className={base.card + " " + detail.shares}>
        <Shares question={question} source={source} />
        <p className={base.panelNote}>A vote can produce several shares. Percentages include all revealed shares for this proposal.{" "}
          {voting.open ? "ZEC weights stay private until the final tally." : "The chain tally and FPF’s funding decision are separate."}</p>
        <PartSource source={source} />
      </div>
      <div className="coinholder-analytics"><div className="coin-workspace">
        <div className={"coin-chart-stack " + detail.charts}>
          <Q4Charts selectedBallot={question.issue ?? 0} data={{
            rows: voting.rows, history: voting.history, activity: voting.activity, open: voting.open,
          }} />
        </div>
      </div></div>
    </section>}

    {snapshot && !missingApplication && <SourceStatus snapshot={snapshot} />}
    <div className={styles.detailBar} id="application">
      <a href={url} target="_blank" rel="noreferrer">
        {request ? "Read the renewal on the forum" : proposal?.reviewDecisionUrl ? "Full application on the forum" : "Source & discussion on GitHub"} ↗
      </a>
      {sourceDate && <span>{request ? "Filed" : proposal?.reviewDecisionUrl ? "FPF update" : "Edited"} <time dateTime={sourceDate}>{q4Timestamp(sourceDate)}</time></span>}
    </div>
    {missingApplication && <p className={styles.notice} role="status">Showing the published ballot. The full application is unavailable in the current GitHub listing.</p>}
    {question && submittedAmount != null && submittedAmount !== amount && <p className={styles.notice}>The GitHub submission lists {q4Usd(submittedAmount)}. The amount above comes from the published ballot.</p>}
    {proposal?.reviewDecisionUrl ? <div className={styles.markdown}>
      <p>FPF is keeping this application in review while its GitHub issue is hidden. It asked for access to be restored with about one week of review left. <a href={proposal.reviewDecisionUrl} target="_blank" rel="noreferrer">Read FPF’s decision ↗</a></p>
    </div> : proposal && <article className={`${styles.markdown} ${detail.article}`} aria-label="Application text">
      <ProposalMarkdown>{proposal.body || "No application text was provided. Open the GitHub submission for details."}</ProposalMarkdown>
    </article>}
  </div>;
}
