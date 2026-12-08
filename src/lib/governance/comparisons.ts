import { z } from "zod";
import data from "@/data/governance/comparisons.json";

const https = z.url().refine(value => new URL(value).protocol === "https:");
export const comparisonsSchema = z.object({
  schemaVersion: z.literal(1), checkedAt: z.iso.date(),
  rounds: z.array(z.object({
    id: z.string(), title: z.string(), resultDate: z.iso.date(), note: z.string(), defaultQuestion: z.string().optional(),
    source: z.object({ label: z.string(), href: https }),
    bodies: z.array(z.object({ id: z.string(), name: z.string(), unit: z.enum(["votes", "ZEC", "blocks"]), decimals: z.number().int().min(0).max(8), rule: z.string(), participation: z.string(), sourceUrl: https, tallyUrl: https })),
    questions: z.array(z.object({ id: z.string(), title: z.string(), multipleSelections: z.boolean().optional(), options: z.array(z.object({ id: z.string(), label: z.string(), abstention: z.boolean().optional(), nonresponse: z.boolean().optional(), appliesTo: z.array(z.string()).min(1).optional() })), weights: z.record(z.string(), z.array(z.string().regex(/^\d+$/).nullable())) })),
  })),
}).superRefine(({ rounds, checkedAt }, context) => {
  if (new Set(rounds.map(round => round.id)).size !== rounds.length) context.addIssue({ code: "custom", message: "Duplicate round" });
  for (const round of rounds) {
    if (round.resultDate > checkedAt) context.addIssue({ code: "custom", message: "Unreviewed future result" });
    if (round.defaultQuestion && !round.questions.some(question => question.id === round.defaultQuestion)) context.addIssue({ code: "custom", message: "Unknown default question" });
    const bodyIds = round.bodies.map(body => body.id);
    if (new Set(bodyIds).size !== bodyIds.length || bodyIds.length < 2) context.addIssue({ code: "custom", message: "A comparison needs distinct bodies" });
    for (const body of round.bodies) if (body.unit !== "ZEC" && body.decimals !== 0) context.addIssue({ code: "custom", message: "Member votes and blocks must be integers" });
    if (new Set(round.questions.map(question => question.id)).size !== round.questions.length) context.addIssue({ code: "custom", message: "Duplicate question" });
    for (const question of round.questions) {
      if (new Set(question.options.map(option => option.id)).size !== question.options.length) context.addIssue({ code: "custom", message: "Duplicate option" });
      if (Object.keys(question.weights).some(id => !bodyIds.includes(id))) context.addIssue({ code: "custom", message: "Unknown voting body" });
      question.options.forEach((option, index) => {
        const groups = option.appliesTo;
        if (!groups) return;
        if (new Set(groups).size !== groups.length || groups.some(id => !bodyIds.includes(id))) {
          context.addIssue({ code: "custom", message: "Invalid groups for an option" });
        }
        if (bodyIds.some(id => !groups.includes(id) && question.weights[id]?.[index] !== null)) {
          context.addIssue({ code: "custom", message: "An option outside a group's tally must have a null weight" });
        }
      });
      for (const id of bodyIds) if (question.weights[id]?.length !== question.options.length) context.addIssue({ code: "custom", message: "Every option needs a weight or explicit null" });
    }
  }
});
export const comparisons = comparisonsSchema.parse(data);
export type ComparisonRound = typeof comparisons.rounds[number];
export type ComparisonQuestion = ComparisonRound["questions"][number];

/** Each body keeps its own units and denominator; null is never an abstention. */
export function questionResult(question: ComparisonQuestion, bodyId: string, excludeAbstentions: boolean) {
  const weights = question.weights[bodyId];
  const rows = question.options.map((option, index) => {
    const applicable = option.appliesTo?.includes(bodyId) ?? true;
    const expressed = !option.abstention && !option.nonresponse;
    return { ...option, weight: weights?.[index] ?? null, applicable, expressed, included: applicable && (!excludeAbstentions || expressed) };
  });
  const applicableRows = rows.filter(row => row.applicable);
  const complete = applicableRows.length > 0 && applicableRows.every(row => row.weight !== null);
  const total = complete ? applicableRows.reduce((sum, row) => sum + BigInt(row.weight!), 0n) : null;
  const denominator = complete ? applicableRows.reduce((sum, row) => row.included ? sum + BigInt(row.weight!) : sum, 0n) : null;
  const options = rows.map(row => {
    const percent = row.included && denominator !== null && denominator > 0n && row.weight !== null
      ? Number((BigInt(row.weight) * 1000n + denominator / 2n) / denominator) / 10 : null;
    return { ...row, percent };
  });
  const candidates = complete ? options.filter(option => option.applicable && option.expressed) : [];
  const max = candidates.reduce((highest, option) => BigInt(option.weight!) > highest ? BigInt(option.weight!) : highest, 0n);
  const leaders = max > 0n ? candidates.filter(option => BigInt(option.weight!) === max).map(option => option.id) : [];
  return { total: total?.toString() ?? null, denominator: denominator?.toString() ?? null, options, leaders };
}

export function formatVotingWeight(value: string | null, decimals: number) {
  if (value === null) return "Not available";
  const scale = 10n ** BigInt(decimals), number = BigInt(value);
  const integer = (number / scale).toLocaleString("en-US");
  const fraction = (number % scale).toString().padStart(decimals, "0").replace(/0+$/, "");
  return fraction ? `${integer}.${fraction}` : integer;
}

/** Rounding must not erase a small vote or imply unanimity. Raw tallies stay visible. */
export function formatVoteShare(percent: number | null, weight: string | null, denominator: string | null) {
  if (percent === null || weight === null || denominator === null) return "—";
  if (percent < 0.1 && BigInt(weight) > 0n) return "<0.1%";
  if (percent === 100 && BigInt(weight) < BigInt(denominator)) return ">99.9%";
  return `${percent.toFixed(1)}%`;
}
