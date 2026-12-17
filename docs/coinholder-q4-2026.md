# Q4 2026 Coinholder proposals and voting

The permanent **Proposals** entry is `/coinholders/proposals`, with direct
application pages at `/coinholders/proposals/:issueNumber`. The round is shown
inside the page rather than in the navigation. Old `/coinholders/q4-2026` links
and application URLs redirect to the collection. The program overview, Coinholder menu,
command palette and FPF page link to the round. Historical rounds keep their
existing result redirects.

## Sources and eligibility

- Repository: <https://github.com/Financial-Privacy-Foundation/ZcashCoinholderGrantsProgram>
- Required label (exact match): `Ready For Vote - All Steps Completed`.
- Schedule: <https://forum.zcashcommunity.com/t/q4-coinholder-directed-retroactive-grant-program-call-for-proposals/58598>

The source currently has no explicit Q4 label or milestone. The Q4 view selects
open issues created from the October 30, 2026 call through December 31, 2026.
Pull requests and decided, withdrawn or cancelled issues are excluded even if
they retain the ready label. Older rounds are not inferred from titles.
If FPF adds a round marker, update this selection rule and its tests together.
This page represents active submissions; it is not an archive of all Q4 votes.

FPF [kept Cryppit #87 in community review](https://forum.zcashcommunity.com/t/58901/8)
on November 21 while GitHub temporarily hid the issue. During that exception,
a direct GitHub 404 selects the [forum application](https://forum.zcashcommunity.com/t/58901)
for the same issue number and its $16,000 request. A visible issue follows the
normal eligibility rules. The mirror stops using the provisional forum record
in the final week of review (December 9 at 20:00 UTC), based on FPF's request
to restore access with about a week left. The detail page links the decision.

Program administration is filed on the forum, not as a GitHub application, so
the listing never contains it. `src/lib/coinholder/administration.ts` records
each such request with its forum link and the cycle whose vote carries it; for
Q4 2026 that is FPF's 2027 renewal ($58,000). The page lists it in its own
**Program administration** section below the applications, and the round's
Proposals count and total requested include it (on November 17, 2026, 54
GitHub applications plus this request made 55). The API returns it in `administration`, apart from
`proposals` and `totals`.

Amounts come from `Requested Grant Amount (USD)` in the application and are stored in cents.
An explicit amount may include a parenthetical `reduced from` or `increased from`
history note, optionally dated and referencing another section. For example,
`$1,620 (reduced from $2,000 on 2026-11-02 and to $1,620 on 2026-11-22, see Other Funding Sources)`
contributes $1,620 to the total. Each historical step must agree with the
stated direction and the final amount must match the explicit request. These
figures reflect applicants' latest requests. FPF's [review list](https://forum.zcashcommunity.com/t/59298)
records amounts at the submission deadline. Conditional amounts and arbitrary prose remain unknown.
Unrecognized or missing amounts stay unknown; project cost is not substituted.
The list sends summaries to the client and renders the full Markdown only on
the application page using the existing safe proposal renderer.

## Refresh and failure behavior

`src/lib/coinholder/q4-server.ts` reads all pages of the public GitHub issue
listing. It uses the existing optional server-side `GITHUB_TOKEN` and needs no
database. Successful snapshots are reused for five minutes on access. Failed
reads retry after one minute; a previous successful snapshot remains explicitly
stale. Without a complete successful read, figures are unavailable, not zero.
The cache is per process and is lost on restart.

`GET /api/coinholders/proposals` exposes the same summaries, source status and
last successful check. Initial unavailability returns HTTP 503. Proposal
bodies and credentials are not exposed by this endpoint.

## Voting and live data

[FPF confirmed the opening](https://forum.zcashcommunity.com/t/60272) on
December 17 at 19:16 UTC. Voting closes on December 29 at 20:00 UTC.
Results, Voting activity and Verify default to Q4. Select `?round=q3-2026`
for the archived charts and final weights.

The two public Valar summaries use independent question IDs and the same
snapshot block (3,685,010). The checked-in `src/lib/coinholder/q4-ballots.json`
records question IDs, applicants, issue numbers and amounts in ballot order.

- [Part 1](https://prod.vote-chain-primary.valargroup.org/shielded-vote/v1/vote-summary/42e8b4755c261f22c627c10aa3271c6f6553b8af8f939dbbd6d330dc22fb7b2a) has 23 requests for $3,451,100.
- [Part 2](https://prod.vote-chain-primary.valargroup.org/shielded-vote/v1/vote-summary/079e624335f7f3f79f9ca7cff80453cbd93a8a3b19286bbd6cf7963db708af0f) has 32 requests for $2,416,255 including the $58,000 FPF renewal (question 32, no GitHub issue).

Results lists all 55 proposals together, highest requested amount first.
Search by title, applicant or issue number, or switch to name or ballot order.
[Voting activity](coinholder-analytics.md#q4-2026-live-activity) uses one
proposal selector across seven charts. Both views preserve the source ballot
and question IDs. The wallet still presents two separate ballots.

During voting, Results, Voting activity and application details check the
vote chain every 60 seconds while visible. The server validates each part
independently against its round ID, active status, deadline, question list and
option labels. Reads use the Valar primary and fall back to the Zcash Foundation
mirror. Successful reads are cached for 55 seconds. Failures retry after 15
seconds and show the last dated values as stale or an unavailable notice.
An omitted counter on a valid option means zero. A missing option invalidates
the response. The pinned ballot stays readable independently of GitHub labels.

`GET /api/coinholders/activity?round=q4-2026` returns per-part source status,
questions and revealed share counts by question ID and option index. The order
is Accept, Reject, Lower amount, Abstain. The renewal has only Accept and
Reject. The endpoint returns 503 when neither part has data and 409 outside
the confirmed window. The default API and `?round=q3-2026` retain Q3 history.

One vote can yield many shares. The live view cannot establish voter counts,
ZEC weights, quorum or approvals. At final tally both rejection choices count
against Accept. Explicit abstentions count toward the 420,000 ZEC quorum.
Skipping a question records no abstention.

## Chart availability

The cast reader checks successful transactions against the two commitment
indexes. The daily share reader uses current counts on December 17. From
December 18 it also queries Valar’s archive at the last block before each
UTC midnight, checking the adjacent headers and both round IDs before
subtracting counters. Both readers work in bounded batches. Unavailable
history leaves the affected chart empty.

After voting closes, Voting activity can show share counts during tallying.
Charts that compare ZEC weights require finalized vote-chain data. Verify
stays pending until FPF publishes the official decisions and OpenZcash
archives and checks them.

## Validation

Unit coverage includes exact-label eligibility, historical exclusion, amounts,
phase boundaries, pagination, cache retries, source failures, removed labels,
search, filters, sorting, direct links and historical redirects. The public
navigation and Zarvis index also include the new entry.

The collection uses a compact round summary and schedule, searchable proposal
cards, and a Sources & method disclosure for eligibility details. Long applicant
summaries are limited to two lines in the list; the application remains complete
on its detail page. Refresh uses the same five-minute server cache. The page
also refreshes while visible without replacing a search field during typing.
Search (`q`), topic (`topic`) and ordering (`sort`) live in the collection URL.
Browser Back, reloads and shared collection links restore the same view. Filter
edits replace the current history entry through Next's native History API
integration, without refetching the page for every keystroke. Unknown topics or
sort values fall back to the unfiltered/default selection; clearing filters
preserves the selected ordering.

## Recurring cycles and adjacent pages

`src/lib/coinholder/cycles.ts` owns the active cycle, announced dates, phase and
route helpers. The shared timeline renders in Proposals, Program overview,
Results, Verify and The fund. Overview labels Q3 as the latest
**results**. The fund keeps pending requests outside its approved commitments.
The Copilot links to current proposals and the results archive.
Both public API indexes and the published Coinholder Copilot instructions identify
the current submissions endpoint separately from the dated round archive.

FPF describes the program as quarterly. Future dates must come from the next
announcement, not an automatic four-month offset. To advance the cycle, update
`ACTIVE_CYCLE` and its GitHub intake bounds together. The current proposal reader
uses that configuration; its internal `q4` names refer to the initial integration.
The page and API remain `/coinholders/proposals` and `/api/coinholders/proposals`.
Add a completed cycle to `ROUNDS` only after checking published outcomes; add
activity/verification sources only when they exist. The calendar alone never
creates results or a voting-chain identifier.

Historical result, verification and proposal-return links carry the round id,
so changing the active cycle does not redirect a Q3 record into a Q4 view.

If The fund cannot read its live balance source, it still renders the current
cycle and published payouts. Balance-dependent values remain unavailable;
no missing balance is presented as zero or counted as available funding.

The round cards share the existing Zcash brand mark, a concise in-progress
status, and a connected timeline. The timeline stacks vertically on narrow
screens; decorative graphics are separate from the text and dates. Scheduled
phases never turn into an inferred final result.

The timeline follows the announced windows. A window whose announced end has
passed shows a check mark, the open window is marked **Now**, and between two
windows the one that opens next is marked **Next**. The Results stage of the
pending views is never marked from the calendar. `cycleNote()` gives the one
sentence under the round name: between windows it names the one that closed
and the date the next opens ("Submissions are closed. Community review opens
Nov 16."); after the scheduled vote it falls back to the neutral line.

Proposals, Program overview and The fund show the round's illustration beside
that sentence: a zebra at a ballot box. It carries a ballot while submissions
are open, drops it in the box during the scheduled voting window and stands
beside the box the rest of the time. The drawing was generated for OpenZcash
with an image model and reduced to flat alpha masks in
`public/illustrations/zebra-*.png`, one for the ink and one for the ballot per
pose, which the stylesheet fills with the theme's ink and accent colours, so
the same files serve the light and dark themes. It is decorative and hidden
from assistive technology; the sentence beside it says where the round stands.
