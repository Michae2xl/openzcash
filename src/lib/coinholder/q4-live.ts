import ballots from "./q4-ballots.json";
import { cycleHref } from "./cycles";

// Two independently numbered Valar ballots. Pin the questions (including the
// forum-only FPF renewal) even when GitHub labels change or a host is down.
export const Q4_PARTS = [
  { part: 1, roundId: "42e8b4755c261f22c627c10aa3271c6f6553b8af8f939dbbd6d330dc22fb7b2a", questions: ballots[0] },
  { part: 2, roundId: "079e624335f7f3f79f9ca7cff80453cbd93a8a3b19286bbd6cf7963db708af0f", questions: ballots[1] },
];

export type Q4LivePart = {
  part: number;
  status: "current" | "stale" | "unavailable";
  fetchedAt: string | null;
  url: string;
  /** Revealed shares by question id and option index. Never ZEC or voters. */
  counts: Record<number, number[]> | null;
  /** Optional plain-text excerpts from this ballot, keyed by its local question id. */
  details?: Record<number, { summary: string; category: string }>;
};

export const Q4_QUESTIONS = Q4_PARTS.flatMap(({ part, questions }) =>
  questions.map((question) => ({ ...question, part })),
);
export type Q4Question = typeof Q4_QUESTIONS[number];
export const q4Anchor = (q: Q4Question) => `part-${q.part}-q${q.id}`;
export const q4ResultHref = (q: Q4Question) => `${cycleHref("results", "q4-2026")}#${q4Anchor(q)}`;

// Use public issue numbers in shared links. The two wallet ballots both have a Q1.
export const q4ActivityHref = (q: Q4Question) =>
  `${cycleHref("activity", "q4-2026")}&proposal=${q.issue ?? "fpf"}`;
