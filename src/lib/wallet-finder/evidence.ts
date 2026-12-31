import type { CapabilityEvidence, CapabilityKey, WalletEvidenceProfile, WalletPlatformEvidence } from "./types";

// Manual source review, not a transaction test or a claim that upstream pages stay current.
type Source = CapabilityEvidence["sources"][number];
type Fact = Omit<CapabilityEvidence, "scope"> & { scope?: string };
const source = (url: string, title: string): Source => ({ url, title });
// Every sourced record carries the date its cited material was last read. A review pass is declared once and
// stamps only the records whose sources were opened again in it: a later pass adds a line below and moves just
// the records it re-read, so the date of a record nobody opened again never advances.
const reviewed = (checkedAt: string) => ({
  yes: (sources: Source[], note: string): Fact => ({ status: "supported", sources, checkedAt, note }),
  no: (sources: Source[], note: string): Fact => ({ status: "unsupported", sources, checkedAt, note }),
  unknown: (note: string, sources: Source[]): Fact => ({ status: "unknown", sources, checkedAt, note }),
});
const dec2026 = reviewed("2026-12-27"); // review after the NU7 and NU8 network upgrades; it re-read every sourced record
// A capability nobody has researched yet: no source and no date.
const unverified = (note: string): Fact => ({ status: "unknown", sources: [], checkedAt: null, note });
const scoped = (scope: string, fact: Fact): CapabilityEvidence => ({ ...fact, scope: fact.scope ?? scope });
function platform(scope: string, availability: Fact, facts: Partial<Record<CapabilityKey, Fact>> = {}): WalletPlatformEvidence {
  return {
    availability: scoped(scope, availability),
    shieldedSend: scoped(scope, facts.shieldedSend ?? unverified("Shielded sending has not been verified for this platform and channel.")),
    shieldedReceive: scoped(scope, facts.shieldedReceive ?? unverified("Shielded receiving has not been verified for this platform and channel.")),
    hardwareSigning: scoped(scope, facts.hardwareSigning ?? unverified("A working dedicated hardware signer for Zcash has not been verified for this platform.")),
    multichain: scoped(scope, facts.multichain ?? unverified("Native assets on other blockchains have not been verified. Swaps alone do not establish this capability.")),
    securityAudit: scoped(scope, facts.securityAudit ?? unverified("A public independent security audit report covering this wallet product and platform was not verified. This does not establish that no audit exists.")),
  };
}

