import { describe, expect, it } from "vitest";
import { comparisons, comparisonsSchema, questionResult, formatVotingWeight, formatVoteShare } from "./comparisons";

const round = comparisons.rounds.find(item => item.id === "2026-09-nu7-scope")!;
describe("governance comparison denominators", () => {
  it("reconciles each question to its own total, including the skipped ZCAP response", () => {
    expect(round.questions.map(question => questionResult(question, "zcap", false).total)).toEqual(["135", "135", "134", "135", "135"]);
    expect(questionResult(round.questions[0], "coinholders", false).total).toBe("2403537000");
    expect(questionResult(round.questions[1], "coinholders", false).total).toBe("2401152000");
  });
  it("recalculates an expressed-preference share without changing the recorded tally", () => {
    const inclusive = questionResult(round.questions[0], "zcap", false), expressed = questionResult(round.questions[0], "zcap", true);
    expect(inclusive.options[0].percent).toBe(42.2);
    expect(expressed.options[0].percent).toBe(47.5);
    expect(expressed.total).toBe("135"); expect(expressed.denominator).toBe("120");
    expect(expressed.options[3].percent).toBeNull();
  });
  it("reconciles the NU7.1 lockbox question and retains skipped ZCAP answers", () => {
    const current = comparisons.rounds.find(item => item.id === "2026-12-nu71")!;
    const question = current.questions[1];
    expect(questionResult(question, "zechub", false).leaders).toEqual(["support", "oppose"]);
    expect(questionResult(question, "coinholders", false).total).toBe("2302022375");
    expect(current.questions.map(q => questionResult(q, "zcap", false).total)).toEqual(["145", "146", "145", "146", "145"]);
    expect(questionResult(question, "brasil", false).total).toBe("18");
    expect(questionResult(question, "espanol", false).total).toBe("16");
  });
  it("preserves different voting units and exact fractional ZEC", () => {
    expect(formatVotingWeight("2375932375", 3)).toBe("2,375,932.375");
    expect(formatVotingWeight("57", 0)).toBe("57");
    expect(formatVotingWeight(null, 3)).toBe("Not available");
    expect(round.bodies.filter(body => body.unit === "votes").map(body => body.id)).toEqual(["zcap", "zechub", "engineering", "brasil"]);
  });
  it("does not manufacture a result from missing values, a zero denominator or a tie", () => {
    const question = structuredClone(round.questions[0]); question.weights.zcap[0] = null;
    expect(questionResult(question, "zcap", false)).toMatchObject({ total: null, denominator: null, leaders: [] });
    question.weights.zcap = ["0", "0", "0", "0"];
    expect(questionResult(question, "zcap", false).options[0].percent).toBeNull();
    question.weights.zcap = ["5", "5", "0", "2"];
    expect(questionResult(question, "zcap", false).leaders).toEqual(["smooth", "halvings"]);
  });
  it("rejects misaligned tallies and unknown bodies before display", () => {
    const copy = structuredClone(comparisons); copy.rounds[0].questions[0].weights.zcap.pop();
    expect(comparisonsSchema.safeParse(copy).success).toBe(false);
    const other = structuredClone(comparisons); other.rounds[0].questions[0].weights.unknown = ["1"];
    expect(comparisonsSchema.safeParse(other).success).toBe(false);
  });
  it("keeps miner abstentions and unanswered blocks distinct across all five questions", () => {
    const current = comparisons.rounds.find(item => item.id === "2026-12-nu71")!;
    expect(current.bodies.filter(body => body.unit === "votes")).toHaveLength(5);
    for (const question of current.questions) {
      const all = questionResult(question, "miners", false);
      expect(all.total).toBe("38451");
      expect(all.options.find(row => row.id === "no-answer")).toMatchObject({ weight: "29901", percent: 77.8 });
      expect(all.leaders).not.toContain("no-answer");
      expect(questionResult(question, "zcap", false).options.at(-1)).toMatchObject({ applicable: false, included: false });
    }
    const expressed = questionResult(current.questions[1], "miners", true);
    expect(expressed).toMatchObject({ total: "38451", denominator: "2", leaders: ["support"] });
    expect(expressed.options[0].percent).toBe(100);
    expect(questionResult(current.questions[2], "miners", true)).toMatchObject({ denominator: "0", leaders: [] });
    expect(questionResult(current.questions[4], "miners", false).options[1].percent).toBe(22.2);
  });
  it("distinguishes an absent ballot option from an unknown tally", () => {
    const blocks = structuredClone(round.questions[3]);
    expect(questionResult(blocks, "brasil", false)).toMatchObject({ total: "18", leaders: ["yes"] });
    expect(questionResult(blocks, "brasil", false).options[2]).toMatchObject({ applicable: false, weight: null });
    blocks.weights.brasil[0] = null;
    expect(questionResult(blocks, "brasil", false)).toMatchObject({ total: null, denominator: null, leaders: [] });
    const copy = structuredClone(comparisons);
    const scoped = copy.rounds[0].questions[0];
    scoped.options.at(-1)!.appliesTo = ["missing"];
    expect(comparisonsSchema.safeParse(copy).success).toBe(false);
    scoped.options.at(-1)!.appliesTo = ["miners"];
    scoped.weights.zcap[3] = "0";
    expect(comparisonsSchema.safeParse(copy).success).toBe(false);
  });
  it("uses all seven February electorates and the reporting conventions for blank responses", () => {
    const february = comparisons.rounds.find(item => item.id === "2026-02-nu7-features")!;
    expect(february.questions).toHaveLength(11);
    expect(february.bodies.map(body => body.id)).toEqual(["zcap", "engineering", "zechub", "brasil", "espanol", "turkiye", "coinholders"]);
    const issuance = february.questions[1];
    expect(issuance.weights.engineering).toEqual(["31", "5", "2"]);
    expect(questionResult(issuance, "engineering", true).denominator).toBe("36");
    expect(questionResult(issuance, "turkiye", false)).toMatchObject({ total: "7", denominator: "7" });
    expect(questionResult(issuance, "coinholders", false).total).toBe("1109014");
  });
  it("reports the May funding-model percentages per selection and tallies timing per ballot", () => {
    const may = comparisons.rounds.find(item => item.id === "2025-05-dev-fund")!;
    const [models, timing] = may.questions;
    expect(models.multipleSelections).toBe(true);
    expect(questionResult(models, "zcap", false)).toMatchObject({ total: "260", leaders: ["cc"] });
    expect(questionResult(models, "zcap", false).options[0].percent).toBe(32.3);
    expect(questionResult(models, "zac", false).total).toBe("108");
    expect(questionResult(timing, "zac", false).total).toBe("59");
    expect(questionResult(models, "coinholders", false).total).toBe("916670366");
    expect(questionResult(timing, "coinholders", false).total).toBe("1127272090");
  });
  it("never rounds away a nonzero minority or labels a near-unanimous vote as unanimous", () => {
    expect(formatVoteShare(0, "4", "20000")).toBe("<0.1%");
    expect(formatVoteShare(100, "19999", "20000")).toBe(">99.9%");
    expect(formatVoteShare(100, "20000", "20000")).toBe("100.0%");
    expect(formatVoteShare(0, "0", "20000")).toBe("0.0%");
  });
});
