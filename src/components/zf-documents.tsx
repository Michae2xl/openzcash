import {
  DOCUMENTS_SOURCE,
  GOVERNING_DOCUMENTS,
  PLANS,
  POLICIES,
  annualFilings,
  formatDay,
  yearSpan,
  type DocLink,
} from "@/lib/zf/documents";
import styles from "./zf-documents.module.css";

function NotListed() {
  return (
    <span className={styles.dim} title="No document listed by the Foundation">
      <span aria-hidden="true">–</span>
      <span className="sr-only">not listed</span>
    </span>
  );
}

function DocTable({ caption, rows, first }: { caption: string; rows: DocLink[]; first: string }) {
  const dated = rows.some((r) => r.when);
  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{first}</th>
            {dated ? <th scope="col" className={styles.r}>Year</th> : null}
            <th scope="col" className={styles.r}>Format</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => (
            <tr key={d.url}>
              <th scope="row" className={styles.title}>
                <a href={d.url} target="_blank" rel="noreferrer" className={styles.link}>
                  {d.title}{"\u00a0"}↗
                </a>
              </th>
              {dated ? <td className={`${styles.r} tnum`}>{d.when ?? ""}</td> : null}
              <td className={`${styles.r} ${styles.dim}`}>{d.pdf ? "PDF" : "Page"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * The Foundation's annual filings (Form 990 and audited statements), its
 * plans, and its governing documents and policies, each linked to its own file.
 */
export function ZfDocuments() {
  const filings = annualFilings();
  const audits = filings.filter((f) => f.audit).map((f) => f.year);
  const forms = filings.filter((f) => f.form990).map((f) => f.year);

  return (
    <>
      <section id="annual-filings" aria-labelledby="annual-filings-title" className={styles.section}>
        <h2 id="annual-filings-title">Annual filings</h2>
        <p className={styles.lede}>
          The Foundation’s public Form 990 for each fiscal year ({yearSpan(forms)}) and its
          audited financial statements ({yearSpan(audits)}), side by side.
        </p>
        <div className={styles.wrap}>
          <table className={styles.table}>
            <caption className="sr-only">Form 990 and audited financial statements by fiscal year</caption>
            <thead>
              <tr>
                <th scope="col">Fiscal year</th>
                <th scope="col" className={styles.r}>Form 990</th>
                <th scope="col" className={styles.r}>Audited statements</th>
              </tr>
            </thead>
            <tbody>
              {filings.map((f) => (
                <tr key={f.year}>
                  <th scope="row" className="tnum">{f.year}</th>
                  <td className={styles.r}>
                    {f.form990 ? (
                      <a href={f.form990} target="_blank" rel="noreferrer" className={styles.link} aria-label={`Form 990, ${f.year}, PDF`}>
                        PDF ↗
                      </a>
                    ) : (
                      <NotListed />
                    )}
                  </td>
                  <td className={styles.r}>
                    {f.audit ? (
                      <a href={f.audit} target="_blank" rel="noreferrer" className={styles.link} aria-label={`Audited financial statements, ${f.year}, PDF`}>
                        PDF ↗
                      </a>
                    ) : (
                      <NotListed />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="plans" aria-labelledby="plans-title" className={styles.section}>
        <h2 id="plans-title">Plans</h2>
        <p className={styles.lede}>What the Foundation said it would do, year by year.</p>
        <DocTable caption="Zcash Foundation plans" rows={PLANS} first="Plan" />
      </section>

      <section id="governing-documents" aria-labelledby="governing-documents-title" className={styles.section}>
        <h2 id="governing-documents-title">Governing documents and policies</h2>
        <p className={styles.lede}>
          How the Foundation is constituted, the Dev Fund ZIP it is named in, and the rules it
          works under, including the Zcash trademark it holds.
        </p>
        <DocTable caption="Zcash Foundation governing documents" rows={GOVERNING_DOCUMENTS} first="Document" />
        <h3 className={styles.subhead}>Policies and agreements</h3>
        <DocTable caption="Zcash Foundation policies and agreements" rows={POLICIES} first="Policy or agreement" />
        <p className={styles.source}>
          Source: <a href={DOCUMENTS_SOURCE.url} target="_blank" rel="noreferrer">{DOCUMENTS_SOURCE.name}</a>,
          reviewed {formatDay(DOCUMENTS_SOURCE.reviewed)}. Nothing from inside a document is repeated here.
        </p>
      </section>
    </>
  );
}