const s = {
  zodl: source("https://zodl.com/", "Zodl: features and mobile downloads"),
  zodlAndroid: source("https://github.com/zodl-inc/zodl-android", "Zodl Android: official distribution channels"),
  zodlIos: source("https://apps.apple.com/us/app/zodl-zcash-wallet/id1672392439", "Zodl: publisher App Store listing"),
  zodlSend: source("https://support.zodl.com/article/41-using-the-zcash-memo-field", "Zodl: sending to shielded addresses"),
  zodlReceive: source("https://support.zodl.com/article/71-why-does-receiving-address-change", "Zodl: shielded receiving addresses"),
  zodlAndroidReleases: source("https://github.com/zodl-inc/zodl-android/releases", "Zodl Android: release notes, including Ledger support and NU8"),
  zodlIosChangelog: source("https://github.com/zodl-inc/zodl-ios/blob/main/CHANGELOG.md", "Zodl iOS: changelog, including Ledger support"),
  keystoneZodl: source("https://support.zodl.com/article/33-connecting-a-keystone-wallet", "Zodl: connecting Keystone 3 Pro"),
  zodlKeystoneFirmware: source("https://support.zodl.com/article/49-upgrading-keystone-firmware", "Zodl: Keystone firmware required after NU8"),
  keystoneMatrix: source("https://www.keyst.one/supported-wallets-and-assets", "Keystone: wallet, platform and firmware compatibility"),
  keystoneFirmware: source("https://www.keyst.one/firmware", "Keystone: firmware releases and supported assets"),
  zingo: source("https://zingolabs.org/zingo/", "Zingo: shielded sending and receiving on mobile"),
  zingoDownload: source("https://zingolabs.org/zingo/download/", "Zingo: stable and beta downloads"),
  zingoPc: source("https://github.com/zingolabs/zingo-pc", "Zingo PC: desktop wallet repository and releases"),
  zingoPcMac: source("https://apps.apple.com/app/zingo-pc/id6763584326", "Zingo PC: Mac App Store listing linked from the repository"),
  ywallet: source("https://ywallet.app/", "Ywallet: Zcash and Ycash"),
  ywalletInstall: source("https://ywallet.app/installation", "Ywallet: installation by operating system"),
  ywalletSend: source("https://ywallet.app/transacting/send", "Ywallet: sending and transaction pools"),
  ywalletReceive: source("https://ywallet.app/transacting/receive", "Ywallet: receiving addresses"),
  ywalletCold: source("https://ywallet.app/coldwallet", "Ywallet: two-device cold wallet workflow"),
  ywalletNotice: source("https://github.com/hhanh00/zwallet/commit/865dc0e533276d3426c3778f82082cefc1612fec", "Ywallet repository: notice that Zcash is no longer supported, August 23, 2026"),
  ywalletIronwood: source("https://github.com/hhanh00/zwallet/issues/271", "Ywallet issue 271: maintainer reply on Ironwood support, July 31, 2026"),
  zkoolInstall: source("https://hhanh00.github.io/zkool2/guide/start.html", "zkool: installation and supported platforms"),
  zkoolRepo: source("https://github.com/hhanh00/zkool2", "zkool: official repository and Linux packages"),
  zkoolSend: source("https://hhanh00.github.io/zkool2/guide/pay.html", "zkool: shielded payments and pool selection"),
  zkoolReceive: source("https://hhanh00.github.io/zkool2/guide/addresses.html", "zkool: shielded receiving addresses"),
  zkoolLedger: source("https://hhanh00.github.io/zkool2/recipe/ledger.html", "zkool: signing with a Ledger device"),
  zkoolNu8: source("https://hhanh00.github.io/zkool2/news/6.40.html", "zkool 6.40: NU8 support"),
  zkoolBuilds: source("https://github.com/hhanh00/zkool2/tree/main/.github/actions", "zkool: release build configuration for each platform"),
  zkoolLinuxBuild: source("https://github.com/hhanh00/zkool2/blob/main/misc/build-linux-in-container.sh", "zkool: Linux release build script"),
  brave: source("https://brave.com/wallet/", "Brave Wallet: assets, downloads and platform limits"),
  braveZcash: source("https://brave.com/blog/shielded-zcash/", "Brave: desktop shielded Zcash release"),
  braveSupport: source("https://support.brave.app/hc/en-us/articles/26390040705165-Zcash-and-Address-Types", "Brave support: Zcash address types and platform availability"),
  braveDesktopNotes: source("https://github.com/brave/brave-browser/blob/master/CHANGELOG_DESKTOP.md", "Brave desktop: release notes"),
  braveAndroidNotes: source("https://github.com/brave/brave-browser/blob/master/CHANGELOG_ANDROID.md", "Brave Android: release notes"),
  braveIosNotes: source("https://github.com/brave/brave-browser/blob/master/CHANGELOG_iOS.md", "Brave iOS: release notes"),
  noirInstall: source("https://docs.zknoir.com/wallet-guide/install-and-setup/", "Noir: Chrome installation and mainnet setup"),
  noirTransactions: source("https://docs.zknoir.com/wallet-guide/send-and-receive/", "Noir: shielded sending and receiving"),
  noirHardware: source("https://docs.zknoir.com/wallet-guide/security/", "Noir: hardware transaction limits"),
  noirSecurity: source("https://docs.zknoir.com/wallet-guide/security/", "Noir: published security audits"),
  noirOverview: source("https://docs.zknoir.com/overview/", "Noir: current wallet features"),
  noirAuditSlowMist: source("https://github.com/slowmist/Knowledge-Base/blob/master/open-report-V2/blockchain-application/Noir%20Wallet%20WASM%20Wallet%20SDK%20-%20SlowMist%20Audit%20Report.pdf", "SlowMist: Noir Wallet WASM Wallet SDK audit, December 2026"),
  noirAuditBlockSec: source("https://github.com/blocksecteam/audit-reports/blob/main/rust/blocksec_noirwallet_zcash_wallet_wasm_signed_20260609.pdf", "BlockSec: Noir Zcash Wallet WASM audit, June 2026"),
  zucchini: source("https://zucchinifi.xyz/", "Zucchini: Android app, Chrome extension and shielded send/receive workflows"),
  zucchiniStore: source("https://chromewebstore.google.com/detail/zucchini-wallet/khaifnjdhfaadfhgbilokobnaalmimad", "Zucchini Wallet: publisher Chrome Web Store listing and version"),
  zucchiniPlay: source("https://play.google.com/store/apps/details?id=xyz.zucchinifi.wallet", "Zucchini Wallet: publisher Google Play listing and version"),
  snap: source("https://snaps.metamask.io/snap/npm/zcashcommunitygrants/webzjs-zcash-snap/", "MetaMask directory: Zcash WebZjs Wallet Snap"),
  snapHandover: source("https://github.com/MetaMask/snaps-registry/issues/1552", "MetaMask Snaps registry: removal of ChainSafe's earlier Snap after the handover, November 2026"),
  snapRepo: source("https://github.com/ZcashCommunityGrants/WebZjs", "WebZjs: repository of the current Snap"),
  snapNpm: source("https://www.npmjs.com/package/@zcashcommunitygrants/webzjs-zcash-snap", "npm: versions and publication dates of the Zcash WebZjs Wallet Snap"),
  snapMaintainers: source("https://forum.zcashcommunity.com/t/zcash-elastic-subnet-bridge-on-avalanche/44220/130", "Zcash Community Forum: update from the Snap's maintainers, November 6, 2026"),
  snapLaunch: source("https://blog.chainsafe.io/zcash-in-the-browser-bringing-shielded-zec-to-metamask/", "ChainSafe: Zcash Snap release announcement"),
  vizor: source("https://vizor.cash/", "Vizor: platform downloads, shielded transfers and hardware wallets"),
  vizorReleases: source("https://github.com/chainapsis/vizor-wallet/releases", "Vizor: release notes, including hardware wallet requirements after NU8"),
  cake: source("https://cakewallet.com/", "Cake Wallet: native assets and platform downloads"),
  cakeZcash: source("https://docs.cakewallet.com/cryptos/zcash", "Cake Wallet: Zcash addresses, shielding and sending"),
  cakeDesktop: source("https://docs.cakewallet.com/cupcake/zcash", "Cake Wallet: Zcash with Cupcake and the apps that include Zcash"),
  cakeHardware: source("https://docs.cakewallet.com/get-started/setup/restore-existing-wallet/hardware-wallet", "Cake Wallet: hardware wallets by coin and platform"),
  cakeWindows: source("https://docs.cakewallet.com/get-started/install/windows", "Cake Wallet: Windows app and the coins it leaves out"),
  edge: source("https://edge.app/", "Edge: native assets in one app"),
  edgeInstall: source("https://edge.app/get-started/", "Edge: iOS and Android installation"),
  edgeZcash: source("https://edge.app/blog/company-news/edge-adds-support-for-zcash/", "Edge: shielded Zcash on iOS and Android"),
  edgeSend: source("https://edge.app/blog/company-news/send-private-zcash-payments-using-names-not-addresses/", "Edge: current shielded Zcash payments"),
  edgeApp: source("https://github.com/EdgeApp/edge-react-gui/blob/develop/CHANGELOG.md", "Edge app: changelog, including NU8 support"),
  edgeEngine: source("https://github.com/EdgeApp/edge-currency-accountbased/blob/master/CHANGELOG.md", "Edge wallet engine: changelog, including Zcash receive addresses"),
  unstoppable: source("https://unstoppable.money/", "Unstoppable: native multichain wallet and releases"),
  unstoppableIos: source("https://apps.apple.com/us/app/unstoppable-crypto-wallet/id1447619907", "Unstoppable: publisher iOS feature and version listing"),
  unstoppableAndroid: source("https://play.google.com/store/apps/details?id=io.horizontalsystems.bankwallet", "Unstoppable: publisher Android feature listing"),
  unstoppableIosReleases: source("https://github.com/horizontalsystems/unstoppable-wallet-ios/releases", "Unstoppable iOS: shielded address and transaction release notes"),
  unstoppableAndroidReleases: source("https://github.com/horizontalsystems/unstoppable-wallet-android/releases", "Unstoppable Android: Ironwood, NU8 and current release notes"),
  zipher: source("https://zipher.to/", "Zipher: mobile beta and separate CLI alpha downloads"),
  zipherRepo: source("https://github.com/atmospherelabs-dev/zipher-app", "Zipher: mobile beta scope and shielded sending"),
  zipherGuide: source("https://github.com/atmospherelabs-dev/zipher-app/blob/main/docs/chat-home.md", "Zipher: sending, receiving and other chains in the mobile app"),
  zipherTestflight: source("https://testflight.apple.com/join/d59vuZ5y", "Zipher: publisher TestFlight invitation"),
  zipherPlay: source("https://play.google.com/store/apps/details?id=dev.atmospherelabs.zipher", "Zipher: public Google Play listing"),
  zstash: source("https://zstash.app/", "zSTASH: coming-soon desktop wallet"),
  zapp: source("https://www.justzappit.xyz/", "Zapp: Android, iOS beta and shielded Zcash payments"),
  gem: source("https://gemwallet.com/", "Gem Wallet: mobile platforms and native blockchains"),
  gemZcash: source("https://docs.gemwallet.com/blockchains/zcash/", "Gem Wallet: transparent-only Zcash support"),
  ownbit: source("https://ownbit.io/en/", "Ownbit: mobile apps and supported blockchains"),
  ownbitZcash: source("https://ownbit.io/en/zcash-multisig-wallet/", "Ownbit: Zcash wallet and its supported Zcash asset"),
  ownbitChains: source("https://ownbit.io/en/docs/reference/supported-chains/", "Ownbit: supported chains"),
  ownbitHardware: source("https://ownbit.io/en/features/cold-wallet/hardware-wallets/", "Ownbit: hardware wallets by platform and chain"),
  ownbitAudits: source("https://ownbit.io/en/security/audits-and-code/", "Ownbit: security reviews and published code"),
  ownbitIos: source("https://apps.apple.com/us/app/id1321798216", "Ownbit: publisher App Store listing"),
  ownbitAndroid: source("https://play.google.com/store/apps/details?id=io.ownbit.app", "Ownbit: publisher Google Play listing"),
  ledgerShielded: source("https://www.ledger.com/blog-native-shielded-zcash-support", "Ledger: native shielded Zcash on desktop, September 23, 2026"),
  ledgerShieldedGuide: source("https://support.ledger.com/article/How-to-use-your-private-ZEC-balance-through-Ledger-Wallet-desktop", "Ledger: private ZEC requirements, sending and receiving"),
  ledgerApp: source("https://github.com/LedgerHQ/app-zcash/blob/main/CHANGELOG.md", "Ledger Zcash app: changelog, including NU7 and NU8"),
  ledgerDesktopNu8: source("https://github.com/LedgerHQ/ledger-live/releases/tag/%40ledgerhq/live-desktop%404.32.1", "Ledger Wallet Desktop 4.32.1: release notes"),
  ledgerAssets: source("https://shop.ledger.com/pages/ledger-wallet", "Ledger Wallet: native assets across blockchains"),
  trezor: source("https://trezor.io/coins/wallet/zcash", "Trezor: supported devices and transparent-only Zcash"),
  trezorAssets: source("https://trezor.io/coins", "Trezor: supported native coins and wallet integrations"),
  ywalletAudit: source("https://defuse.ca/zecsec/audits/YWalletAuditReport-FINALv3.pdf", "ZecSec: Ywallet security and privacy audit, January 2023"),
  braveAudit: source("https://doyensec.com/resources/Doyensec_BraveWallet_TestingReport_Q32022_AfterRetest.pdf", "Doyensec: Brave Wallet desktop and mobile audit with retest, November 2022"),
  snapAudit: source("https://hacken.io/audits/zcash/dapp-zcash-snap-may2025/", "Hacken: ChainSafe WebZjs Zcash Snap audit, May 2025"),
  unstoppableAudit: source("https://hackmd.io/isboOL-tSK6QNJvimum5Jg", "CertiK: Unstoppable Mobile Wallet pentest report with retest, February 2021"),
  unstoppableZcashAndroid: source("https://github.com/horizontalsystems/unstoppable-wallet-android/releases/tag/0.17.0", "Unstoppable Android 0.17: Zcash integration, November 2020"),
  unstoppableZcashIos: source("https://github.com/horizontalsystems/unstoppable-wallet-ios/releases/tag/0.17", "Unstoppable iOS 0.17: Zcash integration, November 2020"),
  unstoppableTransparent: source("https://github.com/horizontalsystems/unstoppable-wallet-android/releases/tag/0.22.0", "Unstoppable Android 0.22: sending to transparent addresses added, August 2021"),
  gemAudit: source("https://static.gemwallet.com/audits/Gem-Wallet-CertiK-Security-Audit-April-2026.pdf", "CertiK: Gem Wallet iOS and Android security assessment, April 2026"),
  keystoneAudit: source("https://leastauthority.com/wp-content/uploads/2025/03/Least-Authority-ZCG-Keystone-Hardware-Wallet-Final-Audit-Report.pdf", "Least Authority: Keystone Zcash integration audit, March 2025"),
  ledgerLegacyAudit: source("https://defuse.ca/zecsec/audits/zcash-ledger-audit-report-v2.pdf", "ZecSec: legacy zcash-ledger app v1.0.1 audit, September 2023"),
};

