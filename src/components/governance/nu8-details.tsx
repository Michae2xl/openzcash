import Link from "next/link";
import { IconGlobe, IconTerminal, IconWallet } from "@/components/icons";
import { ReadinessTiming } from "./nu8-tip";
import { NU8 } from "@/lib/governance/open-decisions";
import { postQuantumPoll } from "@/lib/governance/post-quantum";
import { zipLink } from "@/lib/governance/upgrades";
import s from "./highlights.module.css";

export function Nu8Details() {
  return (
    <section id="nu8" className={s.details} aria-labelledby="nu8-heading">
      <h2 id="nu8-heading">What changes at NU8</h2>
      <p>{NU8.status} Node operators need NU8-compatible software to stay connected after activation.</p>
      <dl>
        <div>
          <dt>Bonsai</dt>
          <dd>{NU8.bonsai}</dd>
        </div>
        <div>
          <dt>Sapling</dt>
          <dd>New deposits stop. Existing funds can move within Sapling or leave the pool. Ironwood remains available.</dd>
        </div>
        <div>
          <dt>Transactions</dt>
          <dd>Version 7 makes fees explicit and supports voluntary NSM contributions. Versions 5 and 6 remain valid.</dd>
        </div>
      </dl>
      <div className={s.links}>
        <Link href="/governance?view=polls#post-quantum">Post-quantum poll · {postQuantumPoll.questions[0].percent} support for signatures →</Link>
        {[NU8.signature, zipLink(219), zipLink(248), NU8.deployment, NU8.testnet].map(link =>
          <a href={link.href} key={link.href} target="_blank" rel="noreferrer">{link.label} ↗</a>
        )}
      </div>
      <Nu8Readiness />
    </section>
  );
}

/** Points to live boards; per-wallet status is not copied here because it changes daily. */
function Nu8Readiness() {
  const { code, guide, forum, zebra, zakura } = NU8.readiness;
  const external = (link: { label: string; href: string }) =>
    <a href={link.href} target="_blank" rel="noreferrer">{link.label} ↗</a>;
  return (
    <section id="nu8-readiness" className={s.readiness} aria-labelledby="nu8-readiness-heading">
      <h3 id="nu8-readiness-heading">Wallet &amp; node readiness</h3>
      <p><ReadinessTiming /></p>
      <ul className={s.checks}>
        <li>
          <h4><IconWallet aria-hidden /> Wallets &amp; signers</h4>
          <p>Cryppit checks public code every three hours. A project can support NU8 in source
            before an update reaches your device. Confirm your app or firmware version with its publisher.</p>
          <div className={s.links}>{external(code)} {external(forum)}</div>
        </li>
        <li>
          <h4><IconGlobe aria-hidden /> Network upgrade</h4>
          <p>Starting at block {NU8.mainnetBlock}, transactions must use the NU8 branch ID{" "}
            <code>{NU8.branchId}</code>. CanIShield tracks the upgrade and reports send tests separately from code checks.</p>
          <div className={s.links}>{external(guide)}</div>
        </li>
        <li>
          <h4><IconTerminal aria-hidden /> Node operators</h4>
          <p>Check the release notes for explicit NU8 Mainnet support at block {NU8.mainnetBlock}.
            A Testnet release can stop working on Mainnet before that height.</p>
          <div className={s.links}>{external(zebra)} {external(zakura)}</div>
        </li>
      </ul>
    </section>
  );
}

/** Single-electorate vote. The comparison tool below is for multi-panel polls. */
export function PostQuantumResults() {
  return (
    <section className={s.poll} id="post-quantum" aria-labelledby="pq-heading">
      <p className={s.tag}>Dec 8, 2026 · Independent advisory poll</p>
      <h2 id="pq-heading">Post-quantum signatures and shielded pools</h2>
      <p>Coinholders signaled their preferences. The Ironwood question was conditional.
        ZIP 280 keeps Ironwood available at NU8.</p>
      <ol>
        {postQuantumPoll.questions.map(q => (
          <li key={q.topic}>
            <strong>{q.percent} <span>support</span></strong>
            <h3>{q.topic}</h3>
            <details>
              <summary>{q.total.toLocaleString("en-US")} ZEC voted</summary>
              <dl>
                {(["support", "oppose", "abstain"] as const).map(option =>
                  <div key={option}><dt>{option}</dt><dd>{q[option].toLocaleString("en-US")} ZEC</dd></div>
                )}
              </dl>
            </details>
          </li>
        ))}
      </ol>
      <p>Each percentage includes abstentions. The same ZEC could vote on all three questions.</p>
      <div className={s.links}>
        <a href={postQuantumPoll.results} target="_blank" rel="noreferrer">Results ↗</a>
        <a href={postQuantumPoll.summary} target="_blank" rel="noreferrer">Valar tally ↗</a>
        <a href={postQuantumPoll.position} target="_blank" rel="noreferrer">ZODL’s position ↗</a>
        <a href={NU8.deployment.href} target="_blank" rel="noreferrer">ZIP 280 ↗</a>
      </div>
    </section>
  );
}
