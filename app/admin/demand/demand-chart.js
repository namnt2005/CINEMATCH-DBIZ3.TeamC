// SC-39 bar chart (specs/010-m10-backoffice T068): one row per bar, the label and the value as text, the bar as SVG.
// Fills come from the token classes of demand.module.css (no colour literal, no inline style). The SVG is decorative
// (aria-hidden): the label and number beside it, and the Data table view, carry the figures (SC-39 §8).
import styles from './demand.module.css';

/** @param {{ bars: {key: string, label: string, value: number, pct: number, note?: string}[], tone?: 'navy'|'teal', label: string }} props */
export default function DemandChart({ bars, tone = 'navy', label }) {
  return (
    <ul className={styles.chart} aria-label={label}>
      {bars.map((bar) => (
        <li key={bar.key} className={styles.chartRow}>
          <span className={styles.chartLabel}>{bar.label}</span>
          <svg className={styles.track} viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <rect className={styles.trackBg} x="0" y="0" width="100" height="8" />
            <rect className={tone === 'teal' ? styles.barTeal : styles.bar} x="0" y="0" width={Math.max(0, Math.min(100, bar.pct))} height="8" />
          </svg>
          <span className={styles.chartValue}>
            {bar.value}{bar.note ? <span className={styles.chartNote}> {bar.note}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}
