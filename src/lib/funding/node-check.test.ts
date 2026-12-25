import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

it("reads the lockbox pool from the v1 envelope", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({
    data: { blocks: 3714625, valuePools: [{ id: "lockbox", chainValueZat: 8513974828779 }] },
  })));
  const { nodeLockboxPool } = await import("./node-check");
  expect(await nodeLockboxPool()).toEqual({
    height: 3714625,
    zat: 8513974828779,
    source: "https://api.zecblock.com/v1/network/blockchain-info",
  });
});

it("reads an address balance from its exact zatoshi string", async () => {
  const address = "t3Vz22vK5z2LcKEdg16Yv4FFneEL1zg9ojd";
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({
    data: { address, balance: "7886358", balanceZat: "7886358", txCount: 18259 },
  })));
  const { addressBalance } = await import("./node-check");
  expect(await addressBalance(address)).toEqual({
    address,
    zat: 7886358,
    txCount: 18259,
    source: `https://zecblock.com/address/${address}`,
  });
});
