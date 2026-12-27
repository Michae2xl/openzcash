/**
 * Whether a Zcash Foundation event is still ahead, from its last day and the
 * day it is asked. Nothing is upcoming by being written so: once the last day
 * has gone, the event is past on the next request.
 *
 * `ends` is an ISO day ("2026-10-29"), or a month ("2025-03") or a year
 * ("2021") when the event page gives nothing finer; those end on their last day.
 */
export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function lastDay(ends: string): string {
  const parts = ends.split("-");
  if (parts.length === 3) return ends;
  if (parts.length === 2) return `${ends}-31`;
  return `${ends}-12-31`;
}

export function isUpcoming(ends: string, on: string = today()): boolean {
  return lastDay(ends) >= on;
}

/** The soonest event that has not ended yet, or null when none is listed. */
export function nextUpcoming<T extends { ends: string }>(events: T[], on: string = today()): T | null {
  const ahead = events.filter((e) => isUpcoming(e.ends, on));
  ahead.sort((a, b) => lastDay(a.ends).localeCompare(lastDay(b.ends)));
  return ahead[0] ?? null;
}
