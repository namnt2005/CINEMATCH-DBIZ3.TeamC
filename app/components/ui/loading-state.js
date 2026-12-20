// Loading state (SC-09, SC-14, SC-16 Loading): grey lines plus a label read by screen readers.
import styles from './states.module.css';
import { cx } from './cx.js';

/** @param {{ label: string, lines?: number, className?: string }} props */
export default function LoadingState({ label, lines = 3, className }) {
  return (
    <div role="status" aria-live="polite" className={cx(styles.loading, className)}>
      <span className="visually-hidden">{label}</span>
      {Array.from({ length: lines }, (_, i) => <span key={i} className={styles.line} aria-hidden="true" />)}
    </div>
  );
}
