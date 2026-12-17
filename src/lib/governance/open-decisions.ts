import { HEIGHTS } from "@/lib/funding/consensus";
import type { SourceLink } from "./decisions";
import { NU8_MAINNET_DATE } from "./upgrades";

const lockboxTerm = "ZCG can continue funding grants from its treasury. ZIP 1018 requires ZCG to credit 50,000 ZEC to the NSM within 30 days of activation, through separate transactions.";
const panelSplit = "ZecHub split 11 to 11 on the lockbox, with one abstention. The organizers ruled out a runoff.";
const minerSignals = "Of 38,451 blocks in the miner poll, 8,548 signaled opposition to the 20-second target and 29,901 carried no ballot.";

const mainnetBlock = HEIGHTS.nu8.toLocaleString("en-US");
export const NU8 = {
  height: HEIGHTS.nu8,
  mainnetBlock,
  testnetDate: "2026-12-11",
  mainnetDate: NU8_MAINNET_DATE,
  status: `NU8 activated on Mainnet at block ${mainnetBlock} on December 17, 2026. Public Testnet activated at block 4,726,000.`,
  scope: "NU8 includes the new lockbox (ZIP 1018). The 20-second block target (ZIP 223) remains a separate proposal.",
  bonsai: "Bonsai uses hash-based signatures for a new type of transparent address. Post-quantum protection for shielded transfers is a separate step.",
  reviewedAt: "2026-12-17",
  deployment: { label: "NU8 deployment (ZIP 280)", href: "https://zips.z.cash/zip-0280" },
  signature: { label: "Bonsai (ZIP 274)", href: "https://zips.z.cash/zip-0274" },
  testnet: { label: "Public Testnet status", href: "https://zakura.com/nu8/" },
  branchId: "0x42E13092",
  /** Live boards only: per-wallet status changes too often to copy here. */
  readiness: {
    code: { label: "Cryppit readiness board", href: "https://cryppit.github.io/nu8-readiness/" },
    guide: { label: "CanIShield guide", href: "https://canishield.vercel.app/nu8" },
    forum: { label: "Preparing Zodl for NU8", href: "https://forum.zcashcommunity.com/t/60055" },
    zebra: { label: "Zebra releases", href: "https://github.com/ZcashFoundation/zebra/releases" },
    zakura: { label: "Zakura releases", href: "https://github.com/zakura-core/zakura/releases" },
  },
};

export const NU71_RESULT = {
  lockboxTerm,
  panelSplit,
  minerSignals,
  date: "2026-12-01",
  announcement: {
    label: "Organizers’ decision",
    href: "https://forum.zcashcommunity.com/t/nu7-1-polling-results/59819/14",
  },
  lockboxDraft: {
    label: "Lockbox draft (ZIP 1018)",
    href: "https://zips.z.cash/zip-1018",
  },
  blockTimeDraft: { label: "ZIP 223", href: "https://zips.z.cash/zip-0223" },
  summary: "The five coordinating organizations found rough consensus for the Future Dev and Legal Defense Fund Lockbox and a 20-second block target.",
  implementation: NU8.status + " " + NU8.scope,
  funding: "Under NU7, ZCG received 8% of the block subsidy and the coinholder lockbox 12%. Since NU8, ZIP 1018 sends the 8% to a separate lockbox until the third halving. The 12% is unchanged. " + lockboxTerm,
  panels: "The lockbox drew 99.2% support by participating ZEC and a majority in four of five panels. " + panelSplit + " All five panels and 98.5% of participating ZEC supported 20-second blocks. " + minerSignals,
};

const timeline = {
  label: "Polling timeline",
  href: "https://forum.zcashcommunity.com/t/zcg-and-the-dev-fund-timeline-for-proposals-and-polling/58906",
};

export interface CalendarStep {
  /** The date as shown. */
  when: string;
  label: string;
  /** First and last day of the step (ISO, UTC); null while it has no end. */
  from: string;
  to: string | null;
  /** The UTC time the step ends, when the organizers announced one. */
  endsAt?: string;
  note?: string;
  source?: SourceLink;
}

export interface Pointer {
  label: string;
  links: SourceLink[];
}

export interface OpenDecision {
  title: string;
  /** How the organizers name the round. */
  round: string;
  /** Short name for calendar entries, e.g. "Dev Fund poll". */
  calendarName?: string;
  /** The polling window as shown, and its first and last day. */
  window: string;
  opens: string;
  closesAt: string;
  note: string;
  steps: CalendarStep[];
  pointers: Pointer[];
  source: SourceLink;
  reviewedAt: string;
}

export const OPEN_DECISION: OpenDecision = {
  title: "ZCG's share of the Dev Fund",
  round: "NU7.1 poll",
  calendarName: "Dev Fund poll",
  window: "Nov 16 – Dec 1",
  opens: "2026-11-16",
  closesAt: "2026-12-01T02:59:00Z",
  note: NU71_RESULT.summary,
  steps: [
    {
      when: "Nov 8",
      label: "Proposals closed",
      from: "2026-11-05",
      to: "2026-11-08",
      endsAt: "23:59 UTC",
    },
    {
      when: "Nov 10 and 13",
      label: "Draft questions",
      from: "2026-11-09",
      to: "2026-11-13",
    },
    {
      when: "By Nov 15",
      label: "Final questions",
      from: "2026-11-14",
      to: "2026-11-15",
    },
    {
      when: "Nov 16 – Dec 1, 02:59 UTC",
      label: "Coinholders and panels vote",
      from: "2026-11-16",
      to: NU71_RESULT.date,
    },
    {
      when: "Dec 1",
      label: "Rough consensus announced",
      from: NU71_RESULT.date,
      to: NU71_RESULT.date,
      note: NU71_RESULT.summary,
      source: NU71_RESULT.announcement,
    },
  ],
  pointers: [
    { label: "Published results", links: [NU71_RESULT.announcement, { label: "Miner tally", href: "https://miner-poll.zfnd.org/" }] },
    { label: "NU7.1 proposals", links: [NU71_RESULT.lockboxDraft, NU71_RESULT.blockTimeDraft] },
    { label: "Implementation", links: [NU8.testnet, NU8.deployment] },
    { label: "Poll and current rules", links: [
      timeline,
      { label: "ZIP 1015", href: "https://zips.z.cash/zip-1015" },
      { label: "ZIP 1016", href: "https://zips.z.cash/zip-1016" },
    ] },
  ],
  source: timeline,
  reviewedAt: "2026-12-01",
};

export type StepState = "done" | "now" | "next";

/** Where each step stands on a given day (ISO, UTC). */
export function stepStates(
  steps: readonly CalendarStep[],
  today: string,
): StepState[] {
  return steps.map((step) => {
    if (today < step.from) return "next";
    if (step.to !== null && today > step.to) return "done";
    return "now";
  });
}

export type PollStatus = "before" | "open" | "closed";

export function pollStatus(
  decision: Pick<OpenDecision, "opens" | "closesAt">,
  today: string,
): PollStatus {
  if (today < decision.opens) return "before";
  return Date.parse(today) >= Date.parse(decision.closesAt) ? "closed" : "open";
}

export const POLL_STATUS_LABEL: Record<PollStatus, string> = {
  before: "polling window",
  open: "polls open",
  closed: "polls closed",
};
