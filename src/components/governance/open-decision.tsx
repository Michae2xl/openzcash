import Link from "next/link";
import {
  comparisons,
  formatVoteShare,
  questionResult,
  type ComparisonRound,
} from "@/lib/governance/comparisons";
import {
  NU71_RESULT,
  NU8,
  NU8_TIMELINE,
  POLL_STATUS_LABEL,
  pollStatus,
  stepStates,
  type OpenDecision,
} from "@/lib/governance/open-decisions";
import { ViewLink } from "./governance-views";
import timeline from "./views.module.css";
import styles from "./open-decision.module.css";

interface OpenDecisionViewProps {
  decision: OpenDecision;
  today: string;
  earlierPolls: number;
}

const shortDate = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** Short names for the ballot's questions, which the table lists in ballot order. */
const PROPOSALS: Partial<Record<string, string>> = {
  "wind-down": "Wind down ZCG",
  "future-fund": "Dev & Legal Defense lockbox",
  "adoption-pool": "Zcash Adoption Pool",
  "existing-funding": "Maintain ZCG funding",
  "20-second-blocks": "20-second block target",
};

function VotingResults({ round }: { round: ComparisonRound }) {
  const panels = round.bodies.filter((body) => body.unit === "votes");
  return (
    <section aria-labelledby="decision-results">
      <h3 id="decision-results">How the panels voted</h3>
      <table className={styles.votes} aria-labelledby="decision-results">
        <thead>
          <tr>
            <th scope="col">Proposal</th>
            <th scope="col">Coinholder support</th>
            <th scope="col">Panels in favor</th>
          </tr>
        </thead>
        <tbody>
          {round.questions.map((question) => {
            const result = questionResult(question, "coinholders", false);
            const support = result.options.find(
              (option) => option.id === "support",
            );
            const panelResults = panels.map((panel) =>
              questionResult(question, panel.id, false),
            );
            const complete =
              panels.length > 0 &&
              panelResults.every((panel) => panel.total !== null);
            const inFavor = panelResults.filter((panel) => {
              const votes = panel.options.find(
                (option) => option.id === "support",
              )?.weight;
              return (
                votes != null &&
                panel.total !== null &&
                2n * BigInt(votes) > BigInt(panel.total)
              );
            }).length;
            return (
              <tr key={question.id}>
                <th scope="row">
                  <Link
                    href={`/governance?view=polls&round=${round.id}&question=${question.id}#poll-comparison`}
                  >
                    {PROPOSALS[question.id] ?? question.title}
                    {"\u00a0"}
                    <span aria-hidden="true">→</span>
                  </Link>
                </th>
                <td>
                  {formatVoteShare(
                    support?.percent ?? null,
                    support?.weight ?? null,
                    result.denominator,
                  )}
                </td>
                <td>
                  {complete ? (
                    <>
                      {inFavor}{" "}
                      <span className={styles.denominator}>
                        of {panels.length}
                      </span>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className={styles.note}>
        Coinholder support is weighted by the ZEC cast on each question,
        including abstentions. {NU71_RESULT.accepted}
      </p>
      <details className={styles.details}>
        <summary>Panel split and miner signals</summary>
        <p>
          {NU71_RESULT.panelSplit} {NU71_RESULT.statusQuo}{" "}
          {NU71_RESULT.minerSignals}
        </p>
      </details>
    </section>
  );
}

export function OpenDecisionView({
  decision,
  today,
  earlierPolls,
}: OpenDecisionViewProps) {
  const status = pollStatus(decision, today);
  // The poll's own steps, then what followed the decision up to the activation.
  const steps = [...decision.steps, ...NU8_TIMELINE];
  const states = stepStates(steps, today.slice(0, 10)).map((state, index) =>
    status === "closed" && steps[index].from === decision.opens
      ? "done"
      : state,
  );
  const round = comparisons.rounds.find((item) => item.id === "2026-12-nu71");
  const resultDate = shortDate.format(new Date(NU71_RESULT.date));

  return (
    <article
      id="nu71"
      className={styles.brief}
      aria-labelledby="governance-open-decision"
    >
      <div className={styles.lead}>
        <header className={styles.intro}>
          <p className={styles.meta}>
            <span>NU7.1 result</span>
            <time dateTime={NU71_RESULT.date}>{resultDate}</time>
          </p>
          <h2 id="governance-open-decision">{decision.title}</h2>
          <p className={styles.status}>
            <i aria-hidden="true" />
            ZIP 1018 · NU8 · Mainnet block {NU8.mainnetBlock}
          </p>
          <p className={styles.summary}>{decision.note}</p>
          <p className={styles.summary}>{NU71_RESULT.implementation}</p>
          <a
            className={styles.action}
            href={NU71_RESULT.announcement.href}
            target="_blank"
            rel="noreferrer"
          >
            Read the organizers’ decision <span aria-hidden="true">↗</span>
          </a>
        </header>
        <section className={styles.funding} aria-labelledby="decision-funding">
          <h3 id="decision-funding">Block subsidy allocation</h3>
          <div className={styles.amount}>
            <strong>
              8<span>%</span>
            </strong>
            <span>of each block’s subsidy</span>
          </div>
          <div className={styles.scale} aria-hidden="true" />
          <dl className={styles.route}>
            <div>
              <dt>Under NU7</dt>
              <dd>Zcash Community Grants</dd>
            </div>
            <div>
              <dt>From NU8 · ZIP 1018</dt>
              <dd>Future Dev and Legal Defense Fund Lockbox</dd>
            </div>
          </dl>
          <dl className={styles.terms}>
            <div>
              <dt>Lockbox withdrawals</dt>
              <dd>None until a future ZIP</dd>
            </div>
            <div>
              <dt>ZCG removal to the NSM</dt>
              <dd>
                50,000 ZEC by{" "}
                <time dateTime={NU8.removalDue}>
                  {shortDate.format(new Date(NU8.removalDue))}
                </time>
              </dd>
            </div>
            <div>
              <dt>Coinholder-Controlled Fund</dt>
              <dd>12%, unchanged</dd>
            </div>
          </dl>
          <details className={styles.details}>
            <summary>Funding terms in the draft</summary>
            <p>
              The new lockbox receives 8% until the third halving.{" "}
              {NU71_RESULT.withdrawals} {NU71_RESULT.lockboxTerm}
            </p>
            <p>
              {NU71_RESULT.removal} {NU71_RESULT.removalMeans}{" "}
              <Link href="/nsm">
                NSM balance <span aria-hidden="true">→</span>
              </Link>
            </p>
            <p>{NU71_RESULT.owners}</p>
          </details>
        </section>
      </div>
      <div className={styles.evidence}>
        {round && <VotingResults round={round} />}
        <section className={styles.sources} aria-labelledby="decision-sources">
          <h3 id="decision-sources">Source documents</h3>
          <dl>
            {decision.pointers.map((group) => (
              <div key={group.label}>
                <dt>{group.label}</dt>
                <dd>
                  {group.links
                    .filter(
                      (link) => link.href !== NU71_RESULT.announcement.href,
                    )
                    .map((link) => (
                      <a
                        href={link.href}
                        key={link.href}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {link.label} <span aria-hidden="true">↗</span>
                      </a>
                    ))}
                </dd>
              </div>
            ))}
          </dl>
          <ViewLink view="polls">All {earlierPolls} poll records →</ViewLink>
        </section>
      </div>
      <section className={styles.history} aria-labelledby="decision-calendar">
        <div className={styles.historyHead}>
          <h3 id="decision-calendar">Decision timeline</h3>
          <p>
            {decision.window} <span>·</span> {POLL_STATUS_LABEL[status]}
          </p>
        </div>
        <ol
          className={timeline.calendar}
          aria-label="Poll and activation calendar"
        >
          {steps.map((step, index) => (
            <li
              key={`${step.from} ${step.label}`}
              className={timeline.calendarStep}
              data-state={states[index]}
              aria-current={states[index] === "now" ? "step" : undefined}
            >
              <time dateTime={step.from}>
                {step.when}
                {states[index] === "now" ? " · now" : ""}
              </time>
              {step.label}
            </li>
          ))}
        </ol>
      </section>
    </article>
  );
}
