import { describe, expect, it } from "vitest";
import {
  assertExistingScanStart,
  chooseScanStart,
  FIRST_SCAN_HEIGHT,
  scanCutoffSeconds,
} from "./scan-start";

const CUTOFF = scanCutoffSeconds("2026-11-10");
// Last block mined at or before the cutoff in this model chain.
const CUTOFF_HEIGHT = 3_552_000;
const SECONDS_PER_BLOCK = 25;

function blockTime(height: number): Promise<number> {
  return Promise.resolve(CUTOFF + (height - CUTOFF_HEIGHT) * SECONDS_PER_BLOCK);
}

describe("scanCutoffSeconds", () => {
  it("is the start of the UTC day before the creation day", () => {
    expect(scanCutoffSeconds("2026-11-10")).toBe(
      Date.parse("2026-11-09T00:00:00Z") / 1000,
    );
  });

  it("rejects a creation day it cannot read", () => {
    expect(() => scanCutoffSeconds("soon")).toThrow(
      "Invalid treasury creation date",
    );
  });
});

describe("chooseScanStart", () => {
  it("steps back from the tip until the block is before the cutoff", async () => {
    await expect(
      chooseScanStart({ tip: 3_559_903, cutoff: CUTOFF, blockTime }),
    ).resolves.toBe(3_549_903);
  });

  it("depends on the tip, so it must not be compared with a stored start", async () => {
    await expect(
      chooseScanStart({ tip: 3_635_900, cutoff: CUTOFF, blockTime }),
    ).resolves.toBe(3_545_900);
  });

  it("accepts a supplied height that covers the creation day", async () => {
    await expect(
      chooseScanStart({
        tip: 3_635_900,
        supplied: "3550000",
        cutoff: CUTOFF,
        blockTime,
      }),
    ).resolves.toBe(3_550_000);
  });

  it("refuses a supplied height after the cutoff", async () => {
    await expect(
      chooseScanStart({
        tip: 3_635_900,
        supplied: "3560000",
        cutoff: CUTOFF,
        blockTime,
      }),
    ).rejects.toThrow("Scan start does not cover the account creation date");
  });

  it.each(["abc", "100", "3635900"])(
    "refuses the invalid supplied height %s",
    async (supplied) => {
      await expect(
        chooseScanStart({
          tip: 3_635_900,
          supplied,
          cutoff: CUTOFF,
          blockTime,
        }),
      ).rejects.toThrow("Invalid treasury birthday height");
    },
  );

  it("stops at the first scannable height", async () => {
    await expect(
      chooseScanStart({
        tip: FIRST_SCAN_HEIGHT + 5_000,
        cutoff: CUTOFF,
        blockTime: () => Promise.resolve(CUTOFF + 1),
      }),
    ).rejects.toThrow("Scan start does not cover the account creation date");
  });

  it("refuses a block whose time cannot be verified", async () => {
    await expect(
      chooseScanStart({
        tip: 3_635_900,
        cutoff: CUTOFF,
        blockTime: () => Promise.resolve(0),
      }),
    ).rejects.toThrow("Could not verify the scan start block");
  });
});

describe("assertExistingScanStart", () => {
  it("keeps a stored start that covers the creation day whatever the tip is", async () => {
    // Production on 2026-12-02: stored 3,549,903 while the tip gave 3,545,900.
    await expect(
      assertExistingScanStart({ birth: 3_549_903, cutoff: CUTOFF, blockTime }),
    ).resolves.toBeUndefined();
  });

  it("accepts a stored start exactly at the cutoff", async () => {
    await expect(
      assertExistingScanStart({
        birth: CUTOFF_HEIGHT,
        cutoff: CUTOFF,
        blockTime,
      }),
    ).resolves.toBeUndefined();
  });

  it("refuses a stored start after the cutoff", async () => {
    await expect(
      assertExistingScanStart({
        birth: CUTOFF_HEIGHT + 1,
        cutoff: CUTOFF,
        blockTime,
      }),
    ).rejects.toThrow("Existing scan starts too late");
  });

  it("refuses a stored start whose block time cannot be verified", async () => {
    await expect(
      assertExistingScanStart({
        birth: 3_549_903,
        cutoff: CUTOFF,
        blockTime: () => Promise.resolve(0),
      }),
    ).rejects.toThrow("Could not verify the scan start block");
  });

  it("accepts a stored start below the first scannable height without a lookup", async () => {
    let calls = 0;
    await expect(
      assertExistingScanStart({
        birth: 0,
        cutoff: CUTOFF,
        blockTime: () => {
          calls += 1;
          return Promise.resolve(0);
        },
      }),
    ).resolves.toBeUndefined();
    expect(calls).toBe(0);
  });
});
