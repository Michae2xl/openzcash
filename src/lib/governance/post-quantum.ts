import record from "@/data/governance/record.json";

const poll = record.polls.find((entry) => entry.id === "2026-12-post-quantum");
if (!poll?.tally || !poll.closesAt) throw new Error("Missing post-quantum poll record");

// Valar vote-summary total_value is measured in eighths of a ZEC.
// Each question has its own denominator, including abstentions.
export const postQuantumPoll = {
  closesAt: poll.closesAt,
  results: poll.sources[0],
  summary: poll.sources[1],
  position: "https://forum.zcashcommunity.com/t/zodls-position-on-the-independent-coinholder-poll/59952",
  questions: poll.tally.map(({ topic, support, oppose, abstain }) => {
    const total = support + oppose + abstain;
    return {
      topic,
      support: support / 8, oppose: oppose / 8, abstain: abstain / 8,
      total: total / 8, percent: (100 * support / total).toFixed(2) + "%",
    };
  }),
};
