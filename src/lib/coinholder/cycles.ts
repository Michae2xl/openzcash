/** Announced cycles are configured explicitly; dates never imply a published vote or result. */
export const READY_FOR_VOTE_LABEL = "Ready For Vote - All Steps Completed";
export const COINHOLDER_REPOSITORY = "Financial-Privacy-Foundation/ZcashCoinholderGrantsProgram";

export const Q4_ANNOUNCEMENT = "https://forum.zcashcommunity.com/t/q4-2026-coinholder-directed-retroactive-grant-program-cdrgp-voting-now-open/60272";
// FPF published the confirmation then. The vote chain may have opened earlier.
export const Q4_ANNOUNCED_AT = "2026-12-17T19:16:00Z";

// Published decisions are independent of both the scheduled close and chain finalization.
export const Q4_RESULTS_URL = Q4_ANNOUNCEMENT + "/32";
export const Q4_RESULTS_AT = "2026-12-29T20:07:58.177Z";

export function q4ResultsPublished(now = Date.now()) {
  return now >= Date.parse(Q4_RESULTS_AT);
}

export const ACTIVE_CYCLE = {
  id: "q4-2026",
  label: "Q4 2026",
  href: "/coinholders/proposals",
  source: "https://forum.zcashcommunity.com/t/q4-coinholder-directed-retroactive-grant-program-call-for-proposals/58598",
  submissionsOpen: "2026-10-30T00:00:00Z",
  submissionsClose: "2026-11-13T20:00:00Z",
  reviewOpen: "2026-11-16T00:00:00Z",
  reviewClose: "2026-12-16T20:00:00Z",
  // The calendar provides the opening day only. This is a day boundary, not a verified ballot time.
  voteOpen: "2026-12-17T00:00:00Z",
  voteClose: "2026-12-29T20:00:00Z",
  // No round label exists on GitHub yet. Bound intake to the announced call and quarter.
  intakeEnds: "2027-01-01T00:00:00Z",
  issuesUrl: `https://github.com/${COINHOLDER_REPOSITORY}/issues?q=${encodeURIComponent(`is:issue is:open label:"${READY_FOR_VOTE_LABEL}" created:2026-10-30..2026-12-31`)}`,
  applyUrl: `https://github.com/${COINHOLDER_REPOSITORY}/issues/new/choose`,
} as const;

export type AnnouncedCycle = { [K in keyof typeof ACTIVE_CYCLE]: string };

/** Only the active Q4 ballot has this confirmation. Keep calendar dates separate. */
export function q4VotingOpen(now = Date.now(), cycle: AnnouncedCycle = ACTIVE_CYCLE) {
  return cycle.id === "q4-2026" && cycle.id === ACTIVE_CYCLE.id
    && now >= Date.parse(Q4_ANNOUNCED_AT) && now < Date.parse(cycle.voteClose);
}

export function cycleWindows(cycle: AnnouncedCycle = ACTIVE_CYCLE) {
  return [
    { label: "Submissions", start: cycle.submissionsOpen, end: cycle.submissionsClose },
    { label: "Review", start: cycle.reviewOpen, end: cycle.reviewClose },
    { label: "Voting", start: cycle.voteOpen, end: cycle.voteClose },
  ];
}

export function cycleDateRange(start: string, end: string) {
  const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return `${date.format(new Date(start))} – ${date.format(new Date(end))}`;
}

function utcTime(iso: string) {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }).format(new Date(iso)) + " UTC";
}

export function cycleDeadline(cycle: AnnouncedCycle = ACTIVE_CYCLE) {
  return utcTime(cycle.submissionsClose);
}

/** `step` is the window that is open now (-1 between windows); `passed` counts the windows whose announced end is behind us. */
export type CyclePhase = { label: string; step: number; passed: number; beforeVoting: boolean };

export function cyclePhase(cycle: AnnouncedCycle = ACTIVE_CYCLE, now = Date.now()): CyclePhase {
  const passed = cycleWindows(cycle).filter((w) => now >= Date.parse(w.end)).length;
  const phase = (label: string, step: number) => ({ label, step, passed, beforeVoting: now < Date.parse(cycle.voteOpen) });
  if (now < Date.parse(cycle.submissionsOpen)) return phase("Upcoming round", -1);
  if (now < Date.parse(cycle.submissionsClose)) return phase("Accepting proposals", 0);
  if (now < Date.parse(cycle.reviewOpen)) return phase("Submissions closed", -1);
  if (now < Date.parse(cycle.reviewClose)) return phase("Community review", 1);
  if (now < Date.parse(cycle.voteOpen)) {
    const date = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(cycle.voteOpen));
    return phase(`Voting starts ${date}`, -1);
  }
  if (now < Date.parse(cycle.voteClose)) return phase(q4VotingOpen(now, cycle) ? "Voting open" : "Scheduled voting period", 2);
  if (cycle.id === "q4-2026" && q4ResultsPublished(now)) {
    return { ...phase("Final results", -1), passed: passed + 1 };
  }
  return phase("Awaiting published results", -1);
}

function cycleDay(value: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(value));
}

/** One sentence on where the round stands. Between windows it names the one that closed and the next to open; after the vote it infers nothing. */
export function cycleNote(cycle: AnnouncedCycle = ACTIVE_CYCLE, now = Date.now()) {
  const { step, passed } = cyclePhase(cycle, now);
  if (cycle.id === "q4-2026" && q4ResultsPublished(now)) return "Coinholders approved 11 of 55 proposals for $1,771,880. All 55 met the participation minimum.";
  if (step === 0) return "Submissions are open for the next coinholder vote.";
  if (step === 1) return "Community review is underway before the vote.";
  if (q4VotingOpen(now, cycle)) return `Complete both ballots in your wallet by ${cycleDay(cycle.voteClose)}, ${utcTime(cycle.voteClose)}.`;
  if (step === 2) return "The scheduled voting window is here. Follow FPF for voting instructions.";
  if (passed === 1) return `Submissions are closed. Community review opens ${cycleDay(cycle.reviewOpen)}.`;
  if (passed === 2) return `Community review is closed. Voting is scheduled to open ${cycleDay(cycle.voteOpen)}.`;
  return "Follow the announced schedule and published updates for this round.";
}

/** Historical links always carry an id, so a new default cycle cannot change their meaning. */
export function cycleHref(view: "results" | "activity" | "verify", id: string = ACTIVE_CYCLE.id) {
  return `/coinholders/${view}?round=${encodeURIComponent(id)}`;
}

export function roundParam(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value)?.trim().toLowerCase();
}
