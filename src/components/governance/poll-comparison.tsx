"use client";

import { useRef, type ReactNode, type Ref } from "react";
import { useSearchParams } from "next/navigation";
import {
  type ComparisonRound,
  comparisons,
  formatVotingWeight,
  formatVoteShare,
  questionResult,
} from "@/lib/governance/comparisons";
import styles from "./poll-comparison.module.css";

const publishedDate = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

// Keep the native picker (including its mobile sheet and keyboard behavior)
// over a wrapping label so a long question or panel name is always legible.
function Picker({
  selectRef,
  label,
  value,
  text,
  onChange,
  children,
}: {
  selectRef?: Ref<HTMLSelectElement>;
  label: string;
  value: string;
  text: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <span className={styles.picker}>
      <span aria-hidden="true">{text}</span>
      <i className={styles.chevron} aria-hidden="true" />
      <select
        ref={selectRef}
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </select>
    </span>
  );
}

function panelPair(
  round: ComparisonRound,
  params?: Pick<URLSearchParams, "get">,
) {
  const first =
    round.bodies.find((body) => body.id === params?.get("panel")) ??
    round.bodies.find((body) => body.id === "zcap") ??
    round.bodies.find((body) => body.unit === "votes") ??
    round.bodies[0];
  const otherBodies = round.bodies.filter((body) => body !== first);
  const second =
    otherBodies.find((body) => body.id === params?.get("compare")) ??
    otherBodies.find((body) => body.id === "coinholders") ??
    otherBodies.find((body) => body.unit === "ZEC") ??
    otherBodies[0];
  return [first, second] as const;
}

function showComparison(next: URLSearchParams) {
  window.history.replaceState(null, "", `?${next.toString()}#poll-comparison`);
}

