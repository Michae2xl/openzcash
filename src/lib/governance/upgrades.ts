import { HEIGHTS } from "@/lib/funding/consensus";
import type { SourceLink } from "./decisions";

/**
 * Mainnet protocol changes: the network upgrades the node reports
 * (getblockchaininfo `upgrades`, read through ZecBlock's Zebra-backed API on
 * 2026-09-24) plus the June 2026 Orchard soft fork, which has no upgrade entry,
 * and NU7, whose activation block was read through the Zcash Info block API on
 * 2026-11-13 (ZIP 259 lists the ZIPs it deployed).
 * `decidedBy` summarises how each change was adopted, per the research record
 * in src/data/governance/record.json; `topics` find the Arborist calls whose
 * agenda named it.
 */
export type UpgradeDef = {
  name: string;
  label: string;
  height: number;
  /** Recorded Mainnet day, for an activation newer than the daily block series. */
  date?: string;
  decidedBy: string;
  zips: number[];
  topics: RegExp[];
};

export const zipLink = (n: number): SourceLink => ({
  label: `ZIP ${n}`,
  href: `https://zips.z.cash/zip-${String(n).padStart(4, "0")}`,
});
export const blockLink = (h: number): SourceLink => ({
  label: "Activation block",
  href: `https://zecblock.com/block/${h}`,
});

/** The timestamp of block 3,685,000 (Zcash Info dashboard, read 2026-12-17; ZecBlock, read 2026-12-27). */
export const NU8_MAINNET_TIME = "2026-12-17T03:33:10Z";
export const NU8_MAINNET_DATE = NU8_MAINNET_TIME.slice(0, 10);

export const UPGRADES: UpgradeDef[] = [
  {
    name: "overwinter",
    label: "Overwinter",
    height: 347_500,
    decidedBy: "ECC-led ZIP process, node release",
    zips: [201, 200, 202, 203, 143],
    topics: [/\boverwinter\b/i],
  },
  {
    name: "sapling",
    label: "Sapling",
    height: 419_200,
    decidedBy: "ECC-led ZIP process, node release",
    zips: [205, 243],
    topics: [/\bsapling upgrade\b/i],
  },
  {
    name: "blossom",
    label: "Blossom",
    height: 653_600,
    decidedBy: "ZIP process (ECC, ZF), node release",
    zips: [206, 208],
    topics: [/\bblossom\b/i],
  },
  {
    name: "heartwood",
    label: "Heartwood",
    height: 903_000,
    decidedBy: "ZIP process (ECC, ZF), node release",
    zips: [250, 213, 221],
    topics: [/\bheartwood\b/i],
  },
  {
    name: "canopy",
    label: "Canopy",
    height: 1_046_400,
    decidedBy: "ZF community sentiment, then ZIP 1014",
    zips: [251, 207, 211, 212, 214, 215, 1014],
    topics: [/\bcanopy\b/i],
  },
  {
    name: "nu5",
    label: "NU5 · Orchard and Halo 2",
    height: 1_687_104,
    decidedBy: "ZIP process (ECC, ZF), node releases",
    zips: [252, 224, 225, 244, 216, 239],
    topics: [/\bnu\s?5\b/i],
  },
  {
    name: "nu6",
    label: "NU6 · ZCG and the lockbox",
    height: 2_726_400,
    decidedBy: "2024 polls and runoff, then ZIP 1015",
    zips: [253, 1015, 2001, 236],
    topics: [/\bnu\s?6(?![.\d])/i],
  },
  {
    name: "nu6.1",
    label: "NU6.1 · coinholder funding",
    height: 3_146_400,
    decidedBy: "2025 polls, then ZIP 1016",
    zips: [255, 1016, 271],
    topics: [/\bnu\s?6\.1\b/i],
  },
  {
    name: "orchard-mitigation",
    label: "Orchard mitigation soft fork",
    height: 3_363_426,
    decidedBy: "Emergency security response",
    zips: [257],
    topics: [/\bsoft fork\b/i],
  },
  {
    name: "nu6.2",
    label: "NU6.2 · Orchard emergency fix",
    height: 3_364_600,
    decidedBy: "Emergency upgrade, no poll",
    zips: [257],
    topics: [/\bnu\s?6\.2\b/i],
  },
  {
    name: "nu6.3",
    label: "NU6.3 · Ironwood",
    height: 3_428_143,
    decidedBy: "Joint proposal, no poll",
    zips: [258, 229, 2005, 2006],
    topics: [/\bnu\s?6\.3\b/i, /\bironwood\b/i],
  },
  {
    name: "nu7",
    label: "NU7 · 25-second blocks and the NSM",
    height: 3_543_405,
    decidedBy: "2026 coinholder vote on scope, then ZIP 259",
    zips: [259, 218, 235, 237, 207, 214, 2003, 2008],
    topics: [/\bnu\s?7\b/i],
  },
  {
    name: "nu8",
    label: "NU8 · Bonsai and the new lockbox",
    height: HEIGHTS.nu8,
    date: NU8_MAINNET_DATE,
    decidedBy: "ZIP 280, including the lockbox from the NU7.1 poll",
    zips: [280, 219, 233, 239, 248, 273, 274, 1018, 2002],
    topics: [/\bnu\s?8\b/i, /\bbonsai\b/i],
  },
];

/** Protocol work still being decided, shown apart from activated changes. */
export const PENDING_TOPICS: {
  label: string;
  status: string | null;
  topics: RegExp[];
  sources: SourceLink[];
}[] = [
  { label: "Crosslink", status: null, topics: [/\bcrosslink\b/i], sources: [] },
  {
    label: "Network Sustainability Mechanism · voluntary removals",
    status:
      "NU7 activated fee removal (ZIP 235) and reissuance (ZIP 237). NU8 adds voluntary removals (ZIP 233)",
    topics: [/\bnsm\b/i, /sustainability mechanism/i],
    sources: [zipLink(233), zipLink(259), zipLink(280)],
  },
];

export function matchesTopic(text: string, topics: RegExp[]): boolean {
  return topics.some((t) => t.test(text));
}