const zodlAvailable = dec2026.yes([s.zodl, s.zodlIos, s.zodlAndroid], "Public mobile app downloads are provided by the publisher.");
const zodlFacts = {
  shieldedSend: dec2026.yes([s.zodlSend], "Sends ZEC to shielded addresses, with optional encrypted memos."),
  shieldedReceive: dec2026.yes([s.zodlReceive], "The Receive screen provides rotating shielded addresses."),
  hardwareSigning: dec2026.yes([s.keystoneZodl, s.keystoneMatrix, s.zodlKeystoneFirmware, s.zodlAndroidReleases, s.zodlIosChangelog, s.zodlIos], "Keystone 3 Pro signs ZEC offline on both mobile platforms; Zodl states that Cypherpunk firmware 4.0.6 or later is needed to sign after NU8. Release notes since 3.17.0 also document receiving and sending with approval on a Ledger device; the Android release notes and the iOS version history ask for Ledger's Zcash app 3.12.0 or later."),
  multichain: dec2026.unknown("CrossPay and swaps convert ZEC to other assets; native multichain holdings were not established.", [s.zodl]),
};
const zingoAvailable = dec2026.yes([s.zingoDownload], "The publisher provides stable mobile downloads, with beta channels listed separately.");
const zingoFacts = {
  shieldedSend: dec2026.yes([s.zingo], "The mobile wallet explicitly supports shielded sending."),
  shieldedReceive: dec2026.yes([s.zingo], "The mobile wallet explicitly supports shielded receiving."),
};
const zingoPcAvailable = dec2026.yes([s.zingoPc, s.zingoPcMac], "The publisher distributes Zingo PC, its desktop wallet, through GitHub releases for Windows, macOS and Linux and through the Mac App Store.");
const zingoPcFacts = {
  shieldedSend: dec2026.yes([s.zingoPc, s.zingoPcMac], "The repository describes shielded transactions by default, and the store listing describes sending shielded ZEC."),
  shieldedReceive: dec2026.yes([s.zingoPc, s.zingoPcMac], "The repository and the store listing describe receiving at unified addresses that include shielded receivers."),
};
const ywalletEnded = "The maintainer's repository states that Ywallet no longer supports Zcash since the Ironwood upgrade and points Zcash users to zkool; Ycash remains supported.";
const ywalletAvailable = dec2026.no([s.ywalletNotice, s.ywalletIronwood, s.ywallet, s.ywalletInstall], `${ywalletEnded} The website still describes Zcash and Ycash, and its installation page still offers version 1.15.3.`);
const ywalletFacts = {
  shieldedSend: dec2026.no([s.ywalletNotice, s.ywalletSend], `${ywalletEnded} The send documentation still describes shielded recipients and unified addresses.`),
  shieldedReceive: dec2026.no([s.ywalletNotice, s.ywalletReceive], `${ywalletEnded} The receive documentation still describes Zcash addresses.`),
  hardwareSigning: dec2026.unknown("The documented cold wallet uses a second device running Ywallet; dedicated hardware signer support was not established.", [s.ywalletCold]),
  multichain: dec2026.no([s.ywalletNotice, s.ywallet], "With Zcash no longer supported, the maintainer's notice leaves Ycash as the only supported coin. The website still presents both."),
  securityAudit: { ...dec2026.yes([s.ywalletAudit], "ZecSec independently reviewed Ywallet's mobile code and published the final report in January 2023. The reviewed commits precede current 1.15.3; current builds were not audited by this report."), scope: "iOS / Android Ywallet code at the 2022 commits in the ZecSec report; not current 1.15.3" },
};
const ywalletDesktopFacts = {
  ...ywalletFacts,
  securityAudit: { ...dec2026.unknown("The public ZecSec report describes the 2022 mobile Ywallet app. It does not establish an independent review of the current desktop release.", [s.ywalletAudit]), scope: "Windows, macOS and Linux Ywallet 1.15.3; historical report is mobile-focused" },
};
const zkoolAvailable = dec2026.yes([s.zkoolInstall, s.zkoolRepo], "The publisher documents mobile stores and desktop builds; store versions can lag GitHub releases.");
const zkoolFacts = {
  shieldedSend: dec2026.yes([s.zkoolSend, s.zkoolNu8], "Software accounts can send to shielded recipients and select shielded input pools. Since NU8 a Sapling address can only be paid from Sapling funds."),
  shieldedReceive: dec2026.yes([s.zkoolReceive], "Software accounts expose shielded receiving addresses."),
  hardwareSigning: dec2026.unknown("The Ledger guide names no mobile platform, and the iOS and Android release builds are configured without the Ledger feature. Signing with a Ledger on mobile was not verified.", [s.zkoolLedger, s.zkoolBuilds]),
};
const zkoolDesktopFacts = {
  ...zkoolFacts,
  hardwareSigning: { ...dec2026.yes([s.zkoolLedger, s.zkoolNu8, s.zkoolBuilds, s.zkoolLinuxBuild], "The publisher documents importing an account from a Ledger running Ledger's official Zcash app and signing on the device, for the transparent and Orchard / Ironwood pools; version 3.12.0 of that app is needed after NU8. Accounts made with the earlier Zondax app become view-only."), scope: "macOS, Windows and Linux release builds configured with the Ledger feature (Flatpak not verified); Ledger Nano S Plus, Nano X, Stax, Flex or later, not the original Nano S" },
};
const braveAvailable = dec2026.yes([s.braveZcash, s.braveSupport, s.braveDesktopNotes], "Zcash is documented in the public desktop browser wallet; release notes record Ironwood support enabled by default in 1.97.56.");
const braveMobileAvailable = dec2026.yes([s.braveAndroidNotes, s.braveIosNotes], "Release notes record Zcash enabled by default in the Android and iOS apps since 1.81.");
const braveMobileShielded = dec2026.unknown("Brave's support article says shielded addresses are unavailable on Android and iOS, while the Android and iOS release notes add an unshield button and an Ironwood migration banner, and the Android notes a shield-account alert. The publisher's sources disagree, so shielded use on mobile is not confirmed.", [s.braveSupport, s.braveAndroidNotes, s.braveIosNotes]);
const braveMobileHardware = dec2026.no([s.brave], "The vendor marks hardware wallet integration desktop-only.");
const braveMultichain = dec2026.yes([s.brave], "The wallet stores and sends native assets on Ethereum and Solana, among other chains.");
const braveAudit = { ...dec2026.unknown("Doyensec audited Brave Wallet desktop, Android and iOS with a November 2022 retest. This predates the Zcash integration in Brave 1.77; no independent report covering a Zcash-capable release was verified.", [s.braveAudit]), scope: "Brave Wallet 2022 development builds: brave-core 52aa957, brave-ios d30d8a7; before Zcash integration" };
const noirAvailable = dec2026.yes([s.noirInstall], "The publisher documents a public Chrome Web Store mainnet extension.");
const zucchiniAvailable = dec2026.yes([s.zucchini, s.zucchiniStore], "The publisher links to a public Chrome Web Store extension, version 0.5.9 updated December 16, 2026, and to a separate Android app. No iOS or standalone desktop release was verified.");
const snapUncertain = dec2026.unknown("The MetaMask directory lists the Zcash WebZjs Wallet Snap under Zcash Community Grants; it replaced ChainSafe's earlier Snap in November 2026, after the project was handed over. Its current version 1.0.2 was published on September 11, 2026, before the NU7 and NU8 network upgrades. On November 6, 2026 its maintainers described the release MetaMask had approved as the NU6.3 release and said an NU7 update was in security audit and would ship once that completed. No newer version and no maintainer statement about NU8 were found, so current network operation is not confirmed.", [s.snap, s.snapHandover, s.snapNpm, s.snapRepo, s.snapMaintainers]);
const vizorAvailable = dec2026.yes([s.vizor], "The publisher provides downloads for this platform.");
const vizorFacts = {
  shieldedSend: dec2026.yes([s.vizor], "The wallet documents shielded ZEC sending."),
  shieldedReceive: dec2026.yes([s.vizor], "The wallet documents shielded ZEC receiving."),
  hardwareSigning: dec2026.yes([s.keystoneMatrix, s.keystoneFirmware, s.vizor, s.vizorReleases], "Keystone 3 Pro with Cypherpunk firmware is listed for Vizor on desktop, iOS and Android. Vizor also documents signing with a Ledger over USB or Bluetooth, with Bluetooth on iOS and Android; its release notes ask for Ledger's Zcash app 3.12.0 or later once NU8 activates."),
  multichain: dec2026.unknown("The documented cross-chain feature is swaps; holding native assets on other chains was not established.", [s.vizor]),
};
const cakeAvailable = dec2026.yes([s.cake], "The publisher provides a public download for this platform.");
const cakeMobileFacts = {
  shieldedSend: dec2026.yes([s.cakeZcash], "Zcash has shielded sending and automatic shielding of eligible transparent funds."),
  shieldedReceive: dec2026.yes([s.cakeZcash], "The Receive screen defaults to a shielded address and also offers unified addresses. Since NU8 the publisher advises against giving out the legacy Sapling address."),
  hardwareSigning: dec2026.yes([s.cakeHardware, s.cakeZcash, s.ledgerApp], "The publisher documents adding a Zcash wallet from a Ledger running version 3.9.2 or later of Ledger's Zcash app, over Bluetooth or USB on Android and over Bluetooth on iPhone and iPad; Ledger's changelog records NU8 support from version 3.12.0 of that app. Wallets added from a Ledger shield transparent funds manually."),
  multichain: dec2026.yes([s.cake, s.cakeZcash], "Separate native wallets include ZEC, BTC, XMR and ETH; Zcash can share a wallet group."),
};
const cakeDesktop = dec2026.no([s.cakeDesktop, s.cakeWindows, s.cakeHardware], "The publisher states that its desktop apps for macOS, Linux and Windows do not include Zcash.");
const edgeAvailable = dec2026.yes([s.edgeInstall, s.edgeApp], "Public iOS and Android installation is documented; the app's changelog records NU8 support from version 4.53.2.");
const edgeFacts = {
  shieldedSend: dec2026.yes([s.edgeZcash, s.edgeSend], "Shielded Zcash payments are documented for the mobile app."),
  shieldedReceive: dec2026.yes([s.edgeZcash, s.edgeEngine], "The publisher documents shielded Zcash receiving on both mobile platforms. Its engine changelog records that the wallet stopped offering a Sapling receive address with the NU8 release; the 2022 launch post describing z-addresses predates that change."),
  multichain: dec2026.yes([s.edge], "The app manages native BTC, ETH, ZEC and other assets."),
};
// The CertiK announcement that the first review also cited could not be opened in December 2026 and is not cited here.
const unstoppableAudit = { ...dec2026.yes([s.unstoppableAudit, s.unstoppable, s.unstoppableZcashAndroid, s.unstoppableZcashIos, s.unstoppableTransparent], "CertiK ran a penetration test of both mobile codebases at v0.17.1 in December 2020 and retested its findings in February 2021; the publisher's site names CertiK as its auditor. Version 0.17 had added Zcash the month before, and the 0.22 notes say the wallet supported only shielded addresses until then. The report does not mention Zcash and does not cover later code."), scope: "Unstoppable iOS/Android v0.17.1 code; December 2020 penetration test, February 2021 retest; not later releases" };
const zipherAvailable = dec2026.unknown("The publisher links an iOS TestFlight beta and a Google Play testing track. On December 27, 2026 the TestFlight beta was not accepting new testers, and the public Google Play listing was last updated on June 27, 2026, before the NU7 and NU8 network upgrades. A currently installable build was not confirmed.", [s.zipher, s.zipherTestflight, s.zipherPlay]);
const zipherIosAvailable = dec2026.unknown("On December 27, 2026 the publisher's TestFlight beta was not accepting new testers, so a currently installable iOS build was not confirmed.", [s.zipher, s.zipherTestflight]);
const zipherAndroidAvailable = dec2026.unknown("The public Google Play listing was last updated on June 27, 2026, before the NU7 and NU8 network upgrades. The publisher's testing track requires sign-in and was not read, so a current Android build was not confirmed.", [s.zipher, s.zipherPlay]);
const zipherMultichain = dec2026.unknown("The mobile guide lists Bitcoin, Solana and EVM addresses and balances, and says sending from those chains is not implemented in the chat. General native multichain management was not established.", [s.zipherGuide]);
const zipherIosFacts = {
  shieldedSend: dec2026.yes([s.zipherRepo, s.zipherGuide], "The repository documents that the mobile app sends from the shielded pool only. Which build the TestFlight beta currently distributes was not verified."),
  shieldedReceive: dec2026.yes([s.zipherGuide], "The mobile guide documents receiving at a shielded-only unified address shown with a QR code. Which build the TestFlight beta currently distributes was not verified."),
  multichain: zipherMultichain,
};
const zipherAndroidFacts = {
  shieldedSend: dec2026.unknown("Shielded sending is documented for the mobile app, but the public Android listing predates the NU7 and NU8 network upgrades and a current build was not confirmed.", [s.zipherRepo, s.zipherPlay]),
  shieldedReceive: dec2026.unknown("Shielded receiving is documented for the mobile app, but the public Android listing predates the NU7 and NU8 network upgrades and a current build was not confirmed.", [s.zipherGuide, s.zipherPlay]),
  multichain: zipherMultichain,
};
const zstashUnavailable = dec2026.no([s.zstash], "The official site says Coming Soon; no public usable release is documented.");
const zappFacts = {
  shieldedSend: dec2026.yes([s.zapp], "The publisher describes shielded Zcash payments in the app."),
  shieldedReceive: dec2026.yes([s.zapp], "The documented funding flow delivers shielded ZEC into the wallet."),
  multichain: dec2026.unknown("The Base USDC funding flow converts to ZEC; general native multichain holdings were not established.", [s.zapp]),
};
const gemAvailable = dec2026.yes([s.gem], "The publisher distributes iOS and Android apps.");
const gemFacts = {
  shieldedSend: dec2026.no([s.gemZcash], "Gem explicitly supports only transparent Zcash sending."),
  shieldedReceive: dec2026.no([s.gemZcash], "Gem explicitly does not receive at Sapling or Orchard shielded addresses."),
  multichain: dec2026.yes([s.gem], "The mobile app manages native assets on multiple blockchains."),
  securityAudit: { ...dec2026.yes([s.gemAudit], "CertiK assessed Gem Wallet in November 2025 and published an April 2026 final report with remediation through later versions. The report reviews wallet security, not Zcash shielded transfers."), scope: "Gem Wallet iOS 1.3.292 / Android 1.3.47; remediation reviewed through iOS 1.3.355 / Android 2.0.16" },
};
// The shielded limitation rests on the publisher's statement of the supported Zcash asset, not on a stated exclusion as in the Gem record; the ledger records that difference.
const ownbitAvailable = dec2026.yes([s.ownbit, s.ownbitZcash, s.ownbitIos, s.ownbitAndroid], "The publisher distributes iOS and Android apps and documents a Zcash wallet in them. The store descriptions do not name Zcash, so the Zcash scope comes from the publisher's own page. The publisher sells membership plans and gives new users a 7-day free trial.");
const ownbitFacts = {
  shieldedSend: dec2026.no([s.ownbitZcash], "The publisher lists transparent ZEC (t-addresses) as the supported Zcash asset and documents no shielded sending."),
  shieldedReceive: dec2026.no([s.ownbitZcash], "The publisher lists transparent ZEC (t-addresses) as the supported Zcash asset and documents no shielded receiving address."),
  multichain: dec2026.yes([s.ownbit, s.ownbitChains, s.ownbitIos, s.ownbitAndroid], "The mobile app manages native assets on multiple blockchains."),
  securityAudit: dec2026.unknown("No public independent audit report covering the app or its Zcash support was verified. The reviews the publisher has published are AI-assisted reviews of its MultiSig contracts for EVM chains and Solana. This does not establish that no audit exists.", [s.ownbitAudits]),
};
const keystoneAvailable = dec2026.yes([s.keystoneFirmware, s.keystoneMatrix], "Keystone 3 Pro and its public Cypherpunk firmware support Zcash through companion wallets.");
const ledgerScope = "Ledger signer with current Ledger OS, Ledger's Zcash (ZEC) app and Ledger Wallet Desktop; NU8 support starts with app 3.12.0 and Desktop 4.32.1, and the guide's stated minimums are 3.9.4 and 4.21; excludes original Nano S and the Ledger Wallet mobile app";
const ledgerAvailable = dec2026.yes([s.ledgerShielded, s.ledgerShieldedGuide, s.ledgerApp, s.ledgerDesktopNu8], "Native shielded Zcash is released in Ledger Wallet Desktop with the Ledger-developed Zcash (ZEC) app. The original Nano S is not supported, and shielded transactions are available only in the desktop app, not in the Ledger Wallet mobile app.");
const ledgerShielded = dec2026.yes([s.ledgerShielded, s.ledgerShieldedGuide, s.ledgerApp, s.ledgerDesktopNu8], "Enable shielded to send and receive private ZEC in the Ironwood pool. Ledger's guide asks for current Ledger OS and gives Ledger Wallet Desktop 4.21 and Zcash (ZEC) app 3.9.4 as minimum versions; NU8 support arrived in app 3.12.0 and Desktop 4.32.1. Excludes original Nano S and the Ledger Wallet mobile app. Only Ironwood private balances are shown; older pools and legacy Zondax shielded balances require a separate migration. Ledger's guide set November 5, 2026 as the date from which the legacy Zondax app is no longer maintained or offered for download.");
const trezorAvailable = dec2026.yes([s.trezor], "The vendor lists Zcash support for Safe 3, Safe 5 and Safe 7 through Trezor Suite.");
const trezorShielded = dec2026.no([s.trezor], "The vendor explicitly limits Zcash to transparent addresses and excludes shielded transactions.");

