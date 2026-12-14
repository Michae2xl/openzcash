import { HEIGHTS, targetSpacingSeconds } from "@/lib/funding/consensus";

export type Tip = { height: number; observedAt: number };

const estimateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
  hourCycle: "h23", timeZone: "UTC",
});

/** A time estimate never flips the activation state. Only an observed height can. */
export function nu8Progress(tip: Tip | null) {
  if (!tip || !Number.isSafeInteger(tip.height) || tip.height < HEIGHTS.nu7 ||
      !Number.isFinite(tip.observedAt)) return null;
  const remaining = Math.max(0, HEIGHTS.nu8 - tip.height);
  const estimate = tip.observedAt + remaining * targetSpacingSeconds(tip.height) * 1_000;
  if (!Number.isFinite(new Date(estimate).getTime())) return null;
  return {
    remaining,
    estimatedAt: remaining ? new Date(estimate).toISOString() : null,
  };
}

export function nu8Timing(tip: Tip | null) {
  const progress = nu8Progress(tip);
  if (!progress) return "Testnet is active. Mainnet timing depends on block production.";
  if (!progress.estimatedAt) return "Mainnet activation height reached";
  const n = progress.remaining.toLocaleString("en-US");
  return `${n} ${progress.remaining === 1 ? "block" : "blocks"} left · Est. ${estimateFormat.format(new Date(progress.estimatedAt))} UTC`;
}
