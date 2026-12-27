import { describe, expect, it } from "vitest";
import { comparisons, questionResult } from "./comparisons";
import {
  NU71_RESULT,
  NU8,
  NU8_TIMELINE,
  OPEN_DECISION,
  pollStatus,
  stepStates,
} from "./open-decisions";
import { postQuantumPoll } from "./post-quantum";
import { NU8_MAINNET_TIME } from "./upgrades";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

describe("the open decision", () => {
  it("keeps its calendar in date order", () => {
    const starts = OPEN_DECISION.steps.map((step) => step.from);
    expect(starts).toEqual([...starts].sort());
    for (const step of OPEN_DECISION.steps) {
      expect(step.from).toMatch(ISO_DATE);
      if (step.to !== null) {
        expect(step.to).toMatch(ISO_DATE);
        expect(step.to >= step.from).toBe(true);
      }
    }
  });

  it("points only to public sources", () => {
    const links = OPEN_DECISION.pointers.flatMap((pointer) => pointer.links);
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect(link.href).toMatch(/^https:\/\//);
    expect(OPEN_DECISION.source.href).toMatch(/^https:\/\//);
    expect(OPEN_DECISION.reviewedAt).toMatch(ISO_DATE);
  });

  it("marks the step in progress on a given day", () => {
    expect(stepStates(OPEN_DECISION.steps, "2026-11-14")).toEqual([
      "done",
      "done",
      "now",
      "next",
      "next",
    ]);
  });

  it("moves on once voting starts and after it ends", () => {
    expect(stepStates(OPEN_DECISION.steps, "2026-11-16")).toEqual([
      "done",
      "done",
      "done",
      "now",
      "next",
    ]);
    expect(stepStates(OPEN_DECISION.steps, "2026-12-05")).toEqual([
      "done",
      "done",
      "done",
      "done",
      "done",
    ]);
  });

  it("marks nothing as in progress before the calendar starts", () => {
    expect(stepStates(OPEN_DECISION.steps, "2026-10-01")).toEqual([
      "next",
      "next",
      "next",
      "next",
      "next",
    ]);
  });

  it("says whether the polls are open", () => {
    expect(pollStatus(OPEN_DECISION, "2026-11-14")).toBe("before");
    expect(pollStatus(OPEN_DECISION, "2026-11-16")).toBe("open");
    expect(pollStatus(OPEN_DECISION, "2026-11-30")).toBe("open");
    expect(pollStatus(OPEN_DECISION, "2026-12-01T02:58:59Z")).toBe("open");
    expect(pollStatus(OPEN_DECISION, "2026-12-01T02:59:00Z")).toBe("closed");
  });
});

describe("NU8 and the NU7.1 result", () => {
  it("gives the Mainnet activation its UTC time", () => {
    expect(NU8.mainnetTime).toBe("2026-12-17T03:33:10Z");
    expect(NU8.mainnetTime).toBe(NU8_MAINNET_TIME);
    expect(NU8.mainnetTime.slice(0, 10)).toBe(NU8.mainnetDate);
    expect(NU8.status).toContain("December 17, 2026, at 03:33 UTC");
    expect(NU8.status).toContain("block 4,726,000 on December 11");
  });

  it("says where the poll's two outcomes stand after NU8", () => {
    expect(NU8.scope).toMatch(/lockbox \(ZIP 1018\) shipped inside NU8/);
    expect(NU8.scope).toMatch(/no separate NU7\.1 upgrade/);
    expect(NU8.scope).toMatch(/ZIP 223.*not in ZIP 280.*25 seconds/);
    expect(NU8.scope).not.toMatch(/remains a separate proposal/);
  });

  it("states the ZIP 1018 removal as the ZIP does", () => {
    // No later than 30 days after Mainnet reaches the activation height.
    const due = new Date(Date.parse(NU8_MAINNET_TIME) + 30 * 86_400_000);
    expect(NU8.removalDue).toBe(due.toISOString());
    expect(NU8.removalDue).toBe("2027-01-16T03:33:10.000Z");
    expect(NU71_RESULT.removal).toContain(
      "remove 50,000 ZEC from circulation, credited to the NSM, no later than 30 days after activation (January 16, 2027)",
    );
    expect(NU71_RESULT.removalMeans).toContain(
      "one or more Mainnet transactions under ZIP 233",
    );
    expect(NU71_RESULT.removalMeans).toContain("ZCG Committee directs FPF");
    expect(NU71_RESULT.removalMeans).toContain("No consensus rule enforces it");
    expect(NU71_RESULT.funding).toContain(NU71_RESULT.removal);
    expect(NU71_RESULT.funding).toContain(NU71_RESULT.removalMeans);
    expect(NU71_RESULT.funding).not.toMatch(/separate transactions/);
  });

  it("says the new lockbox cannot pay out yet and names the 12% fund as the ZIPs do", () => {
    expect(NU71_RESULT.withdrawals).toMatch(/future ZIP/);
    expect(NU71_RESULT.funding).toContain(NU71_RESULT.withdrawals);
    expect(NU71_RESULT.funding).toContain("Coinholder-Controlled Fund");
    expect(NU71_RESULT.funding).not.toMatch(/coinholder lockbox/i);
  });

  it("names who read the result and who owns the lockbox ZIP", () => {
    for (const name of [
      "Zcash Foundation",
      "ZODL",
      "Shielded Labs",
      "Valar Group",
      "Project Tachyon",
    ]) {
      expect(NU71_RESULT.summary).toContain(name);
    }
    for (const owner of [
      "Sean Bowe (Tachyon Group)",
      "Zooko Wilcox (Shielded Labs)",
      "Jason McGee (Shielded Labs)",
    ]) {
      expect(NU71_RESULT.owners).toContain(owner);
    }
  });

  it("takes the status quo caveat from the published tallies", () => {
    const round = comparisons.rounds.find((item) => item.id === "2026-12-nu71")!;
    const share = (questionId: string, bodyId: string) => {
      const question = round.questions.find((item) => item.id === questionId)!;
      return questionResult(question, bodyId, false).options.find(
        (option) => option.id === "support",
      )!.percent!;
    };
    const panels = round.bodies
      .filter((body) => body.unit === "votes")
      .map((body) => body.id);
    expect(panels).toHaveLength(5);
    expect(
      panels.filter(
        (id) => share("existing-funding", id) >= share("future-fund", id),
      ),
    ).toHaveLength(4);
    expect(share("existing-funding", "zcap")).toBe(59.6);
    expect(share("future-fund", "zcap")).toBe(54.1);
    expect(NU71_RESULT.statusQuo).toContain("Four of five panels");
    // The two proposals with rough consensus are the two a coinholder majority and most panels supported.
    const both = round.questions
      .filter(
        (question) =>
          share(question.id, "coinholders") > 50 &&
          panels.filter((id) => share(question.id, id) > 50).length > panels.length / 2,
      )
      .map((question) => question.id);
    expect(both).toEqual(["future-fund", "20-second-blocks"]);
    expect(NU71_RESULT.accepted).toBe(
      "The organizers announced rough consensus for the lockbox and the 20-second target, the two proposals that a majority of participating ZEC and a majority of panels supported.",
    );
    expect(NU71_RESULT.statusQuo).toContain("59.6% against 54.1%");
    expect(NU71_RESULT.panels).toContain(NU71_RESULT.statusQuo);
  });

  it("carries the timeline from the poll to the Mainnet activation, in date order", () => {
    const steps = [...OPEN_DECISION.steps, ...NU8_TIMELINE];
    const starts = steps.map((step) => step.from);
    expect(starts).toEqual([...starts].sort());
    for (const step of NU8_TIMELINE) {
      expect(step.from).toMatch(ISO_DATE);
      expect(step.to).toMatch(ISO_DATE);
      expect(step.to! >= step.from).toBe(true);
    }
    expect(NU8_TIMELINE.map((step) => [step.when, step.label])).toEqual([
      ["Dec 4", "NU8 deployment ZIP created"],
      ["Dec 8, 13:00 UTC", "Post-quantum poll closed"],
      ["Dec 11", "NU8 on public Testnet"],
      ["Dec 14 and 15", "Zakura 1.10.0 and Zebra 8.0.0 released"],
      ["Dec 17, 03:33 UTC", "NU8 on Mainnet"],
    ]);
    expect(NU8_TIMELINE[1].from).toBe(postQuantumPoll.closesAt.slice(0, 10));
    expect(postQuantumPoll.closesAt).toBe("2026-12-08T13:00:00Z");
    expect(NU8_TIMELINE[2].from).toBe(NU8.testnetDate);
    expect(NU8_TIMELINE[4].from).toBe(NU8.mainnetDate);
    expect(stepStates(steps, "2026-12-27")).toEqual(Array(10).fill("done"));
  });

  it("leaves the calendar feed to the poll's own five steps", () => {
    // The feed already lists the post-quantum poll, the Testnet date and the upgrade.
    expect(OPEN_DECISION.steps).toHaveLength(5);
  });

  it("records what a node needs to follow NU8", () => {
    expect(NU8.nodes.protocolVersion).toBe(170210);
    expect(NU8.nodes.zebra.first).toBe("8.0.0");
    expect(NU8.nodes.zakura.first).toBe("1.10.0");
    // Earliest end first, and every release line published by the review date.
    expect(NU8.nodes.lines).toEqual([
      { name: "Zakura 1.10.x", lastBlock: 3_728_739, lastBlockDate: "2026-12-29" },
      { name: "Zakura 1.11.x", lastBlock: 3_752_904, lastBlockDate: "2027-01-05" },
      { name: "Zebra 8.0.x", lastBlock: 3_777_123, lastBlockDate: "2027-01-12" },
    ]);
    for (const line of NU8.nodes.lines) {
      expect(line.lastBlock).toBeGreaterThan(NU8.height);
      // 25-second blocks from the activation block give the estimated day.
      const estimate = new Date(
        Date.parse(NU8_MAINNET_TIME) + (line.lastBlock - NU8.height) * 25_000,
      );
      expect(estimate.toISOString().slice(0, 10)).toBe(line.lastBlockDate);
    }
  });
});
