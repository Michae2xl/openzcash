import {
  ANNUAL_REVIEWS,
  REPORTS_SOURCE,
  formatDay,
  latestQuarterly,
  quarterLabel,
  quarterRows,
} from "@/lib/zf/reports";
import styles from "./zf-reports.module.css";

/**
 * Every quarterly report the Zcash Foundation lists, one row per quarter from
 * the first to the latest, with the day it was published and links to its
 * post and PDF; then its annual reviews.
 */
export function ZfReports() {
  const rows = quarterRows();
  const latest = latestQuarterly();

  return (
    <section id="transparency-reports" aria-labelledby="transparency-reports-title" className={styles.section}>
      <h2 id="transparency-reports-title">Transparency reports</h2>
      <p className={styles.lede}>
        Every quarterly report the Foundation lists, newest first, with the day
        it was published. A quarter marked “not listed” has no report on
        zfnd.org. The quarterly reports are not audited.
      </p>

      <div className={styles.wrap}>
        <table className={styles.table}>
          <caption className="sr-only">Zcash Foundation quarterly reports</caption>
          <thead>
            <tr>
              <th scope="col">Quarter</th>
              <th scope="col">Published</th>
              <th scope="col" className={styles.r}>Report</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ year, quarter, report }) => {
              const label = quarterLabel({ year, quarter });
              const isLatest = report !== null && report === latest;
              return (
                <tr key={label} className={isLatest ? styles.latest : undefined}>
                  <th scope="row" className="tnum">{label}</th>
                  {report ? (
                    <>
                      <td className={`tnum ${styles.nowrap}`}>{formatDay(report.published)}</td>
                      <td className={`${styles.r} ${styles.links}`}>
                        <a href={report.post} target="_blank" rel="noreferrer" className={styles.link} aria-label={`${label} report, post on zfnd.org`}>
                          Post ↗
                        </a>
                        {report.pdf ? (
                          <a href={report.pdf} target="_blank" rel="noreferrer" className={styles.link} aria-label={`${label} report, PDF`}>
                            PDF ↗
                          </a>
                        ) : null}
                      </td>
                    </>
                  ) : (
                    <>
                      <td className={styles.dim}>Not listed</td>
                      <td className={`${styles.r} ${styles.dim}`} aria-hidden="true">–</td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h3 className={styles.subhead}>Annual reviews</h3>
      <div className={styles.wrap}>
        <table className={styles.table}>
          <caption className="sr-only">Zcash Foundation annual reviews</caption>
          <thead>
            <tr>
              <th scope="col">Review</th>
              <th scope="col" className={styles.r}>Year</th>
            </tr>
          </thead>
          <tbody>
            {ANNUAL_REVIEWS.map((r) => (
              <tr key={r.url}>
                <th scope="row" className={styles.title}>
                  <a href={r.url} target="_blank" rel="noreferrer" className={styles.link}>
                    {r.title}{"\u00a0"}↗
                  </a>
                </th>
                <td className={`${styles.r} tnum`}>{r.year}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className={styles.source}>
        Source: <a href={REPORTS_SOURCE.url} target="_blank" rel="noreferrer">{REPORTS_SOURCE.name}</a>,
        reviewed {formatDay(REPORTS_SOURCE.reviewed)}. Nothing from inside a report is repeated here.
      </p>
    </section>
  );
}
