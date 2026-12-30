"use client";

import Link from "next/link";
import type { AdministrationRequest } from "@/lib/coinholder/administration";
import { useSearchParams } from "next/navigation";
import { Q4_QUESTIONS, q4ResultHref } from "@/lib/coinholder/q4-live";
import { Q4, q4Usd, type Q4ProposalSummary, type Q4Result } from "@/lib/coinholder/q4";
import { formatPct } from "@/lib/coinholder/derive";
import { displayProposalTopics } from "@/lib/coinholder/proposal-topics";
import base from "../coinholders.module.css";
import styles from "./proposals.module.css";

function RequestedAmount({ cents }: { cents: number | null }) {
  const text = cents === null ? "Not specified" : q4Usd(cents);
  // Nine characters fit at the display size; longer amounts keep their full precision.
  const style = cents === null ? undefined : { fontSize: 25 * Math.min(1, 9 / text.length) };
  return <strong className={cents === null ? styles.requestFallback : undefined} style={style}>{text}</strong>;
}

const administrationTopic = "Program administration";

type AdministrationRow = AdministrationRequest & { result?: Q4Result };

function Decision({ result }: { result: Q4Result }) {
  const approved = result.decision === "approved";
  return <Link href={result.verifyUrl} prefetch={false} className={styles.decision}>
    <span className={base.outcomeTag} data-outcome={approved ? "funded" : "rejected"}>{approved ? "Approved" : "Not approved"}</span>
    {result.approvalShare !== null && <span>{formatPct(result.approvalShare, 2)} approval</span>}
    <span className="sr-only">Verify {result.id === "fpf" ? "FPF renewal" : `#${result.id}`}</span>
    <span aria-hidden>→</span>
  </Link>;
}

function Administration({ requests, open }: { requests: AdministrationRow[]; open: boolean }) {
  if (!requests.length) return null;
  const renewal = Q4_QUESTIONS.find((q) => q.issue === null);
  return <section className={styles.administration} aria-labelledby="program-administration">
    <h2 id="program-administration" className={styles.sectionTitle} tabIndex={-1}>{administrationTopic} <span>Not a retroactive grant</span></h2>
    <ol className={styles.list}>
      {requests.map((request) => <li key={request.id}>
        <article className={styles.proposal}>
          <div className={styles.proposalContent}>
            <div className={styles.meta}><span className={styles.proposalNumber}>Forum</span>
              {request.result && <Decision result={request.result} />}
              {open && renewal && <Link className={styles.phase} href={q4ResultHref(renewal)}>Revealed shares →</Link>}
            </div>
            <h3><Link href={`${Q4.href}/fpf`}>{request.title}</Link></h3>
            <p className={styles.applicant}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="8" r="3.5" /><path d="M5 20v-1.5a7 7 0 0 1 14 0V20" /></svg>
              <span>{request.applicant}</span>
            </p>
            <p className={styles.summary}>{request.summary}</p>
            <p className={styles.disclosure}>{request.disclosure}</p>
          </div>
          <div className={styles.request}>
            <span>Requested</span>
            <strong>{q4Usd(request.requestedUsdCents)}</strong>
            <small>USD</small>
          </div>
          {request.result ? <Link className={styles.viewProposal} href={`${Q4.href}/fpf`}>View proposal →</Link> :
          <a className={styles.viewProposal} href={request.url} target="_blank" rel="noreferrer">
            Read on the forum <span aria-hidden>↗</span>
            <span className="sr-only">: {request.title}</span>
          </a>}
        </article>
      </li>)}
    </ol>
  </section>;
}

