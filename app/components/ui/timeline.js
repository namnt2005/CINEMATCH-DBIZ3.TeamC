// Timeline with milestones (SC-29). Dates are passed formatted for the reader's language, with an ISO value for
// <time>; the state wording comes from stateLabels.
import styles from './timeline.module.css';
import { cx } from './cx.js';

/**
 * @param {{ items: {id?: string, date: string, dateTime?: string, label: string, note?: string,
 *                   state: 'done'|'current'|'upcoming'|'late'}[], label: string,
 *           stateLabels: {done: string, current: string, upcoming: string, late: string}, className?: string }} props
 */
export default function Timeline({ items, label, stateLabels, className }) {
  return (
    <ol aria-label={label} className={cx(styles.timeline, className)}>
      {items.map((item) => (
        <li key={item.id || item.label} className={cx(styles.item, styles[item.state])} aria-current={item.state === 'current' ? 'step' : undefined}>
          <span className={styles.dot} aria-hidden="true" />
          <div className={styles.body}>
            <time className={styles.date} dateTime={item.dateTime}>{item.date}</time>
            <p className={styles.label}>{item.label}</p>
            <p className={styles.state}>{stateLabels[item.state]}</p>
            {item.note ? <p className={styles.note}>{item.note}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
