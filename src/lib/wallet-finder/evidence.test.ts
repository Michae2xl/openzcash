import { describe, expect, it } from "vitest";
import { SOFTWARE, HARDWARE } from "@/app/wallets/catalog-data";
import { GET } from "@/app/api/wallets/capabilities/route";
import { WALLET_EVIDENCE } from "./evidence";
import { DEFAULT_REQUIREMENTS, matchWallets, validateWalletEvidence } from "./matching";
import type { WalletRequirements } from "./types";

const result = (name: string, requirements: Partial<WalletRequirements>) =>
  matchWallets(WALLET_EVIDENCE, { ...DEFAULT_REQUIREMENTS, ...requirements }).find(w => w.walletName === name);

describe("published wallet capability records", () => {
  it("covers the complete catalog exactly once with valid dated primary evidence", () => {
    expect(validateWalletEvidence(WALLET_EVIDENCE)).toEqual([]);
    expect(WALLET_EVIDENCE.map(w => w.walletName).sort()).toEqual([...SOFTWARE, ...HARDWARE].map(w => w.name).sort());
    expect(WALLET_EVIDENCE.length).toBeGreaterThanOrEqual(10);
  });
  it("dates each sourced record with the review pass that re-read it and leaves unresearched records undated", () => {
    // Every sourced record was re-read in the December 2026 pass; a later pass adds its date and moves only what it re-reads.
    const passes = ["2026-12-27"];
    for (const profile of WALLET_EVIDENCE) {
      const records = [profile.availability, ...Object.values(profile.platforms).flatMap(facts => Object.values(facts))];
      for (const record of records) {
        if (record.sources.length) expect(passes, `${profile.walletName}: ${record.note}`).toContain(record.checkedAt);
        else expect(record.checkedAt, `${profile.walletName}: ${record.note}`).toBeNull();
      }
    }
    // A page the pass could not open is not cited as read: this record names the report, the publisher's site and the release notes only.
    const audit = WALLET_EVIDENCE.find(w => w.walletName === "Unstoppable Wallet")!.platforms.ios!.securityAudit;
    expect(audit.checkedAt).toBe("2026-12-27");
    expect(audit.sources.some(source => source.url.includes("certik.com"))).toBe(false);
  });
  it("does not transfer Brave desktop shielding to its mobile apps", () => {
    expect(result("Brave Wallet", { platform: "desktop", shielded: "both" })?.status).toBe("match");
    for (const platform of ["android", "ios"] as const) {
      expect(result("Brave Wallet", { platform })?.status).toBe("match");
      expect(result("Brave Wallet", { platform, shielded: "both" })?.status).toBe("unknown");
      expect(result("Brave Wallet", { platform, hardware: "required" })?.status).toBe("excluded");
    }
  });
  it("matches Zucchini's documented browser and Android shielding without inferring other integrations", () => {
    for (const platform of ["browser", "android"] as const) {
      expect(result("Zucchini Wallet", { platform, shielded: "both" })?.status).toBe("match");
      for (const requirement of ["hardware", "multichain", "audit"] as const) {
        expect(result("Zucchini Wallet", { platform, shielded: "both", [requirement]: "required" })?.status).toBe("unknown");
      }
    }
    expect(result("Zucchini Wallet", { platform: "ios", shielded: "both" })?.status).toBe("unknown");
    const send = WALLET_EVIDENCE.find(w => w.walletName === "Zucchini Wallet")?.platforms.browser?.shieldedSend;
    expect(send?.note).toContain("transparent receiver");
  });
  it("does not recommend an unreleased wallet or a Snap with unresolved current compatibility", () => {
    expect(result("zSTASH", {})?.status).toBe("excluded");
    expect(result("MetaMask Snap", { platform: "browser", shielded: "both" })?.status).toBe("unknown");
  });
  it("keeps hardware signing to the platforms whose documentation establishes it", () => {
    expect(result("zkool", { platform: "android", shielded: "both" })?.status).toBe("match");
    for (const platform of ["android", "ios"] as const) {
      expect(result("zkool", { platform, shielded: "both", hardware: "required" })?.status).toBe("unknown");
      expect(result("Cake Wallet", { platform, shielded: "both", hardware: "required" })?.status).toBe("match");
    }
    expect(result("zkool", { platform: "desktop", shielded: "both", hardware: "required" })?.status).toBe("match");
  });
  it("excludes a platform or a wallet once its publisher states that Zcash is not supported there", () => {
    expect(result("Cake Wallet", { platform: "desktop" })?.status).toBe("excluded");
    for (const platform of ["ios", "android", "desktop"] as const) {
      expect(result("Ywallet", { platform })?.status).toBe("excluded");
    }
    // Both sets of links stay: the maintainer's notice and the pages that still describe Zcash.
    const ywallet = WALLET_EVIDENCE.find(w => w.walletName === "Ywallet")!;
    expect(ywallet.availability.status).toBe("unsupported");
    const links = ywallet.availability.sources.map(source => source.url);
    expect(links.some(url => url.startsWith("https://github.com/hhanh00/zwallet/"))).toBe(true);
    expect(links.some(url => url.startsWith("https://ywallet.app/"))).toBe(true);
  });
  it("matches a desktop release where the publisher documents one and leaves an unconfirmed beta channel unknown", () => {
    expect(result("Zingo!", { platform: "desktop", shielded: "both" })?.status).toBe("match");
    for (const platform of ["ios", "android"] as const) {
      expect(result("Zipher", { platform })?.status).toBe("unknown");
    }
  });
  it("records Ownbit as transparent only from its publisher's stated scope, with hardware and audit as documented", () => {
    for (const platform of ["ios", "android"] as const) {
      expect(result("Ownbit", { platform })?.status).toBe("match");
      expect(result("Ownbit", { platform, multichain: "required" })?.status).toBe("match");
      for (const shielded of ["send", "receive", "both"] as const) {
        expect(result("Ownbit", { platform, shielded })?.status).toBe("excluded");
      }
      expect(result("Ownbit", { platform, audit: "required" })?.status).toBe("unknown");
    }
    // Hardware wallets are documented on iPhone for other chains and stated as not yet supported on Android.
    expect(result("Ownbit", { platform: "ios", hardware: "required" })?.status).toBe("unknown");
    expect(result("Ownbit", { platform: "android", hardware: "required" })?.status).toBe("excluded");
    const ownbit = WALLET_EVIDENCE.find(w => w.walletName === "Ownbit")!;
    const ios = ownbit.platforms.ios!;
    expect(ownbit.availability.note).toContain("membership plans and gives new users a 7-day free trial");
    // The limitation rests on the publisher's own statement of the supported Zcash asset, not on a stated exclusion.
    for (const fact of [ios.shieldedSend, ios.shieldedReceive]) {
      expect(fact.sources.map(source => source.url)).toEqual(["https://ownbit.io/en/zcash-multisig-wallet/"]);
      expect(fact.note).toContain("transparent ZEC (t-addresses) as the supported Zcash asset");
    }
    expect(ios.hardwareSigning.note).toContain("neither named nor excluded");
    expect(ios.securityAudit.sources.map(source => source.url)).toEqual(["https://ownbit.io/en/security/audits-and-code/"]);
  });
  it("does not equate cross-chain swaps with managing native assets", () => {
    expect(result("Zodl", { platform: "ios", multichain: "required" })?.status).toBe("unknown");
    expect(result("Cake Wallet", { platform: "ios", multichain: "required", shielded: "both" })?.status).toBe("match");
    expect(result("Noir Wallet", { platform: "browser", multichain: "required", shielded: "both" })?.status).toBe("match");
  });
  it("requires the documented hardware firmware and companion scope", () => {
    const keystone = result("Keystone", { platform: "hardware", hardware: "required", shielded: "both" });
    expect(keystone?.status).toBe("match");
    expect(keystone?.reasons.map(r => r.evidence.scope).join(" ")).toMatch(/Cypherpunk/);
    expect(keystone?.reasons.map(r => r.evidence.scope).join(" ")).toMatch(/Zodl or Vizor as companion/);
  });
  it("matches Ledger's native desktop shielded integration without extending it to mobile or legacy apps", () => {
    expect(result("Ledger", { platform: "hardware", shielded: "both", hardware: "required" })?.status).toBe("match");
    expect(result("Ledger", { platform: "any", shielded: "both" })?.status).toBe("match");
    for (const platform of ["ios", "android"] as const) {
      expect(result("Ledger", { platform, shielded: "both" })?.status).not.toBe("match");
    }
    const facts = WALLET_EVIDENCE.find(w => w.walletName === "Ledger")!.platforms.hardware!;
    for (const fact of [facts.shieldedSend, facts.shieldedReceive]) {
      expect(fact.scope).toContain("NU8 support starts with app 3.12.0 and Desktop 4.32.1");
      expect(fact.scope).toContain("minimums are 3.9.4 and 4.21");
      expect(fact.scope).toContain("excludes original Nano S and the Ledger Wallet mobile app");
      expect(fact.note).toContain("Ironwood");
      expect(fact.note).toContain("legacy Zondax shielded balances");
      expect(fact.sources.some(source => source.url.includes("blog-native-shielded-zcash-support"))).toBe(true);
    }
  });
  it("keeps published audit reports scoped to the product and historical platform release", () => {
    // A historical report stays on record with its scope even when the wallet no longer matches.
    const ywallet = WALLET_EVIDENCE.find(w => w.walletName === "Ywallet")!.platforms;
    expect(ywallet.ios?.securityAudit.status).toBe("supported");
    expect(ywallet.ios?.securityAudit.scope).toMatch(/2022 commits/);
    expect(ywallet.desktop?.securityAudit.status).toBe("unknown");
    expect(result("Ywallet", { platform: "ios", audit: "required" })?.status).toBe("excluded");
    expect(result("Gem Wallet", { platform: "android", audit: "required" })?.status).toBe("match");
    const keystoneAudit = result("Keystone", { platform: "hardware", audit: "required" });
    expect(keystoneAudit?.status).toBe("match");
    expect(keystoneAudit?.reasons.find(r => r.requirement.includes("audit"))?.evidence.scope).toMatch(/1\.8\.2/);
    const noirAudit = result("Noir Wallet", { platform: "browser", audit: "required" });
    expect(noirAudit?.status).toBe("match");
    expect(noirAudit?.reasons.find(r => r.requirement.includes("audit"))?.evidence.scope).toMatch(/not the whole extension/);
  });
  it("does not turn an old module audit or an audited Snap with unconfirmed operation into a current safety endorsement", () => {
    expect(result("Ledger", { platform: "hardware", audit: "required" })?.status).toBe("unknown");
    expect(result("MetaMask Snap", { platform: "browser", audit: "required" })?.status).toBe("unknown");
    const snap = WALLET_EVIDENCE.find(w => w.walletName === "MetaMask Snap")?.platforms.browser;
    expect(snap?.securityAudit.status).toBe("supported");
    expect(snap?.securityAudit.scope).toMatch(/May 2025/);
    expect(snap?.availability.status).toBe("unknown");
    expect(snap?.availability.sources.map(source => source.url)).toContain("https://snaps.metamask.io/snap/npm/zcashcommunitygrants/webzjs-zcash-snap/");
    // The maintainers' own statement about the pending NU7 update is what keeps operation unconfirmed.
    expect(snap?.availability.note).toMatch(/NU7 update was in security audit/);
    expect(snap?.availability.sources.some(source => source.url.startsWith("https://forum.zcashcommunity.com/"))).toBe(true);
  });
  it("does not count audits predating the wallet's Zcash integration as matches", () => {
    expect(result("Brave Wallet", { platform: "desktop", shielded: "both", audit: "required" })?.status).toBe("unknown");
    expect(WALLET_EVIDENCE.find(w => w.walletName === "Brave Wallet")?.platforms.desktop?.securityAudit.sources[0].url).toMatch(/doyensec/);
  });
  it("counts a wallet-level report whose reviewed release already included Zcash, with its historic scope", () => {
    for (const platform of ["ios", "android"] as const) {
      const audited = result("Unstoppable Wallet", { platform, shielded: "both", audit: "required" });
      expect(audited?.status).toBe("match");
      const evidence = audited?.reasons.find(r => r.requirement.includes("audit"))?.evidence;
      expect(evidence?.scope).toMatch(/v0\.17\.1/);
      expect(evidence?.note).toMatch(/does not mention Zcash/);
      expect(evidence?.sources[0].url).toMatch(/hackmd\.io/);
      // The publisher's own site ties the report to the wallet.
      expect(evidence?.note).toMatch(/names CertiK as its auditor/);
      expect(evidence?.sources.some(source => source.url === "https://unstoppable.money/")).toBe(true);
    }
  });
  it("leaves unverified reports unknown without equating absence of evidence with unaudited", () => {
    expect(result("Zodl", { platform: "ios", audit: "required" })?.status).toBe("unknown");
    expect(result("Edge", { platform: "ios", audit: "required" })?.status).toBe("unknown");
    for (const profile of WALLET_EVIDENCE) {
      for (const evidence of Object.values(profile.platforms)) {
        expect(evidence?.securityAudit.status).not.toBe("unsupported");
      }
    }
  });
  it("exports the same public evidence and methodology without personal search data", async () => {
    const response = GET();
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.schemaVersion).toBe(2);
    expect(body.profiles).toEqual(WALLET_EVIDENCE);
    expect(body.license).toBe("MIT");
    expect(body).not.toHaveProperty("answers");
    expect(response.headers.get("Cache-Control")).toMatch(/public/);
  });
});