export function Proposals({ proposals, administration = [], open = false }: {
  proposals: Q4ProposalSummary[] | null;
  administration?: AdministrationRow[];
  open?: boolean;
}) {
  const params = useSearchParams();
  // A GitHub outage does not invalidate the separate request filed on the forum.
  if (proposals === null) return <Administration requests={administration} open={open} />;
  const entries = proposals.map((p) => ({ ...p, topics: displayProposalTopics(p), question: open && Q4_QUESTIONS.find((q) => q.issue === p.number) }));
  const topics = new Set(entries.flatMap((p) => p.topics.map((t) => t.label)));
  if (administration.length) topics.add(administrationTopic);
  const categories = [...topics].sort();
  const query = params.get("q") ?? "";
  const category = categories.includes(params.get("topic") ?? "") ? params.get("topic")! : "";
  const published = proposals.some(p => p.result) || administration.some(p => p.result);
  const outcome = params.get("outcome");
  const decision = published && (outcome === "approved" || outcome === "rejected") ? outcome : "";
  const defaultSort = published ? "ballot" : "newest";
  const sorts = ["highest", "lowest", "title", "newest", ...(published ? ["ballot", "approval"] : [])];
  const sort = sorts.includes(params.get("sort") ?? "") ? params.get("sort")! : defaultSort;
  function update(changes: Record<string, string>) {
    const next = new URLSearchParams(params.toString());
    if (published) next.set("round", Q4.id);
    for (const [key, value] of Object.entries(changes)) {
      if (value && !(key === "sort" && value === defaultSort)) next.set(key, value);
      else next.delete(key);
    }
    const search = next.toString();
    window.history.replaceState(null, "", `${Q4.href}${search ? `?${search}` : ""}${window.location.hash}`);
  }
  const needle = query.trim().toLowerCase();
  const issue = /^#(\d+)$/.exec(needle)?.[1];
  const shown = entries.filter((p) => (!decision || p.result?.decision === decision) &&
    (!category || p.topics.some((t) => t.label === category)) &&
    (issue ? String(p.number) === issue :
      `${p.number} ${p.title} ${p.organization ?? ""} ${p.applicant} ${p.summary ?? ""} ${p.topics.map((t) => t.label).join(" ")} ${p.category ?? ""}`.toLowerCase().includes(needle)))
    .sort((a, b) => {
      if (sort === "ballot") return 0; // Server returns the original order of both ballots.
      if (sort === "approval") return (b.result?.approvalShare ?? -1) - (a.result?.approvalShare ?? -1);
      if (sort === "title") return a.title.localeCompare(b.title);
      if (sort === "highest" || sort === "lowest") {
        if (a.requestedUsdCents === null) return b.requestedUsdCents === null ? 0 : 1;
        if (b.requestedUsdCents === null) return -1;
        return (a.requestedUsdCents - b.requestedUsdCents) * (sort === "highest" ? -1 : 1);
      }
      return a.createdAt && b.createdAt ? b.createdAt.localeCompare(a.createdAt) || b.number - a.number : b.number - a.number;
    });
  const requests = administration.filter((request) => !issue && (!decision || request.result?.decision === decision) && (!category || category === administrationTopic) &&
    `${administrationTopic} ${request.title} ${request.applicant} ${request.summary}`.toLowerCase().includes(needle));
  const count = shown.length + requests.length;
  const total = proposals.length + administration.length;
  const filtered = Boolean(query || category || decision);
  function clear() { update({ q: "", topic: "", outcome: "" }); }

  if (!total) return <div className={styles.empty}><h2>No proposals yet</h2><p>Official submissions will appear here.</p></div>;
  return <>
    <div className={styles.filters} data-published={published || undefined}>
      <label className={styles.search}><span className="sr-only">Search proposals</span><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4.5 4.5" /></svg><input type="search" placeholder="Search proposals" value={query} onChange={(e) => update({ q: e.target.value })} /></label>
      <label><span className="sr-only">Topic</span><select value={category} onChange={(e) => update({ topic: e.target.value })}><option value="">All topics</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
      {published && <label><span className="sr-only">Decision</span><select value={decision} onChange={(e) => update({ outcome: e.target.value })}>
        <option value="">All decisions</option><option value="approved">Approved</option><option value="rejected">Not approved</option>
      </select></label>}
      <label><span className="sr-only">Sort</span><select value={sort} onChange={(e) => update({ sort: e.target.value })}>
        {published && <><option value="ballot">Ballot order</option><option value="approval">Most approval</option></>}
        <option value="newest">Newest first</option><option value="highest">Highest request</option><option value="lowest">Lowest request</option><option value="title">Project A–Z</option>
      </select></label>
    </div>
    <div className={styles.resultCount}>
      <span role="status">{filtered ? `${count} of ${total} proposals` : `${shown.length} grant application${shown.length === 1 ? "" : "s"}`}</span>
      {requests.length > 0 && shown.length > 0 &&
        <a href="#program-administration">{requests.length} administration request{requests.length === 1 ? "" : "s"} <span aria-hidden>↓</span></a>}
      {filtered && <button type="button" onClick={clear}>Clear filters</button>}
    </div>
    {!proposals.length && !filtered && <p className={styles.notice}>No proposals yet on GitHub.</p>}
    {shown.length > 0 && <ol className={styles.list} aria-label="Official proposals">
      {shown.map((p) => <li key={p.number}>
        <article className={styles.proposal}>
          <div className={styles.proposalContent}>
            <div className={styles.meta}>
              <span className={styles.proposalNumber}>#{p.number}</span>
              {p.result && <Decision result={p.result} />}
              {p.question && <Link className={styles.phase} href={q4ResultHref(p.question)} prefetch={false}>Revealed shares →</Link>}
              {p.reviewDecisionUrl ? <span className={styles.category}>Provisionally listed by FPF</span> : null}
              {p.topics.map((topic) => <span key={topic.id} className={styles.category} data-category={topic.label} data-tone={topic.tone} title={topic.note}>{topic.label}</span>)}
            </div>
            <h2><Link href={`${Q4.href}/${p.number}`}>{p.title}</Link></h2>
            <p className={styles.applicant}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="8" r="3.5" /><path d="M5 20v-1.5a7 7 0 0 1 14 0V20" /></svg>
              <span>{p.organization ?? (p.applicant ? `@${p.applicant}` : "Applicant not specified")}</span>
            </p>
            {p.summary ? <p className={styles.summary}>{p.summary}</p> : null}
          </div>
          <div className={styles.request}>
            <span>Requested</span>
            <RequestedAmount cents={p.requestedUsdCents} />
            {p.requestedUsdCents !== null ? <small>USD</small> : null}
          </div>
          <Link className={styles.viewProposal} href={`${Q4.href}/${p.number}`}>
            View proposal <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14m-5-5 5 5-5 5" /></svg>
            <span className="sr-only">: {p.title}</span>
          </Link>
        </article>
      </li>)}
    </ol>}
    <Administration requests={requests} open={open} />
    {!count ? <div className={styles.empty}><h2>No matching proposals</h2><p>Try another name or topic.</p></div> : null}
  </>;
}
