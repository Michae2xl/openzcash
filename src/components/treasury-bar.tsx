import { getTreasurySummary } from "@/lib/zcash/treasury-summary";
import { LiveTreasuryBar } from "./live-treasury-bar";

/**
 * The treasuries, pinned to the bottom of every shell page: ZCG's operating
 * balance, the Lockbox / Coinholder pool, the Dev & Legal lockbox and the NSM balance consensus holds
 * out of circulation. Each pool links to its own page on wide screens and is
 * plain figures in the phone's Treasury sheet (see TreasuryPool). Server component streamed into the client shell
 * through a Suspense boundary, so a slow price or chain source never delays
 * the page itself.
 */
export async function TreasuryBar() {
  return <LiveTreasuryBar initial={await getTreasurySummary()} />;
}
