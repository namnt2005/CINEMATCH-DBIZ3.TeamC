// Journey Step — Figma "CINEMATCH / Light v4 / Journey Step" (19:2081): 240 × 220, number serif/bold/36.
// The number is navy with a gold rule above it, as in the SC-01 frames: gold text on paper is 1.8:1 (below AA).
import styles from './journey-step.module.css';
import { cx } from './cx.js';

/** @param {{ number: string, title: string, body?: string, as?: 'div'|'li', className?: string }} props */
export default function JourneyStep({ number, title, body, as: Tag = 'div', className }) {
  return (
    <Tag className={cx(styles.step, className)}>
      <span className={styles.rule} aria-hidden="true" />
      <span className={styles.number}>{number}</span>
      <p className={styles.title}>{title}</p>
      {body ? <p className={styles.body}>{body}</p> : null}
    </Tag>
  );
}
