import { HEIGHTS } from "@/lib/funding/consensus";
import type { SourceLink } from "./decisions";
import { NU8_MAINNET_DATE, NU8_MAINNET_TIME, zipLink } from "./upgrades";

const longDate = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const utcTime = (iso: string) => `${clock.format(new Date(iso))} UTC`;

/** ZIP 1018: no later than 30 days after Mainnet reaches the activation height. */
const removalDue = new Date(Date.parse(NU8_MAINNET_TIME) + 30 * 86_400_000).toISOString();

const lockboxTerm = "ZCG can continue funding grants from its treasury.";
const withdrawals = "No rule moves funds out of the new lockbox yet: withdrawals need a future ZIP.";
const removal = `ZIP 1018 also requires ZCG to remove 50,000 ZEC from circulation, credited to the NSM, no later than 30 days after activation (${longDate.format(new Date(removalDue))}).`;
const removalMeans = "The removal uses one or more Mainnet transactions under ZIP 233, which the ZCG Committee directs FPF to create. No consensus rule enforces it.";
const owners = "ZIP 1018 lists Sean Bowe (Tachyon Group), Zooko Wilcox (Shielded Labs) and Jason McGee (Shielded Labs) as its owners.";
const panelSplit = "ZecHub split 11 to 11 on the lockbox, with one abstention. The organizers ruled out a runoff.";
const statusQuo = "Four of five panels supported maintaining ZCG’s funding at least as strongly as the lockbox (ZCAP 59.6% against 54.1%). The organizers called the lockbox the only Dev Fund proposal that both coinholders and panels accepted.";
const accepted = "The organizers announced rough consensus for the lockbox and the 20-second target, the two proposals that a majority of participating ZEC and a majority of panels supported.";
const minerSignals = "Of 38,451 blocks in the miner poll, 8,548 signaled opposition to the 20-second target and 29,901 carried no ballot.";

const mainnetBlock = HEIGHTS.nu8.toLocaleString("en-US");
export const NU8 = {
  height: HEIGHTS.nu8,
  mainnetBlock,
  testnetDate: "2026-12-11",
  mainnetDate: NU8_MAINNET_DATE,
  /** The timestamp of the activation block. */
  mainnetTime: NU8_MAINNET_TIME,
  status: `NU8 activated on Mainnet at block ${mainnetBlock} on ${longDate.format(new Date(NU8_MAINNET_TIME))}, at ${utcTime(NU8_MAINNET_TIME)}. Public Testnet activated at block 4,726,000 on December 11.`,
  scope: "The NU7.1 lockbox (ZIP 1018) shipped inside NU8; no separate NU7.1 upgrade activated. The 20-second block target (ZIP 223) is not in ZIP 280, so the target stays at 25 seconds.",
  bonsai: "Bonsai uses hash-based signatures for a new type of transparent address. Post-quantum protection for shielded transfers is a separate step.",
  sapling: "New deposits stop: a payment into Sapling from another pool is rejected, and miners can no longer be paid there. Existing funds can move within Sapling or leave the pool. Ironwood remains available.",
  transactions: "Version 7 makes fees explicit and is the only format for post-quantum transparent inputs and outputs and for voluntary NSM contributions. Versions 5 and 6 remain valid.",
  /** When the ZIP 1018 removal falls due. */
  removalDue,
  reviewedAt: "2026-12-27",
  deployment: { label: "NU8 deployment (ZIP 280)", href: "https://zips.z.cash/zip-0280" },
  signature: { label: "Bonsai (ZIP 274)", href: "https://zips.z.cash/zip-0274" },
  testnet: { label: "Public Testnet status", href: "https://zakura.com/nu8/" },
  branchId: "0x42E13092",
  /**
   * ZIP 280 sets the protocol version. Each project's release notes name the first release
   * that follows NU8 and the last Mainnet block a release line supports; the day is that
   * block at the 25-second target. `lines` holds the lines published by `reviewedAt`,
   * earliest end first.
   */
  nodes: {
    protocolVersion: 170210,
    zebra: { first: "8.0.0" },
    zakura: { first: "1.10.0" },
    lines: [
      { name: "Zakura 1.10.x", lastBlock: 3_728_739, lastBlockDate: "2026-12-29" },
      { name: "Zakura 1.11.x", lastBlock: 3_752_904, lastBlockDate: "2027-01-05" },
      { name: "Zebra 8.0.x", lastBlock: 3_777_123, lastBlockDate: "2027-01-12" },
    ],
  },
  /** Live boards only: per-wallet status changes too often to copy here. */
  readiness: {
    code: { label: "Cryppit readiness board", href: "https://cryppit.github.io/nu8-readiness/" },
    guide: { label: "CanIShield guide", href: "https://canishield.vercel.app/nu8" },
    forum: { label: "Preparing Zodl for NU8", href: "https://forum.zcashcommunity.com/t/60055" },
    zebra: { label: "Zebra releases", href: "https://github.com/ZcashFoundation/zebra/releases" },
    zakura: { label: "Zakura releases", href: "https://github.com/zakura-core/zakura/releases" },
    sapling: zipLink(219),
    zebraNotes: { label: "Zebra 8.0.0 notes", href: "https://github.com/ZcashFoundation/zebra/releases/tag/v8.0.0" },
    zakuraNotes: { label: "Zakura 1.10.0 notes", href: "https://github.com/zakura-core/zakura/releases/tag/v1.10.0" },
  },
};

export const NU71_RESULT = {
  lockboxTerm,
  withdrawals,
  removal,
  removalMeans,
  owners,
  panelSplit,
  statusQuo,
  accepted,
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
  summary: "Zcash Foundation, ZODL, Shielded Labs, Valar Group and Project Tachyon found rough consensus for the Future Dev and Legal Defense Fund Lockbox and a 20-second block target.",
  implementation: NU8.status + " " + NU8.scope,
  funding: "Under NU7, ZCG received 8% of the block subsidy and the Coinholder-Controlled Fund 12%. Since NU8, ZIP 1018 sends the 8% to a separate lockbox until the third halving. The 12% is unchanged. " + [withdrawals, lockboxTerm, removal, removalMeans].join(" "),
  panels: "The lockbox drew 99.2% support by participating ZEC and a majority in four of five panels. " + panelSplit + " Maintaining ZCG’s existing funding drew 1.2% of participating ZEC and a majority in four panels. " + statusQuo + " All five panels and 98.5% of participating ZEC supported 20-second blocks. " + minerSignals,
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
  reviewedAt: "2026-12-27",
};

/**
 * What followed the decision, shown after the poll's own steps. The calendar feed
 * already carries these dates, so they stay out of `OPEN_DECISION.steps`.
 */
export const NU8_TIMELINE: CalendarStep[] = [
  { when: "Dec 4", label: "NU8 deployment ZIP created", from: "2026-12-04", to: "2026-12-04", source: NU8.deployment },
  { when: "Dec 8, 13:00 UTC", label: "Post-quantum poll closed", from: "2026-12-08", to: "2026-12-08" },
  { when: "Dec 11", label: "NU8 on public Testnet", from: NU8.testnetDate, to: NU8.testnetDate, source: NU8.testnet },
  { when: "Dec 14 and 15", label: "Zakura 1.10.0 and Zebra 8.0.0 released", from: "2026-12-14", to: "2026-12-15" },
  { when: `Dec 17, ${utcTime(NU8_MAINNET_TIME)}`, label: "NU8 on Mainnet", from: NU8.mainnetDate, to: NU8.mainnetDate, source: NU8.deployment },
];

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
