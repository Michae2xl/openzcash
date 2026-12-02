// Where the treasury scan starts, and whether a start already stored in the
// engine still covers the day the account was created.

/** Sapling activation: the engine cannot scan below it. */
export const FIRST_SCAN_HEIGHT = 419_200;
const STEP_BLOCKS = 10_000;
const DAY_SECONDS = 86_400;

/** Unix time in seconds of a mainnet block. */
export type BlockTimeLookup = (height: number) => Promise<number>;

export interface ScanStartRequest {
  tip: number;
  /** Operator-supplied height; when set it is checked, never adjusted. */
  supplied?: string;
  cutoff: number;
  blockTime: BlockTimeLookup;
}

export interface ExistingScanStart {
  birth: number;
  cutoff: number;
  blockTime: BlockTimeLookup;
}

/** The whole owner-confirmed creation day, with an extra UTC day of margin. */
export function scanCutoffSeconds(createdOn: string): number {
  const created = Date.parse(`${createdOn}T00:00:00Z`);
  if (!Number.isFinite(created))
    throw new Error("Invalid treasury creation date");
  return created / 1000 - DAY_SECONDS;
}

async function verifiedBlockTime(
  blockTime: BlockTimeLookup,
  height: number,
): Promise<number> {
  const time = await blockTime(height);
  if (!Number.isSafeInteger(time) || time <= 0)
    throw new Error("Could not verify the scan start block");
  return time;
}

/**
 * Picks the start for a new account: the supplied height, or the tip stepped
 * back until the block is at or before the cutoff. The result moves with the
 * tip, so it says nothing about a start chosen on an earlier day.
 */
export async function chooseScanStart(
  request: ScanStartRequest,
): Promise<number> {
  const { tip, supplied, cutoff, blockTime } = request;
  const first = supplied
    ? Number(supplied)
    : Math.max(FIRST_SCAN_HEIGHT, tip - STEP_BLOCKS);
  if (!Number.isSafeInteger(first) || first < FIRST_SCAN_HEIGHT || first >= tip)
    throw new Error("Invalid treasury birthday height");
  for (let height = first; ;) {
    if ((await verifiedBlockTime(blockTime, height)) <= cutoff) return height;
    if (supplied || height === FIRST_SCAN_HEIGHT)
      throw new Error("Scan start does not cover the account creation date");
    height = Math.max(FIRST_SCAN_HEIGHT, height - STEP_BLOCKS);
  }
}

/**
 * Checks a start already stored in the engine against the cutoff itself, by
 * its own block time. Comparing it with a freshly chosen start is wrong: that
 * one drops by a whole step as the tip advances and would refuse a good scan.
 */
export async function assertExistingScanStart(
  existing: ExistingScanStart,
): Promise<void> {
  const { birth, cutoff, blockTime } = existing;
  // The engine scans from its own floor: nothing earlier exists to miss.
  if (birth < FIRST_SCAN_HEIGHT) return;
  if ((await verifiedBlockTime(blockTime, birth)) > cutoff)
    throw new Error(
      "Existing scan starts too late; use a fresh dedicated engine database",
    );
}
