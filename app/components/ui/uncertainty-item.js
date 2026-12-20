// Uncertainty Item — Figma "CINEMATCH / Light v4 / Uncertainty Item" (19:2080): Availability = Live (sage) | Soon (paper).
// Only a live item links to its feature (entryLabel + href); a soon item states soonLabel.
import styles from './uncertainty-item.module.css';
import { cx } from './cx.js';
import Icon from './icons.js';

/**
 * @param {{ number: string, question: string, availability: 'live'|'soon', entryLabel?: string, href?: string,
 *           soonLabel?: string, as?: 'div'|'li', className?: string }} props
 */
export default function UncertaintyItem({ number, question, availability, entryLabel, href, soonLabel, as: Tag = 'div', className }) {
  const live = availability === 'live' && href;
  return (
    <Tag className={cx(styles.item, live ? styles.live : styles.soon, className)}>
      <span className={styles.number} aria-hidden="true">{number}</span>
      <div className={styles.body}>
        <p className={styles.question}>{question}</p>
        {live ? (
          <a href={href} className={styles.entry}>{entryLabel}<Icon name="arrow" size="small" /></a>
        ) : (
          <p className={styles.soonText}>{soonLabel}</p>
        )}
      </div>
    </Tag>
  );
}
