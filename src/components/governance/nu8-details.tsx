import Link from "next/link";
import { IconGlobe, IconSwap, IconTerminal, IconWallet } from "@/components/icons";
import { NU8 } from "@/lib/governance/open-decisions";
import { postQuantumPoll } from "@/lib/governance/post-quantum";
import { blockLink, zipLink } from "@/lib/governance/upgrades";
import s from "./highlights.module.css";

const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const fullDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const pollShare = (topic: RegExp) => postQuantumPoll.questions.find(q => topic.test(q.topic))?.percent;
const pollZec = Math.max(...postQuantumPoll.questions.map(q => q.total));

export function Nu8Details() {
  return (
    <section id="nu8" className={s.details} aria-labelledby="nu8-heading">
      <h2 id="nu8-heading">What changed at NU8</h2>
      <p>{NU8.status} Node operators need NU8-compatible software to stay connected.</p>
      <dl>
        <div>
          <dt>Bonsai</dt>
          <dd>{NU8.bonsai}</dd>
        </div>
        <div>
          <dt>Sapling</dt>
          <dd>{NU8.sapling}</dd>
        </div>
        <div>
          <dt>Transactions</dt>
          <dd>{NU8.transactions}</dd>
        </div>
      </dl>
      <p className={s.context}>
        An independent, advisory coinholder poll closed {day.format(new Date(postQuantumPoll.closesAt))}.
        {" "}Of about {(pollZec / 1e6).toFixed(2)}M ZEC, {pollShare(/signatures/i)} supported the signatures
        and {pollShare(/Sapling/)} the Sapling rule.{" "}
        <Link href="/governance?view=polls#post-quantum">Poll results <span aria-hidden>→</span></Link>
      </p>
      <div className={s.links}>
        {[NU8.signature, zipLink(273), zipLink(219), zipLink(248), zipLink(2002), zipLink(233),
          NU8.deployment, blockLink(NU8.height), NU8.testnet].map(link =>
          <a href={link.href} key={link.href} target="_blank" rel="noreferrer">{link.label} ↗</a>
        )}
      </div>
      <Nu8Readiness />
    </section>
  );
}

/** Points to live boards; per-wallet status is not copied here because it changes daily. */
function Nu8Readiness() {
  const { code, guide, forum, zebra, zakura, sapling, zebraNotes, zakuraNotes } = NU8.readiness;
  const { nodes } = NU8;
  const lastBlock = (line: (typeof nodes.lines)[number]) =>
    `${line.name} through ${line.lastBlock.toLocaleString("en-US")} (about ${fullDay.format(new Date(line.lastBlockDate))})`;
  const external = (link: { label: string; href: string }) =>
    <a href={link.href} target="_blank" rel="noreferrer">{link.label} ↗</a>;
  return (
    <section id="nu8-readiness" className={s.readiness} aria-labelledby="nu8-readiness-heading">
      <h3 id="nu8-readiness-heading">Wallet &amp; node readiness</h3>
      <p>NU8 is active on Mainnet. Check your installed version before sending ZEC.</p>
      <ul className={s.checks}>
        <li>
          <h4><IconWallet aria-hidden /> Wallets &amp; signers</h4>
          <p>Cryppit checks public code every three hours. A project can support NU8 in source
            before an update reaches your device. Confirm your app or firmware version with its publisher.</p>
          <div className={s.links}>{external(code)} {external(forum)}</div>
        </li>
        <li>
          <h4><IconGlobe aria-hidden /> Network upgrade</h4>
          <p>Since block {NU8.mainnetBlock}, transactions must use the NU8 branch ID{" "}
            <code>{NU8.branchId}</code>. CanIShield tracks the upgrade and reports send tests separately from code checks.</p>
          <div className={s.links}>{external(guide)}</div>
        </li>
        <li>
          <h4><IconTerminal aria-hidden /> Node operators</h4>
          <p>Peers need protocol version {nodes.protocolVersion} or later. Zakura {nodes.zakura.first} and
            Zebra {nodes.zebra.first} are the first releases that follow NU8. Each release line stops at a
            set block: {nodes.lines.map(lastBlock).join(", ")}.</p>
          <div className={s.links}>{external(zebra)} {external(zakura)}</div>
        </li>
        <li>
          <h4><IconSwap aria-hidden /> Mining pools &amp; exchanges</h4>
          <p>Block templates carry a version 7 coinbase and cannot pay a Sapling address.
            A withdrawal to a <code>zs</code> address from outside Sapling is rejected.</p>
          <div className={s.links}>{external(sapling)} {external(zebraNotes)} {external(zakuraNotes)}</div>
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
