// Badge — a general status label (partner requests, consultations, documents …), beyond the three location states.
// Not a Figma library set: proposed in integration-plan.md §2.2, built on the Status Badge tokens.
import styles from './badge.module.css';
import { cx } from './cx.js';

/** @param {{ tone?: 'neutral'|'success'|'warning'|'danger'|'info', label: string, className?: string }} props */
export default function Badge({ tone = 'neutral', label, className }) {
  return <span className={cx(styles.badge, styles[tone], className)}>{label}</span>;
}
