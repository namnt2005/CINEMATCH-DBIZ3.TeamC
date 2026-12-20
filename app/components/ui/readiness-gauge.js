// Readiness gauge of M0 (SC-12): one of the five indicators or the total. value null = not calculated yet (D5);
// the page passes the formatted value and the "not calculated" wording.
import styles from './readiness-gauge.module.css';
import { cx } from './cx.js';
import Icon from './icons.js';

/**
 * @param {{ label: string, value: number|null, valueText?: string, notCalculatedText: string, nextStep?: string,
 *           href?: string, hrefLabel?: string, tone?: 'auto'|'neutral', className?: string }} props
 * tone auto: below 40 danger, below 75 warning, otherwise success (CẦN XÁC NHẬN with the M0 owner).
 */
export default function ReadinessGauge({ label, value, valueText, notCalculatedText, nextStep, href, hrefLabel, tone = 'auto', className }) {
  const known = typeof value === 'number' && Number.isFinite(value);
  const pct = known ? Math.max(0, Math.min(100, value)) : 0;
  const level = !known || tone === 'neutral' ? 'neutral' : pct < 40 ? 'low' : pct < 75 ? 'mid' : 'high';
  return (
    <div className={cx(styles.gauge, styles[level], className)}>
      <div className={styles.head}>
        <span className={styles.label}>{label}</span>
        <span className={styles.value}>{known ? (valueText ?? `${pct}%`) : notCalculatedText}</span>
      </div>
      <div
        className={styles.track}
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={known ? pct : undefined}
        aria-valuetext={known ? (valueText ?? `${pct}%`) : notCalculatedText}
      >
        <span className={styles.fill} style={{ '--gauge': `${pct}%` }} />
      </div>
      {nextStep ? <p className={styles.next}>{nextStep}</p> : null}
      {href && hrefLabel ? <a href={href} className={styles.link}>{hrefLabel}<Icon name="arrow" size="small" /></a> : null}
    </div>
  );
}
