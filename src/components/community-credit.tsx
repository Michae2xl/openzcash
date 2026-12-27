import styles from "./community-credit.module.css";

const nu8Credit = {
  name: "iogyZ", role: "NU8 readiness links by",
  source: "https://github.com/Michae2xl/openzcash/pull/341",
} as const;

/** Credit the contribution to the interface, never the projects or evidence it displays. */
export const SCREEN_CREDITS = {
  "openzcash-treasury": { name: "OpenZcash", role: "Built by", production: "Community project" },
  "coinholder-results": { name: "Mark", role: "Design feedback by", production: "Built by OpenZcash" },
  "coinholder-verification": { name: "vaspholdings", role: "Page design by", production: "Built by OpenZcash" },
  "project-history": { name: "socrates1024", role: "Community contribution by", production: "Designed and built by OpenZcash" },
  governance: { ...nu8Credit, production: "Designed and built by OpenZcash" },
  "zcash-foundation": { name: "iogyZ", role: "Reports and filings tables by", production: "Designed and built by OpenZcash", source: "https://github.com/Michae2xl/openzcash/pull/374" },
  "wallet-finder": { additional: nu8Credit, name: "@Foreveranka", role: "Requirements informed by", production: "Designed and built by OpenZcash", source: "https://github.com/ZcashCommunityGrants/zcashcommunitygrants/issues/495" },
} as const;

type Screen = keyof typeof SCREEN_CREDITS;

export function CommunityCredit({ screen, compact = false }: { screen: Screen; compact?: boolean }) {
  const credit = SCREEN_CREDITS[screen];
  if (compact) return <a className={styles.byline} href="#community-credit">{credit.role} <strong>{credit.name}</strong></a>;
  return <footer id="community-credit" className={styles.credit} aria-label="Community contribution">
    <span>{credit.role}{" "}{"source" in credit ? <a href={credit.source} target="_blank" rel="noopener noreferrer"><strong>{credit.name}</strong></a> : <strong>{credit.name}</strong>}</span>
    <span className={styles.divider} aria-hidden="true">·</span>
    {"additional" in credit && <>
      <span>{credit.additional.role} <a href={credit.additional.source} target="_blank" rel="noopener noreferrer"><strong>{credit.additional.name}</strong></a></span>
      <span className={styles.divider} aria-hidden="true">·</span>
    </>}
    <span>{credit.production}</span>
  </footer>;
}
