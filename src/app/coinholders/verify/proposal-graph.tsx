import { formatZec, QUORUM_ZEC } from "@/lib/coinholder/derive";
import { proposalDecision } from "@/lib/coinholder/proposal-decision";
import { formatShare } from "@/lib/coinholder/verify-view";
import styles from "./proposal-detail.module.css";
import { segmentLabelY } from "./proposal-graph-layout";

type Decision = NonNullable<ReturnType<typeof proposalDecision>>;

/** Only geometry is rounded for display. The verifier supplies every result. */
export function ProposalGraph({ data, digits }: { data: Decision; digits: number }) {
  // Each ballot unit is 0.125 ZEC. Halving the directional vote may add a fourth decimal.
  const formatter = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: Math.max(2, digits + 1) });
  const display = (value: number) => formatter.format(value);
  const accept = data.options.find(option => option.key === "approve")!;
  const abstain = data.options.find(option => option.key === "abstain");
  const rejects = data.options.some(option => option.key === "rejectLower") ? "Rejects" : data.options.find(option => option.key === "reject")?.label ?? "Reject";
  const withoutMet = data.directional >= QUORUM_ZEC;
  const floor = 650, height = 560, x = 300, width = 206, calloutWidth = 246;
  const y = (position: number) => floor - height * position;
  const directionalY = y(data.directional / data.scaleMax);
  const top = y(data.total / data.scaleMax);
  const markers = [
    { key: "majority", line: y(data.majorityPosition), met: data.majorityMet },
    { key: "quorum", line: y(data.quorumPosition), met: data.quorumMet },
  ].sort((a, b) => a.line - b.line);
  const referenceLines = markers.filter(marker => marker.key !== "majority" || data.directional > 0).map(marker => marker.line);
  const firstTop = Math.max(104, Math.min(markers[0].line - 58, floor - 248));
  const secondTop = Math.min(floor - 116, Math.max(firstTop + 132, markers[1].line - 58));
  const directionalTextY = Math.max(285, Math.min(floor - 105, (directionalY + floor) / 2 - 30));
  const abstainTextY = Math.max(108, Math.min(directionalTextY - 136, (top + directionalY) / 2 - 30));

  // A centered hairline can cover at most 10% of either adjacent option per
  // edge. A zero-value option contributes neither a segment nor a second line.
  const segments = data.options.filter((option) => option.size > 0);
  function dividers(left: number, right: number, bottom: number, barHeight: number) {
    return segments.slice(1).map((option, index) => {
      const boundary = bottom - barHeight * option.start;
      const stroke = Math.min(1.5, barHeight * Math.min(option.size, segments[index].size) * .2);
      return <line key={option.key} x1={left} x2={right} y1={boundary} y2={boundary}
        strokeWidth={stroke} className={styles.segmentDivider} aria-hidden />;
    });
  }

  // Short, single-line labels fit inside the SVG callouts. Longer descriptions
  // stay in the surrounding HTML, where they can reflow with the reader's font.
  function notes(kind: string) {
    return kind === "majority"
      ? ["Majority cutoff (50%)", `${display(data.majorityCutoff)} ZEC`, "Half the directional vote", `${accept.label} ${display(accept.value)} ZEC`, data.majorityMet ? "Majority met" : "Majority not met"]
      : ["Participation threshold", "420,000 ZEC", data.quorumMet ? "Minimum met" : "Minimum not met", `${abstain ? "With Abstain" : "All votes"} ${display(data.total)}`, abstain ? `Without Abstain ${display(data.directional)}` : "All options count"];
  }

  return <figure className={styles.graph}>
    <svg className={styles.wideGraph} viewBox="0 0 810 690" role="img" aria-labelledby="decision-graph-title decision-graph-desc">
      <title id="decision-graph-title">Vote volume and decision thresholds</title>
      <desc id="decision-graph-desc">{`All options stacked to scale from zero. Dotted dark line: 420,000 ZEC participation minimum. Dashed white line: half the directional vote, which ${accept.label} must exceed. Callouts explain each test. Exact values appear in the tables.`}</desc>
      <text x={x + width / 2} y={33} textAnchor="middle" className={styles.graphMuted}>All votes</text>
      <text x={x + width / 2} y={58} textAnchor="middle" className={styles.graphTotal}>{display(data.total)} ZEC</text>
      <line x1={x - 5} x2={x - 5} y1={90} y2={floor} className={styles.axis} />
      {data.options.map(option => {
        const labelY = segmentLabelY(y(option.start + option.size), y(option.start), referenceLines);
        return <g key={option.key}>
          <rect x={x} y={y(option.start + option.size)} width={width} height={height * option.size} className={styles[option.key]}>
            <title>{`${option.label}: ${formatZec(option.value, digits)} ZEC`}</title>
          </rect>
          {labelY !== null && <text x={x + width / 2} y={labelY} textAnchor="middle" className={styles.segmentLabel} data-option={option.key}>{display(option.value)} ZEC · {formatShare(option.share!)}</text>}
        </g>;
      })}
      {dividers(x, x + width, floor, height)}
      <text x={x - 12} y={floor + 5} textAnchor="end" className={styles.axisLabel}>0</text>
      <line x1={x} x2={x + width} y1={floor} y2={floor} className={styles.axis} />
      {markers.map((marker, index) => {
        const boxY = index ? secondTop : firstTop;
        const lines = notes(marker.key);
        return <g key={marker.key}>
          <path d={`M${calloutWidth} ${boxY + 58} H258 L280 ${marker.line} H${x}`} className={styles.connector} />
          <rect x={0} y={boxY} width={calloutWidth} height={116} rx={8} className={styles.calloutBox} data-met={marker.met} />
          {lines.map((line, i) => <text key={i} x={12} y={boxY + 22 + i * 19} className={i < 2 ? styles.calloutHeading : styles.calloutText} data-met={marker.met}>{line}</text>)}
        </g>;
      })}
      <line x1={x} x2={x + width} y1={y(data.quorumPosition)} y2={y(data.quorumPosition)} className={styles.quorumHalo} />
      <line x1={x} x2={x + width} y1={y(data.quorumPosition)} y2={y(data.quorumPosition)} className={styles.quorumLine} />
      {data.directional > 0 && <>
        <line x1={x} x2={x + width} y1={y(data.majorityPosition)} y2={y(data.majorityPosition)} className={styles.majorityHalo} />
        <line x1={x} x2={x + width} y1={y(data.majorityPosition)} y2={y(data.majorityPosition)} className={styles.majorityLine} />
      </>}
      {abstain && abstain.value > 0 && <>
        <path d={`M516 ${top} h5 q5 0 5 5 V${Math.max(top + 5, directionalY - 5)} q0 5 -5 5 h-5`} className={styles.abstainBracket} />
        <text x={545} y={abstainTextY} className={styles.annotationTitle}>Abstain</text>
        <text x={545} y={abstainTextY + 22} className={styles.annotation}>{display(abstain.value)} ZEC ({formatShare(abstain.share!)})</text>
        <text x={545} y={abstainTextY + 44} className={styles.annotation}>Excluded from the majority.</text>
        <text x={545} y={abstainTextY + 64} className={styles.annotation}>Counts toward participation</text>
        <text x={545} y={abstainTextY + 84} className={styles.annotation}>under FPF’s current rule.</text>
      </>}
      {data.directional > 0 && <path d={`M516 ${directionalY} h5 q5 0 5 5 V${floor - 5} q0 5 -5 5 h-5`} className={styles.directionalBracket} />}
      <text x={545} y={directionalTextY} className={styles.annotationTitle} data-accent="true">Directional vote</text>
      <text x={545} y={directionalTextY + 22} className={styles.annotation}>{accept.label} + {rejects}</text>
      <text x={545} y={directionalTextY + 44} className={styles.annotation}>{display(data.directional)} ZEC ({data.total ? formatShare(data.directional / data.total) : "—"})</text>
      <text x={545} y={directionalTextY + 66} className={styles.annotation}>Used for the majority test.</text>
    </svg>

    <div className={styles.mobileGraph}>
      <p className={styles.mobileTotal}><span>All votes</span><strong>{display(data.total)} ZEC</strong></p>
      <div className={styles.compactPlot}>
        <svg viewBox="0 0 190 340" role="img" aria-labelledby="mobile-graph-title mobile-graph-desc">
          <title id="mobile-graph-title">Full vote volume, with participation and majority lines</title>
          <desc id="mobile-graph-desc">A proportional stack from zero. The callouts below explain the participation and majority lines. Exact amounts for every option follow in the tally table.</desc>
          {data.options.map(option => <rect key={option.key} x={40} width={142} y={312 - 290 * (option.start + option.size)} height={290 * option.size} className={styles[option.key]} />)}
          {dividers(40, 182, 312, 290)}
          <line x1={40} x2={182} y1={312 - 290 * data.quorumPosition} y2={312 - 290 * data.quorumPosition} className={styles.quorumHalo} />
          <line x1={40} x2={182} y1={312 - 290 * data.quorumPosition} y2={312 - 290 * data.quorumPosition} className={styles.quorumLine} />
          {data.directional > 0 && <>
            <line x1={40} x2={182} y1={312 - 290 * data.majorityPosition} y2={312 - 290 * data.majorityPosition} className={styles.majorityHalo} />
            <line x1={40} x2={182} y1={312 - 290 * data.majorityPosition} y2={312 - 290 * data.majorityPosition} className={styles.majorityLine} />
          </>}
          <text x={30} y={316} textAnchor="end" className={styles.axisLabel}>0</text>
        </svg>
        <div className={styles.compactLabels}>
          {abstain && abstain.value > 0 && <div>
            <strong>Abstain</strong>
            <span>{display(abstain.value)} ZEC</span>
            <span>{formatShare(abstain.share!)} of all votes</span>
          </div>}
          <div>
            <strong>Directional vote</strong>
            <span>{display(data.directional)} ZEC</span>
            <span>{accept.label} + {rejects}</span>
            {abstain && <span>Abstain excluded</span>}
          </div>
        </div>
      </div>
      <div className={styles.mobileTests}>
        <div><strong><i className={styles.majorityKey} />Majority cutoff (50%)</strong><b>{display(data.majorityCutoff)} ZEC</b><span>{accept.label} must exceed this value. {data.majorityMet ? "Met." : "Not met."}</span></div>
        <div><strong><i className={styles.quorumKey} />Participation threshold</strong><b>420,000 ZEC</b><span>{data.quorumMet ? "Met" : "Not met"}{abstain ? " with Abstain" : ""} under FPF’s current rule.{abstain ? ` ${withoutMet ? "Also met" : "Not met"} without Abstain.` : ""}</span></div>
      </div>
    </div>
    <figcaption>Voting power in ZEC, not a count of people. Chart labels are rounded to 2 decimals; tables retain source precision.</figcaption>
  </figure>;
}
