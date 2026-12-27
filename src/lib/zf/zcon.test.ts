import { describe, expect, it } from "vitest";
import { isUpcoming, nextUpcoming } from "./zcon";

describe("Zcon status", () => {
  it("keeps an event upcoming through its last day and past from the next", () => {
    expect(isUpcoming("2026-10-29", "2026-10-01")).toBe(true);
    expect(isUpcoming("2026-10-29", "2026-10-29")).toBe(true);
    expect(isUpcoming("2026-10-29", "2026-10-30")).toBe(false);
  });

  it("ends a month or a year on its last day", () => {
    expect(isUpcoming("2025-03", "2025-03-20")).toBe(true);
    expect(isUpcoming("2025-03", "2025-04-01")).toBe(false);
    expect(isUpcoming("2021", "2021-12-31")).toBe(true);
    expect(isUpcoming("2021", "2022-01-01")).toBe(false);
  });

  it("names the soonest event still ahead, or none", () => {
    const list = [
      { name: "later", ends: "2027-06-01" },
      { name: "sooner", ends: "2027-02-01" },
      { name: "past", ends: "2026-10-29" },
    ];
    expect(nextUpcoming(list, "2026-12-23")?.name).toBe("sooner");
    expect(nextUpcoming(list, "2027-07-01")).toBeNull();
    expect(nextUpcoming([], "2026-12-23")).toBeNull();
  });
});
