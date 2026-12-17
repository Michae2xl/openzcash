import "server-only";
import type { Q4_PARTS } from "./q4-live";
import { fields } from "./q4-casts-wire";

// Same field layout as scripts/coinholder-reveals.py. Proto3 omits zero
// scalars, but a missing or duplicate question/option is never a zero.
function message(raw: Buffer, repeated?: number) {
  const data = fields(raw);
  for (const [key, values] of data) {
    if (key !== repeated && values.length !== 1) throw new Error("Repeated summary field");
  }
  function scalar(key: number) {
    const n = data.get(key)?.[0] ?? 0;
    if (typeof n !== "number") throw new Error("Expected a summary integer");
    return n;
  }
  const children = repeated ? (data.get(repeated) ?? []).map(child => {
    if (!Buffer.isBuffer(child)) throw new Error("Expected nested vote summary");
    return child;
  }) : [];
  return { data, scalar, children };
}

/** Read a past ACTIVE snapshot in ballot order. Omitted options are never zero. */
export function decodeRevealSummary(value: string, part: (typeof Q4_PARTS)[number]): number[][] {
  if (value.length > 128 * 1024) throw new Error("Oversized vote summary");
  const raw = Buffer.from(value, "base64");
  if (raw.toString("base64") !== value) throw new Error("Invalid vote summary encoding");
  const summary = message(raw, 5);
  const round = summary.data.get(1)?.[0];
  if (!Buffer.isBuffer(round) || round.toString("hex") !== part.roundId || summary.scalar(2) !== 1 ||
      summary.children.length !== part.questions.length) throw new Error("Unexpected Q4 ballot");

  const rows = new Map<number, number[]>();
  for (const bytes of summary.children) {
    const proposal = message(bytes, 4);
    const id = proposal.scalar(1);
    const question = part.questions.find(q => q.id === id);
    if (!question || rows.has(id)) throw new Error("Unexpected Q4 proposal");
    const size = question.issue === null ? 2 : 4;
    if (proposal.children.length !== size) throw new Error("Incomplete Q4 options");
    const counts: number[] = [];
    for (const child of proposal.children) {
      const option = message(child);
      const index = option.scalar(1);
      if (index >= size || counts[index] !== undefined || option.scalar(4) !== 0) {
        throw new Error("Unexpected Q4 option or premature weight");
      }
      counts[index] = option.scalar(3);
    }
    rows.set(id, counts);
  }
  return part.questions.map(q => rows.get(q.id)!);
}
