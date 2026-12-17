import "server-only";
import { cycleAdministration } from "./administration";
import { INSIGHT_OPTIONS } from "./analytics/insights";
import { COINHOLDER_REPOSITORY, q4VotingOpen } from "./cycles";
import { readQ4Casts } from "./q4-casts";
import { Q4_QUESTIONS } from "./q4-live";
import { readQ4Live } from "./q4-live-server";
import { readQ4Reveals } from "./q4-reveals";
import { readQ4Tally, type Q4TallyPart } from "./q4-tally";

// Both source ballots start at 1. The history readers use the flattened position,
// while all interactive charts use the public issue number (0 for FPF).
function publicId<T extends { id: number }>(entry: T) {
  return { ...entry, id: Q4_QUESTIONS[entry.id - 1].issue ?? 0 };
}

async function readShares(open: boolean) {
  const parts: Q4TallyPart[] = open
    ? (await readQ4Live()).map(part => ({ ...part, weights: null }))
    : await readQ4Tally();
  return { parts, history: await readQ4Reveals(parts) };
}

export async function readQ4Activity() {
  const open = q4VotingOpen();
  const [{ parts, history }, casts] = await Promise.all([readShares(open), readQ4Casts()]);
  const rows = Q4_QUESTIONS.map(q => {
    const part = parts.find(source => source.part === q.part);
    const weights = part?.weights?.[q.id];
    const total = weights?.reduce((sum, value) => sum + value, 0);
    return {
      title: q.title, ballot: q.issue ?? 0, twoOptions: q.issue === null,
      githubUrl: q.issue === null ? cycleAdministration("q4-2026")[0].url
        : `https://github.com/${COINHOLDER_REPOSITORY}/issues/${q.issue}`,
      counts: part?.counts?.[q.id] ?? null,
      options: weights?.map((zec, i) => ({
        ...INSIGHT_OPTIONS[i], weightUnits: String(zec * 8), zec: zec.toFixed(3),
        sharePercent: total ? zec / total * 100 : 0,
      })),
    };
  });
  return {
    open, parts, rows,
    history: history && { ...history, proposals: history.proposals.map(publicId) },
    activity: casts && { ...casts, proposals: casts.proposals.map(publicId) },
  };
}

export type Q4Activity = Awaited<ReturnType<typeof readQ4Activity>>;