export function PollComparison() {
  const firstPicker = useRef<HTMLSelectElement>(null);
  const params = useSearchParams();
  const exclude = params.get("basis") === "expressed";
  const namedRound = comparisons.rounds.find(
    (item) => item.id === params.get("round"),
  );
  // Older links selected a question before there was a round selector.
  const linkedRound = comparisons.rounds.find((item) =>
    item.questions.some((q) => q.id === params.get("question")),
  );
  const round = namedRound ?? linkedRound ?? comparisons.rounds[0];
  const questionId = params.get("question") ?? round.defaultQuestion;
  const question =
    round.questions.find((item) => item.id === questionId) ??
    round.questions[0];
  const bodies = panelPair(round, params);
  const defaultPair = panelPair(round);
  const customPair = bodies.some((body, index) => body !== defaultPair[index]);
  const results = bodies.map((body) => ({
    body,
    ...questionResult(question, body.id, exclude),
  }));
  const hasMiners = bodies.some((body) => body.unit === "blocks");
  const unitFor = (body: ComparisonRound["bodies"][number]) =>
    question.multipleSelections && body.unit === "votes" ? "selections" : body.unit;
  const visibleOptions = question.options
    .map((option, index) => ({ option, index }))
    .filter(({ index }) => results.some((result) => result.options[index].applicable));
  const hasBasisChoice = visibleOptions.some(
    ({ option }) => option.abstention || option.nonresponse,
  );
  const [left, right] = results;
  const aligned =
    left.leaders.length === 1 &&
    right.leaders.length === 1 &&
    left.leaders[0] === right.leaders[0];
  const sharedLeader = aligned
    ? question.options.find((option) => option.id === left.leaders[0])
    : undefined;
  const tied = results.filter((result) => result.leaders.length > 1);
  let comparison = "The panels have different leading options.";
  if (hasMiners)
    comparison = "Miner sentiment is measured in blocks. Each block could signal once per question.";
  else if (results.some((result) => result.leaders.length === 0))
    comparison = "A leading option could not be established for both panels.";
  else if (tied.length)
    comparison = `Tied for the lead in ${tied.map((result) => result.body.name).join(" and ")}.`;
  else if (sharedLeader)
    comparison = `“${sharedLeader.label}” leads in both panels.`;

  function resetPair() {
    const next = new URLSearchParams(window.location.search);
    next.delete("panel");
    next.delete("compare");
    firstPicker.current?.focus();
    showComparison(next);
  }

  function select(key: string, value: string) {
    const next = new URLSearchParams(window.location.search);
    if (key === "panel" || key === "compare") {
      // A second native change can arrive before Next renders the first one.
      const [first, second] = panelPair(round, next);
      next.set("panel", first.id);
      next.set("compare", second.id);
    }
    next.set(key, value);
    if (key === "round") {
      next.delete("question");
      next.delete("panel");
      next.delete("compare");
    }
    showComparison(next);
  }

  return (
    <section
      className={styles.panel}
      id="poll-comparison"
      aria-label="How the panels voted"
    >
      <div className={styles.hero}>
        <header className={styles.intro}>
          <div className={styles.round}>
            <Picker
              label="Published round"
              value={round.id}
              text={round.title}
              onChange={(value) => select("round", value)}
            >
              {comparisons.rounds.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </Picker>
          </div>
          <p className={styles.metadata}>
            Question {round.questions.indexOf(question) + 1} of{" "}
            {round.questions.length}
            <span aria-hidden="true"> · </span> Published{" "}
            <time dateTime={round.resultDate}>
              {publishedDate.format(new Date(round.resultDate))}
            </time>
          </p>
          <h2 aria-label={question.title} className={styles.question}>
            <Picker
              label="Question"
              value={question.id}
              text={question.title}
              onChange={(value) => select("question", value)}
            >
              {round.questions.map((item, index) => (
                <option key={item.id} value={item.id}>
                  Q{index + 1} · {item.title}
                </option>
              ))}
            </Picker>
          </h2>
        </header>
        <section className={styles.ballots} aria-labelledby="comparison-panels">
          <div className={styles.pairHeading}>
            <h3 id="comparison-panels">Choose two groups to compare</h3>
            {customPair && (
              <button type="button" onClick={resetPair} aria-label="Reset voting groups">
                Reset
              </button>
            )}
          </div>
          <div className={styles.pair}>
            <span className={styles.versus} aria-hidden="true">vs</span>
            {results.map((result, index) => {
              const choices = round.bodies.filter(
                (body) => body !== bodies[1 - index],
              );
              return (
                <div key={index} className={styles.series} data-series={index}>
                  <div className={styles.panelName}>
                    {choices.length > 1 ? (
                      <Picker
                        selectRef={index === 0 ? firstPicker : undefined}
                        label={index === 0 ? "First panel" : "Second panel"}
                        value={result.body.id}
                        text={result.body.name}
                        onChange={(value) =>
                          select(index === 0 ? "panel" : "compare", value)
                        }
                      >
                        {choices.map((body) => (
                          <option key={body.id} value={body.id}>
                            {body.name}
                          </option>
                        ))}
                      </Picker>
                    ) : (
                      <span>{result.body.name}</span>
                    )}
                  </div>
                  <p className={styles.amount}>
                    {formatVotingWeight(
                      result.denominator,
                      result.body.decimals,
                    )}
                    {result.denominator !== null && (
                      <>
                        {" "}
                        <small>{unitFor(result.body)}</small>
                      </>
                    )}
                  </p>
                </div>
              );
            })}
          </div>
          <details className={styles.roster} key={round.id}>
            <summary>All {round.bodies.length} voting groups</summary>
            <ul>
              {round.bodies.map((body) => (
                <li key={body.id}>
                  <a href={body.sourceUrl} target="_blank" rel="noreferrer">
                    {body.name}
                  </a>
                </li>
              ))}
            </ul>
            <a href={round.source.href} target="_blank" rel="noreferrer">
              {round.source.label} ↗
            </a>
          </details>
        </section>
      </div>
      <div className={styles.resultsHead}>
        <h3>Vote shares</h3>
        {hasBasisChoice && (
          <div className={styles.basis}>
            <Picker
              label="Percentage basis"
              value={exclude ? "expressed" : "recorded"}
              text={exclude ? "Expressed choices" : "All recorded"}
              onChange={(value) => select("basis", value)}
            >
              <option value="recorded">All recorded</option>
              <option value="expressed">Expressed choices</option>
            </Picker>
          </div>
        )}
        <p role="status">{comparison}</p>
      </div>
      <table
        className={styles.shares}
        role="table"
        aria-label={`Option shares for ${question.title}`}
        aria-describedby="comparison-basis"
      >
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">
              Option
            </th>
            {bodies.map((body, side) => (
              <th role="columnheader" scope="col" key={body.id} data-series={side}>
                <span className={styles.columnName}>{body.name}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {visibleOptions.map(
            ({ option, index }) =>
              results.some((result) => result.options[index].included) && (
                <tr role="row" key={option.id}>
                  <th role="rowheader" scope="row">
                    {option.label}
                  </th>
                  {results.map((result, side) => {
                    const value = result.options[index];
                    return (
                      <td role="cell" key={result.body.id} data-series={side}>
                        <span className={styles.mobileName} aria-hidden="true">
                          {result.body.name}
                        </span>
                        <strong>
                          {value.applicable ? formatVoteShare(
                            value.percent,
                            value.weight,
                            result.denominator,
                          ) : "Not tallied"}
                        </strong>
                        {value.percent !== null && (
                          <span className={styles.track} aria-hidden="true">
                            <i
                              style={{
                                width: `${value.percent}%`,
                                minWidth: value.weight !== "0" ? 1 : 0,
                              }}
                            />
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ),
          )}
        </tbody>
      </table>
      <p id="comparison-basis" className={styles.note}>
        {question.multipleSelections
          ? "Member percentages use all model selections. A member could select several models. Coinholder percentages use the ZEC cast on this question."
          : hasMiners && !exclude
            ? "Miner percentages use all eligible blocks, including explicit abstentions and blocks without an answer. Each other group uses its own recorded total."
            : exclude
              ? "Percentages use the expressed choices in each group. Abstentions and unanswered ballots or blocks are excluded."
              : "Percentages use each group’s recorded total for this question, including any tallied abstentions."}
      </p>
      <details className={styles.details}>
        <summary>
          Verify the numbers <span>Published tallies, rules &amp; sources</span>
        </summary>
        <div className={styles.evidence}>
          <table className={styles.raw}>
            <caption>
              {question.title} · all options
            </caption>
            <thead>
              <tr>
                <th scope="col">Option</th>
                {bodies.map((body) => (
                  <th scope="col" key={body.id}>
                    {body.name} · {unitFor(body)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleOptions.map(({ option, index }) => (
                <tr key={option.id}>
                  <th scope="row">{option.label}</th>
                  {results.map(({ body, options }) => (
                    <td key={body.id}>
                      {options[index].applicable
                        ? formatVotingWeight(options[index].weight, body.decimals)
                        : "Not tallied"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <div className={styles.sources}>
            {bodies.map((body) => (
              <section key={body.id} aria-label={body.name}>
                <h4>{body.name}</h4>
                <p>
                  {body.rule} {body.participation}
                </p>
                <a href={body.sourceUrl} target="_blank" rel="noreferrer">
                  Published results ↗
                </a>
                <a href={body.tallyUrl} target="_blank" rel="noreferrer">
                  Original tally ↗
                </a>
              </section>
            ))}
          </div>
        </div>
        <p>{round.note}</p>
        <p>
          Do not add weights across questions: the same voting weight may
          participate more than once. These shares do not represent all Zcash
          users. Matching choices or amounts do not identify voters or establish
          coordination.
        </p>
      </details>
    </section>
  );
}
