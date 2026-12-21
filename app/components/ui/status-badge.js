// Status Badge — Figma "CINEMATCH / Light v4 / Status Badge" (19:2075): Status = Open | SurveyInProgress | Paused,
// matching location.availability (open / survey_in_progress / paused) of the M3 schema. Height 28, sans/bold/12.
import styles from './status-badge.module.css';
import { cx } from './cx.js';

/** @param {{ status: 'open'|'survey_in_progress'|'paused', label: string, className?: string }} props */
export default function StatusBadge({ status, label, className }) {
  return (
    <span className={cx(styles.badge, styles[status] || styles.paused, className)}>
      <span className={styles.dot} aria-hidden="true" />
      {label}
    </span>
  );
}
