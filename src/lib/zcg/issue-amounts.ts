import "server-only";
import { listProposals } from "./proposals-repo";
import { currentReviewNumbers } from "./github-applications";
import { closedIssueDecision, requestedAmountFromBody, type IssueDecision } from "./github-applications-parse";
import { ghHeaders } from "./github-headers";
import { issueNumberFromLink } from "./issue-link";
import { getDb } from "@/lib/db/client";
import { readPublications, recordPublications } from "./publications-repo";

/**
 * Requested amounts for sheet under-review rows whose GitHub application is
 * NOT in the open "ready for review" set (e.g. #333, closed as declined on
 * GitHub while the spreadsheet — the source of truth — still lists it under
 * review). The sheet has no requested-amount column, so the issue body is the
 * only public source. Stage closure labels for the next publication day.
 * The sheet still wins on rows where it has a verdict.
 *
 * Warmed by the in-process cron; pages read the in-memory cache only. Cached
 * 24h per issue (closed applications don't change), including deleted issues
 * (404 → null) so they are not refetched every run.
 */

const GH_ISSUE = (n: number) =>
  `https://api.github.com/repos/ZcashCommunityGrants/zcashcommunitygrants/issues/${n}`;
const TTL_MS = 24 * 60 * 60 * 1000;

type IssuePublication = { missing: boolean; decision: IssueDecision | null };

type Entry = {
  amountUsd: number | null;
  missing: boolean;
  decision: IssueDecision | null;
  at: number;
};
type Store = { byNumber: Map<number, Entry>; warming: boolean };

// globalThis singleton: Next bundles routes/pages as separate module graphs,
// so module-level state would not be shared between the cron and the page.
const g = globalThis as unknown as { __zcgIssueAmounts?: Store };
const store: Store = (g.__zcgIssueAmounts ??= {
  byNumber: new Map(),
  warming: false,
});

export async function warmIssueAmounts(): Promise<{
  ok: boolean;
  fetched: number;
}> {
  if (store.warming) return { ok: true, fetched: 0 };
  store.warming = true;
  try {
    const [all, open] = await Promise.all([
      listProposals({}),
      currentReviewNumbers(),
    ]);
    // Skip only what the page's first-pass enrichment already covers: OPEN
    // ready-for-review applications. Anything else (closed, deleted, open but
    // already decided on GitHub) is fair game for amount recovery.
    const now = Date.now();
    let fetched = 0;
    for (const p of all) {
      if (p.program !== "zcg" || p.status !== "under_review") continue;
      const n = issueNumberFromLink(p.platformLink);
      if (n == null || open.has(n)) continue;
      const hit = store.byNumber.get(n);
      if (hit && now - hit.at < TTL_MS) continue;
      const issue = await fetchIssue(n);
      if (!issue) continue; // A transient failure is not a new source observation.
      await getDb().transaction((tx) => recordPublications(tx, "github-decision", [{
        key: String(n), value: { missing: issue.missing, decision: issue.decision },
        initial: { missing: false, decision: null },
      }]));
      store.byNumber.set(n, {
        amountUsd: requestedAmountFromBody(issue.body),
        missing: issue.missing,
        decision: issue.decision,
        at: Date.now(),
      });
      fetched++;
    }
    return { ok: true, fetched };
  } catch {
    return { ok: false, fetched: 0 };
  } finally {
    store.warming = false;
  }
}

async function fetchIssue(n: number): Promise<{
  body?: string;
  missing: boolean;
  decision: IssueDecision | null;
} | null> {
  try {
    const res = await fetch(GH_ISSUE(n), {
      headers: ghHeaders(),
      signal: AbortSignal.timeout(9_000),
      cache: "no-store",
    });
    // Deleted applications 404 — a fact worth surfacing (the page delists the
    // row). Other failures are treated as transient: no amount this round,
    // but not flagged missing.
    if (res.status === 404) return { missing: true, decision: null };
    if (!res.ok) return null;
    const json = (await res.json()) as {
      body?: string;
      state?: string;
      labels?: Array<{ name?: string }>;
    };
    const labels = (json.labels ?? []).map((l) => l.name ?? "");
    const decision = json.state === "closed" ? closedIssueDecision(labels) : null;
    return { body: json.body ?? undefined, missing: false, decision };
  } catch {
    return null;
  }
}

/** Cache-only read for page renders: never touches the network. */
export function getIssueAmounts(): Map<number, number | null> {
  const out = new Map<number, number | null>();
  for (const [n, e] of store.byNumber) out.set(n, e.amountUsd);
  return out;
}

/** Issue numbers whose application was deleted from GitHub (404). */
export async function getMissingIssues(): Promise<Set<number>> {
  const out = new Set<number>();
  const published = await readPublications<IssuePublication>("github-decision");
  for (const [n, e] of published) if (e?.missing) out.add(Number(n));
  return out;
}

/** Committee decisions already visible on GitHub (closed + decision label)
 * for issues the spreadsheet still lists as under review. Cache-only. */
export async function getIssueDecisions(): Promise<Map<number, IssueDecision>> {
  const out = new Map<number, IssueDecision>();
  const published = await readPublications<IssuePublication>("github-decision");
  for (const [n, e] of published) if (e?.decision) out.set(Number(n), e.decision);
  return out;
}