export const WALLET_EVIDENCE: WalletEvidenceProfile[] = [
  {
    walletName: "Zodl", availability: scoped("iOS and Android public mobile channels", zodlAvailable),
    platforms: {
      ios: platform("iOS App Store; listing 3.24.0 and current Zodl support docs", zodlAvailable, zodlFacts),
      android: platform("Android Google Play / official APK / publisher F-Droid channel; current support docs", zodlAvailable, zodlFacts),
    },
  },
  {
    walletName: "Zingo!", availability: scoped("iOS and Android stable channel; Zingo PC desktop releases", dec2026.yes([s.zingoDownload, s.zingoPc], "The publisher provides stable mobile downloads, with beta channels listed separately, and distributes Zingo PC for desktop.")),
    platforms: {
      ios: platform("iOS stable download channel; current Zingo mobile docs", zingoAvailable, zingoFacts),
      android: platform("Android stable download channel; current Zingo mobile docs", zingoAvailable, zingoFacts),
      desktop: platform("Zingo PC for Windows, macOS and Linux (GitHub releases; Mac App Store)", zingoPcAvailable, zingoPcFacts),
    },
  },
  {
    walletName: "Ywallet", availability: scoped("Published mobile and desktop installations, documentation version 1.15.3; maintainer notice of August 23, 2026", ywalletAvailable),
    platforms: {
      ios: platform("iOS App Store; Ywallet documentation version 1.15.3", ywalletAvailable, ywalletFacts),
      android: platform("Android Google Play / APK; Ywallet documentation version 1.15.3", ywalletAvailable, ywalletFacts),
      desktop: platform("Windows, macOS Intel/Apple Silicon and Linux; published installation docs version 1.15.3", ywalletAvailable, ywalletDesktopFacts),
    },
  },
  {
    walletName: "zkool", availability: scoped("Public mobile stores and GitHub desktop builds; docs updated 2026-12-26", zkoolAvailable),
    platforms: {
      ios: platform("iOS App Store software wallet; docs updated 2026-12-26, store version may lag", zkoolAvailable, zkoolFacts),
      android: platform("Android Google Play software wallet; docs updated 2026-12-26, store version may lag", zkoolAvailable, zkoolFacts),
      desktop: platform("macOS/Windows documented; Linux GitHub packages; docs updated 2026-12-26", zkoolAvailable, zkoolDesktopFacts),
    },
  },
  {
    walletName: "Brave Wallet", availability: scoped("Public Brave Wallet Zcash integration on desktop; Zcash also enabled in the Android and iOS apps", dec2026.yes([s.braveZcash, s.braveSupport, s.braveDesktopNotes, s.braveAndroidNotes, s.braveIosNotes], "Zcash is documented in the public desktop browser wallet, and release notes record it enabled by default in the Android and iOS apps since 1.81.")),
    platforms: {
      desktop: platform("Desktop Brave stable; shielded integration introduced in 1.77, Ironwood by default from 1.97.56; current support page", braveAvailable, {
        shieldedSend: dec2026.yes([s.braveZcash, s.braveSupport], "Desktop Brave documents shielded Zcash sending."),
        shieldedReceive: dec2026.yes([s.braveZcash, s.braveSupport], "Desktop Brave documents shielded Zcash receiving."),
        hardwareSigning: dec2026.unknown("General desktop Ledger/Trezor support does not establish Zcash signing through those integrations.", [s.brave]),
        multichain: braveMultichain,
        securityAudit: braveAudit,
      }),
      ios: platform("iOS public Brave Wallet; Zcash enabled by default since 1.81, shielded use not confirmed", braveMobileAvailable, {
        shieldedSend: braveMobileShielded, shieldedReceive: braveMobileShielded,
        hardwareSigning: braveMobileHardware, multichain: braveMultichain,
        securityAudit: braveAudit,
      }),
      android: platform("Android public Brave Wallet; Zcash enabled by default since 1.81, shielded use not confirmed", braveMobileAvailable, {
        shieldedSend: braveMobileShielded, shieldedReceive: braveMobileShielded,
        hardwareSigning: braveMobileHardware, multichain: braveMultichain,
        securityAudit: braveAudit,
      }),
    },
  },
  {
    walletName: "Noir Wallet", availability: scoped("Chrome mainnet extension; current public documentation", noirAvailable),
    platforms: { browser: platform("Chrome mainnet extension; separate testnet build is outside this scope", noirAvailable, {
      shieldedSend: dec2026.yes([s.noirTransactions], "The send workflow supports shielded funds and recipients."),
      shieldedReceive: dec2026.yes([s.noirTransactions], "The Receive screen offers a shielded address."),
      hardwareSigning: dec2026.yes([s.noirHardware], "Keystone and Ledger use supported PCZT flows. Keystone cannot spend or shield transparent funds; hardware lending/message signing are unavailable."),
      multichain: dec2026.yes([s.noirOverview, s.noirTransactions], "The publisher describes a wallet for Zcash and supported EVM networks that sends and receives ZEC and supported EVM assets."),
      securityAudit: { ...dec2026.yes([s.noirAuditSlowMist, s.noirAuditBlockSec, s.noirSecurity], "SlowMist (December 2026) and BlockSec (June 2026) published independent audits of the wallet's SDK code. The extension's interface and background code, its dependencies and later changes are outside both reports."), scope: "Noir wallet SDK code, not the whole extension: SlowMist, December 7-10, 2026, selected files of zcash-wallet-wasm through commit eec741e and multichain-wallet-wasm through commit 123be64; BlockSec, June 9, 2026, zcash-wallet-wasm at commit 4511c41 and the fixes reviewed through commit e24eae7, without the features added after that first version" },
    }) },
  },
  {
    walletName: "Zucchini Wallet", availability: scoped("Chrome Web Store extension 0.5.9, updated December 16, 2026; Android app 0.2.1 on Google Play", zucchiniAvailable),
    platforms: {
      browser: platform("Chrome side-panel extension 0.5.9; publisher website and store listing", zucchiniAvailable, {
        shieldedSend: dec2026.yes([s.zucchini, s.zucchiniStore], "The publisher explicitly documents shielded ZEC sending. Some provider conversion routes use a transparent receiver before shielding; those routes are not fully shielded end to end."),
        shieldedReceive: dec2026.yes([s.zucchini], "The publisher documents receiving shielded Zcash in the browser."),
        hardwareSigning: dec2026.unknown("No dedicated hardware signer integration was verified in the publisher's website or extension listing.", [s.zucchini, s.zucchiniStore]),
        multichain: dec2026.unknown("The listing describes a NEAR wallet that holds supported assets, alongside provider-based Swap and Buy flows. Which assets the wallet manages natively was not established.", [s.zucchiniStore]),
        securityAudit: dec2026.unknown("No public independent audit report for the current extension was verified in the reviewed publisher sources.", [s.zucchini, s.zucchiniStore]),
      }),
      android: platform("Android app 0.2.1 on Google Play; listing updated December 20, 2026", dec2026.yes([s.zucchini, s.zucchiniPlay], "The publisher links to its Android app on Google Play, version 0.2.1 updated December 20, 2026."), {
        shieldedSend: dec2026.yes([s.zucchiniPlay, s.zucchini], "The publisher's listing describes sending shielded Zcash from the phone. Swaps use public addresses."),
        shieldedReceive: dec2026.yes([s.zucchiniPlay, s.zucchini], "The publisher's listing describes receiving shielded Zcash with a QR code or a copied address."),
        hardwareSigning: dec2026.unknown("No dedicated hardware signer integration was verified in the publisher's website or Android listing.", [s.zucchini, s.zucchiniPlay]),
        multichain: dec2026.unknown("The listing describes funding a NEAR wallet from shielded ZEC and previewing swaps. Which assets the app manages natively was not established.", [s.zucchiniPlay]),
        securityAudit: dec2026.unknown("No public independent audit report for the Android app was verified in the reviewed publisher sources.", [s.zucchini, s.zucchiniPlay]),
      }),
    },
  },
  {
    walletName: "MetaMask Snap", availability: scoped("Published Zcash WebZjs Wallet Snap 1.0.2; present network operation unconfirmed", snapUncertain),
    platforms: { browser: platform("MetaMask desktop browser extension + Zcash WebZjs Wallet Snap 1.0.2 with its companion web wallet", snapUncertain, {
      shieldedSend: dec2026.unknown("The original release announced shielded sending. Operation of the current Snap after the NU7 and NU8 network upgrades was not verified.", [s.snapLaunch, s.snapRepo]),
      shieldedReceive: dec2026.unknown("The original release announced shielded receiving. Operation of the current Snap and its companion web wallet after the NU7 and NU8 network upgrades was not verified.", [s.snapLaunch, s.snapRepo]),
      multichain: dec2026.unknown("The host MetaMask wallet's other chains are not evidence of native multichain management inside this Zcash Snap.", [s.snap]),
      securityAudit: { ...dec2026.yes([s.snapAudit], "Hacken published an independent audit of ChainSafe's Zcash Snap package in May 2025, with seven findings marked resolved. Later changes by the current maintainers, the companion web wallet and current network operation are outside this report."), scope: "ChainSafe WebZjs packages/snap through commit 477f078 (May 2025); not the later Zcash Community Grants releases or the companion web wallet" },
    }) },
  },
  {
    walletName: "Vizor", availability: scoped("Public mobile and desktop download channels", vizorAvailable),
    platforms: {
      ios: platform("iOS public download channel; current Vizor docs and Keystone compatibility matrix", vizorAvailable, vizorFacts),
      android: platform("Android public download channel; current Vizor docs and Keystone compatibility matrix", vizorAvailable, vizorFacts),
      desktop: platform("macOS, Windows and Linux public downloads; current Vizor docs and Keystone matrix", vizorAvailable, vizorFacts),
    },
  },
  {
    walletName: "Cake Wallet", availability: scoped("Public iOS and Android downloads; the publisher states its desktop apps do not include Zcash", dec2026.yes([s.cake, s.cakeDesktop], "The publisher provides public iOS and Android downloads; its documentation states that the desktop apps do not include Zcash.")),
    platforms: {
      ios: platform("iOS App Store channel; current Zcash docs, 6.7.0 or later for NU8", cakeAvailable, cakeMobileFacts),
      android: platform("Android Play/APK channel; current Zcash docs, 6.7.0 or later for NU8", cakeAvailable, cakeMobileFacts),
      desktop: platform("macOS, Linux and Windows desktop apps; current Cake Wallet documentation", cakeDesktop, {
        shieldedSend: cakeDesktop, shieldedReceive: cakeDesktop, hardwareSigning: cakeDesktop,
        multichain: dec2026.yes([s.cake, s.cakeWindows], "The desktop apps are the multi-asset Cake Wallet; the Windows guide lists the coins that are not available there."),
      }),
    },
  },
  {
    walletName: "Edge", availability: scoped("iOS and Android public mobile apps", edgeAvailable),
    platforms: {
      ios: platform("iOS public app; platform-specific Zcash launch docs plus 2026 payment documentation; 4.53.2 or later for NU8", edgeAvailable, edgeFacts),
      android: platform("Android public app; platform-specific Zcash launch docs plus 2026 payment documentation; 4.53.2 or later for NU8", edgeAvailable, edgeFacts),
    },
  },
  {
    walletName: "Unstoppable Wallet", availability: scoped("Public iOS and Android store channels", dec2026.yes([s.unstoppableIos, s.unstoppableAndroid], "Both mobile stores publish the wallet and its Zcash feature description.")),
    platforms: {
      ios: platform("iOS App Store 0.54, listed 2026-12-19; current publisher description and release history", dec2026.yes([s.unstoppableIos], "Public iPhone release."), {
        shieldedSend: dec2026.yes([s.unstoppableIos, s.unstoppableIosReleases], "Publisher documentation confirms full shielded Zcash transactions."),
        shieldedReceive: dec2026.yes([s.unstoppableIosReleases], "Release notes document rotating shielded addresses and the Zcash Receive screen."),
        multichain: dec2026.yes([s.unstoppableIos], "Native wallets include BTC, XMR, ZEC and other chains."),
        securityAudit: unstoppableAudit,
      }),
      android: platform("Android Google Play listing updated 2026-12-18; releases include Ironwood and NU8 support", dec2026.yes([s.unstoppableAndroid, s.unstoppableAndroidReleases], "Public Android release."), {
        shieldedSend: dec2026.yes([s.unstoppableAndroid, s.unstoppableAndroidReleases], "The current publisher listing confirms full shielded transactions; release notes record Ironwood and NU8 support."),
        shieldedReceive: dec2026.yes([s.unstoppableAndroid], "The publisher describes full shielded Zcash wallet support on Android."),
        multichain: dec2026.yes([s.unstoppableAndroid], "Native wallets include BTC, XMR, ZEC and other chains."),
        securityAudit: unstoppableAudit,
      }),
    },
  },
  {
    walletName: "Zipher", availability: scoped("Mobile beta; separate CLI is alpha", zipherAvailable),
    platforms: {
      ios: platform("iOS 16.4+ TestFlight beta; mobile app scope only", zipherIosAvailable, zipherIosFacts),
      android: platform("Android 7.0+ mobile beta; public Google Play listing dated June 27, 2026", zipherAndroidAvailable, zipherAndroidFacts),
      desktop: platform("Desktop GUI not verified; separate CLI alpha is outside the mobile wallet scope", dec2026.unknown("The source distinguishes a headless CLI alpha from the mobile beta; a desktop GUI release was not verified.", [s.zipher, s.zipherRepo])),
      web: platform("Public web wallet release not verified", dec2026.unknown("The reviewed distribution page does not establish a usable web wallet.", [s.zipher])),
    },
  },
  {
    walletName: "zSTASH", availability: scoped("Announced desktop product; no public release", zstashUnavailable),
    platforms: { desktop: platform("Coming-soon desktop product; planned features are unverified", zstashUnavailable) },
  },
  {
    walletName: "Zapp", availability: scoped("Android public app and iOS public TestFlight beta", dec2026.yes([s.zapp], "Both distribution channels are linked by the publisher.")),
    platforms: {
      android: platform("Android Google Play public channel; current publisher documentation", dec2026.yes([s.zapp], "Public Android app download."), zappFacts),
      ios: platform("iOS public TestFlight beta; not an App Store stable release", dec2026.yes([s.zapp], "The publisher offers an iOS public beta."), zappFacts),
    },
  },
  {
    walletName: "Gem Wallet", availability: scoped("iOS and Android public mobile apps", gemAvailable),
    platforms: {
      ios: platform("iOS App Store channel; current Gem Zcash support documentation", gemAvailable, gemFacts),
      android: platform("Android Play/APK channel; current Gem Zcash support documentation", gemAvailable, gemFacts),
    },
  },
  {
    walletName: "Ownbit", availability: scoped("iOS and Android public mobile apps", ownbitAvailable),
    platforms: {
      ios: platform("iOS App Store listing 5.5.4, dated 2026-12-26; publisher's pages on Zcash, supported chains, hardware wallets and security reviews", ownbitAvailable, {
        ...ownbitFacts,
        hardwareSigning: dec2026.unknown("The publisher's Ledger, Trezor and OneKey support on iPhone names Bitcoin, EVM chains, TRON and Solana; Zcash is neither named nor excluded. Second-phone QR signing is documented and is not counted as dedicated hardware signing.", [s.ownbitHardware, s.ownbitZcash]),
      }),
      android: platform("Android Google Play listing io.ownbit.app 5.5.4, updated 2026-12-25; publisher's pages on Zcash, supported chains, hardware wallets and security reviews", ownbitAvailable, {
        ...ownbitFacts,
        hardwareSigning: dec2026.no([s.ownbitHardware], "The publisher states that the Android app does not support hardware wallets yet."),
      }),
    },
  },
  {
    walletName: "Keystone", availability: scoped("Keystone 3 Pro with public Cypherpunk firmware", keystoneAvailable),
    platforms: { hardware: platform("Keystone 3 Pro, Cypherpunk firmware 4.0.6 or later for NU8, with Zodl or Vizor as companion; Keystone's Nexus app on Multi-Coin firmware also lists ZEC and was not reviewed", keystoneAvailable, {
      shieldedSend: dec2026.yes([s.keystoneZodl, s.keystoneFirmware], "Current Cypherpunk firmware signs shielded ZEC through a compatible companion; release 4.0.6 adds NU8 support."),
      shieldedReceive: dec2026.yes([s.zodlReceive, s.keystoneMatrix], "Zodl exposes shielded receiving addresses belonging to the Keystone wallet."),
      hardwareSigning: dec2026.yes([s.keystoneZodl], "Zcash signing occurs on the offline Keystone device."),
      multichain: dec2026.yes([s.keystoneFirmware], "The same Cypherpunk firmware supports native BTC, ZEC and XMR; companion apps differ by chain."),
      securityAudit: { ...dec2026.yes([s.keystoneAudit], "Least Authority published a final audit of Keystone's Zcash signing integration in March 2025. The report covers named firmware and SDK revisions; it does not attest current Cypherpunk firmware or the Zodl/Vizor apps."), scope: "Keystone 3 Zcash firmware 1.8.2 and SDK Rust 0.0.45, iOS 0.8.5, Android 0.7.8; March 2025" },
    }) },
  },
  {
    walletName: "Ledger", availability: scoped(ledgerScope, ledgerAvailable),
    platforms: { hardware: platform(ledgerScope, ledgerAvailable, {
      shieldedSend: ledgerShielded, shieldedReceive: ledgerShielded,
      hardwareSigning: dec2026.yes([s.ledgerShielded, s.ledgerShieldedGuide, s.ledgerApp, s.ledgerDesktopNu8], "Private Zcash transactions are approved and signed on the Ledger device; the desktop app handles transaction computation."),
      multichain: dec2026.yes([s.ledgerAssets], "Ledger Wallet manages native BTC, ETH, SOL and other assets using a Ledger signer."),
      securityAudit: { ...dec2026.unknown("A ZecSec audit covers hhanh00's legacy zcash-ledger shielded app v1.0.1. It does not establish an independent review of the current Ledger Zcash account, firmware or companion software.", [s.ledgerLegacyAudit]), scope: "Current Ledger Zcash account; cited historical report covers a separate 2023 app v1.0.1" },
    }) },
  },
  {
    walletName: "Trezor", availability: scoped("Safe 3, Safe 5 and Safe 7 with Trezor Suite; current vendor listing", trezorAvailable),
    platforms: { hardware: platform("Trezor Safe 3/5/7 with Trezor Suite and supported multi-coin firmware; transparent Zcash", trezorAvailable, {
      shieldedSend: trezorShielded, shieldedReceive: trezorShielded,
      hardwareSigning: dec2026.yes([s.trezor], "Zcash transactions are confirmed on the Trezor device."),
      multichain: dec2026.yes([s.trezorAssets], "The supported-assets directory lists native coins across multiple chains; use compatible multi-coin firmware."),
    }) },
  },
];
