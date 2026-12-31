import { describe, expect, it } from "vitest";
import { EDITORIAL_HIGHLIGHTS, HARDWARE, SOFTWARE, walletPrivacy, walletPublicAudit } from "./catalog-data";

describe("Shared wallet catalog", () => {
  it("preserves the 20 entries, their sequence and the three editorial highlights", () => {
    const wallets = [...SOFTWARE, ...HARDWARE];
    expect(wallets).toHaveLength(20);
    expect(SOFTWARE.slice(0, 4).map(wallet => wallet.name)).toEqual(["Zodl", "Zingo!", "Ywallet", "zkool"]);
    expect(wallets.filter(wallet => EDITORIAL_HIGHLIGHTS.has(wallet.name)).map(wallet => wallet.name))
      .toEqual(["Zodl", "Zingo!", "Vizor"]);
    expect(SOFTWARE.find(wallet => wallet.name === "Zucchini Wallet")).toMatchObject({
      url: "https://zucchinifi.xyz/", platforms: ["Android", "Browser extension"], shielded: "full",
    });
  });

  it("lists each wallet on the platforms and under the publisher its reviewed sources name", () => {
    const entry = (name: string) => SOFTWARE.find(wallet => wallet.name === name);
    expect(entry("Zingo!")?.platforms).toEqual(["iOS", "Android", "Desktop"]);
    expect(entry("Cake Wallet")?.platforms).toEqual(["iOS", "Android"]);
    expect(entry("Brave Wallet")?.platforms).toEqual(["iOS", "Android", "Desktop"]);
    expect(entry("MetaMask Snap")).toMatchObject({
      maker: "Zcash Community Grants",
      url: "https://snaps.metamask.io/snap/npm/zcashcommunitygrants/webzjs-zcash-snap/",
      source: "https://github.com/ZcashCommunityGrants/WebZjs",
      shielded: "unknown",
    });
    expect(entry("Ywallet")).toMatchObject({ shielded: "unavailable", source: "https://github.com/hhanh00/zwallet" });
    expect(entry("Ywallet")?.note).toMatch(/zkool/);
  });

  it("keeps unknown and unavailable support separate from explicit transparent-only support", () => {
    expect(walletPrivacy("Ledger").level).toBe("full");
    expect(walletPrivacy("MetaMask Snap").level).toBe("unknown");
    expect(walletPrivacy("Zipher").level).toBe("unknown");
    expect(walletPrivacy("zSTASH").level).toBe("unavailable");
    expect(walletPrivacy("Ywallet").level).toBe("unavailable");
    expect(walletPrivacy("Cake Wallet", "Desktop").level).toBe("unavailable");
    expect(walletPrivacy("Cake Wallet", "iOS").level).toBe("full");
    expect(walletPrivacy("Brave Wallet", "Android").level).toBe("unknown");
    expect(walletPrivacy("Brave Wallet", "iOS").level).toBe("unknown");
    expect(walletPrivacy("Brave Wallet", "Desktop").level).toBe("full");
    expect(walletPrivacy("Zingo!", "Desktop").level).toBe("full");
    expect(walletPrivacy("Zucchini Wallet", "Android").level).toBe("full");
    expect([...SOFTWARE, ...HARDWARE].filter(wallet => wallet.shielded === "transparent").map(wallet => wallet.name))
      .toEqual(["Gem Wallet", "Ownbit", "Trezor"]);
  });

  it("lists Ownbit under its publisher as transparent only, with no source or audit claim", () => {
    const ownbit = SOFTWARE.find(wallet => wallet.name === "Ownbit");
    expect(ownbit).toMatchObject({
      maker: "BitTool", url: "https://ownbit.io/en/", platforms: ["iOS", "Android"], shielded: "transparent",
    });
    expect(ownbit?.summary).toMatch(/transparent ZEC only/);
    // The publisher's paid plans are stated as a fact, without a price.
    expect(ownbit?.note).toContain("Paid membership plans, with a 7-day free trial for new users.");
    expect(`${ownbit?.summary} ${ownbit?.note}`).not.toMatch(/\$|USD|per year/i);
    for (const claim of ["source", "audit", "tag", "flagship"]) expect(ownbit).not.toHaveProperty(claim);
    expect(walletPublicAudit("Ownbit")).toBeNull();
    for (const platform of ["iOS", "Android"]) expect(walletPrivacy("Ownbit", platform).level).toBe("transparent");
  });

  it("keeps public audit reports scoped to the documented wallet and platform", () => {
    expect(walletPublicAudit("Ywallet", "Android")?.source.url).toContain("YWalletAuditReport");
    expect(walletPublicAudit("Ywallet", "Desktop")).toBeNull();
    expect(walletPublicAudit("Ledger")).toBeNull();
    expect(walletPublicAudit("Zucchini Wallet")).toBeNull();
    expect(walletPublicAudit("Noir Wallet")).toMatchObject({ checkedAt: "2026-12-27", scope: expect.stringContaining("not the whole extension") });
    expect(walletPublicAudit("Noir Wallet")?.source.url).toContain("github.com/slowmist/");
    expect(walletPublicAudit("Unstoppable Wallet", "Android")).toMatchObject({ checkedAt: "2026-12-27", scope: expect.stringContaining("v0.17.1") });
    expect(walletPublicAudit("Unstoppable Wallet", "Android")?.source.url).toContain("hackmd.io");
  });
});
