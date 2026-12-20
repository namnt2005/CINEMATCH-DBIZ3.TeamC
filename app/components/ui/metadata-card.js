// Metadata Card — Figma "CINEMATCH / Light v4 / Metadata Card" (19:2077): 400 wide, padding 24, gap 12;
// Data = Missing | Available. "Missing" is derived: every value is empty.
import styles from './metadata-card.module.css';
import { cx } from './cx.js';

/**
 * @param {{ title: string, rows: {label: string, value?: React.ReactNode}[], verification?: React.ReactNode,
 *           missingText: string, emptyValue?: string, headingLevel?: 2|3|4, className?: string }} props
 * missingText: shown when no row has a value. emptyValue: shown for one empty row (for example "—").
 */
export default function MetadataCard({ title, rows = [], verification, missingText, emptyValue = '—', headingLevel = 2, className }) {
  const Heading = `h${headingLevel}`;
  const isEmpty = (v) => v === null || v === undefined || v === '';
  const missing = rows.every((r) => isEmpty(r.value));
  return (
    <section className={cx(styles.card, missing && styles.missing, className)}>
      <Heading className={styles.title}>{title}</Heading>
      {verification ? <div>{verification}</div> : null}
      {missing ? (
        <p className={styles.missingText}>{missingText}</p>
      ) : (
        <dl className={styles.rows}>
          {rows.map((r) => (
            <div key={r.label} className={styles.row}>
              <dt className={styles.label}>{r.label}</dt>
              <dd className={cx(styles.value, isEmpty(r.value) && styles.empty)}>{isEmpty(r.value) ? emptyValue : r.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
