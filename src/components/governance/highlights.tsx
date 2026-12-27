"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { IconCoins, IconShield, IconVote } from "@/components/icons";
import { ACTIVE_CYCLE, Q4_ANNOUNCED_AT, Q4_ANNOUNCEMENT, cycleDateRange, cycleHref, cycleNote, cyclePhase, q4VotingOpen } from "@/lib/coinholder/cycles";
import { DECEMBER_ELECTION, electionDeadline } from "@/lib/governance/election";
import { NU8 } from "@/lib/governance/open-decisions";
import type { Election } from "@/lib/zcg/governance-repo";
import s from "./highlights.module.css";

type ElectionSummary = Pick<Election, "id" | "seats" | "votingCloses">;
const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
function deadline(iso: string) {
  const instant = new Date(iso);
  return `${date.format(instant)}, ${time.format(instant)} UTC`;
}

function cycleCard(now: number) {
  const c = ACTIVE_CYCLE;
  const phase = cyclePhase(c, now);
  const votingDates = cycleDateRange(c.voteOpen, c.voteClose);
  if (phase.passed === 3) return {
    label: "Voting closed", text: "The voting window has ended. Results require a published tally.",
    action: "Check results", href: cycleHref("results"),
  };
  if (q4VotingOpen(now)) return {
    label: phase.label, text: cycleNote(c, now),
    action: "Live shares", href: cycleHref("results"),
  };
  if (phase.step === 2) return {
    label: "Scheduled vote", text: `${date.format(new Date(c.voteOpen))} through ${deadline(c.voteClose)}. Check FPF for voting instructions.`,
    action: "FPF schedule", href: c.source,
  };
  if (phase.step === 1) return {
    label: "Review", text: `Review ends ${deadline(c.reviewClose)}. Voting runs ${votingDates}.`,
    action: "Review proposals", href: c.href,
  };
  return {
    label: phase.label, text: `Coinholder voting is scheduled for ${votingDates}.`,
    action: "Follow the round", href: "/coinholders",
  };
}

type ElectionProps = {
  election?: ElectionSummary;
  asOf: number;
};

function useVotingWindow({ election, asOf }: ElectionProps, includeCycle: boolean) {
  const [now, setNow] = useState(asOf);
  const closes = election?.votingCloses ? electionDeadline(election.votingCloses) : null;

  // Start with the server's instant for hydration. Wake at the next boundary,
  // including on a tab that was suspended across a deadline.
  useEffect(() => {
    if (!includeCycle && !closes) return;
    const boundaries = includeCycle ? [
      closes, ACTIVE_CYCLE.submissionsOpen, ACTIVE_CYCLE.submissionsClose,
      ACTIVE_CYCLE.reviewOpen, ACTIVE_CYCLE.reviewClose, ACTIVE_CYCLE.voteOpen, Q4_ANNOUNCED_AT, ACTIVE_CYCLE.voteClose,
    ] : [closes];
    let timer: number;
    function sync() {
      window.clearTimeout(timer);
      const instant = Date.now();
      setNow(instant);
      const delay = Math.min(...boundaries.flatMap(t => t && Date.parse(t) > instant ? [Date.parse(t) - instant] : []));
      if (Number.isFinite(delay)) timer = window.setTimeout(sync, Math.min(delay, 2_147_483_647));
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [closes, includeCycle]);

  return { now, closes, open: !closes || now < Date.parse(closes) };
}

export function ZcgElectionBanner({ election, asOf }: ElectionProps) {
  const { closes, open } = useVotingWindow({ election, asOf }, false);
  if (!election || !open) return null;
  return (
    <Link className={s.electionBanner} href="/zcg/committee#elections">
      <IconVote aria-hidden />
      <strong>ZCG election · Voting open</strong>
      <span>{election.seats} seats{closes && <> · Closes <time dateTime={closes}>{deadline(closes)}</time></>}</span>
      <span aria-hidden>→</span>
    </Link>
  );
}

export function Highlights({ election, asOf, surface = "governance" }: ElectionProps & {
  surface?: "news" | "governance";
}) {
  const { now, closes, open } = useVotingWindow({ election, asOf }, true);
  const cycle = cycleCard(now);
  const news = surface === "news";

  return (
    <section className={news ? `${s.highlights} ${s.news}` : s.highlights} aria-label="Network and voting highlights">
      <div className={s.cards}>
        <article className={s.feature}>
          <div className={s.tag}><IconShield aria-hidden />Network upgrade</div>
          <h2>NU8 · Bonsai</h2>
          <p><strong>Mainnet block {NU8.mainnetBlock}</strong><br />Active since <time dateTime={NU8.mainnetTime}>{deadline(NU8.mainnetTime)}</time></p>
          <Link href={news ? "/governance?view=now#nu8" : "/zcash-network"}>
            {news ? "What changes" : "Track the network"} <span aria-hidden>→</span>
          </Link>
        </article>
        {election && open && (
          <article>
            <div className={s.tag}><IconVote aria-hidden />ZCAP · Voting open</div>
            <h2>ZCG election</h2>
            <p>{closes && <>Closes <strong><time dateTime={closes}>{deadline(closes)}</time></strong>. </>}
              {election.id === DECEMBER_ELECTION.id
                ? <>Vote for {election.seats} seats via your SIV email invitation.</>
                : <>{election.seats} committee seats.</>}
            </p>
            <Link href="/zcg/committee#elections">Election details <span aria-hidden>→</span></Link>
          </article>
        )}
        <article>
          <div className={s.tag}><IconCoins aria-hidden />{ACTIVE_CYCLE.label} · {cycle.label}</div>
          <h2>Coinholder grants</h2>
          <p>{cycle.text}</p>
          <div className={s.links}>
            {cycle.href.startsWith("https:") ?
              <a href={cycle.href} target="_blank" rel="noreferrer">{cycle.action} <span aria-hidden>↗</span></a> :
              <Link href={cycle.href}>{cycle.action} <span aria-hidden>→</span></Link>}
            {q4VotingOpen(now) && <a href={Q4_ANNOUNCEMENT} target="_blank" rel="noreferrer">How to vote · FPF <span aria-hidden>↗</span></a>}
          </div>
        </article>
      </div>
    </section>
  );
}
