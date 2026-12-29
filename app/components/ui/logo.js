// Logo — Figma "CINEMATCH / Light v4 / Logo" (19:2071): Layout = Full | Mark | FullInverse | MarkInverse.
// The mark is public/brand/cinematch-mark.svg drawn inline, so its colours come from the tokens.
import styles from './logo.module.css';
import { cx } from './cx.js';

function Mark() {
  return (
    <svg viewBox="0 0 48 48" className={styles.mark} aria-hidden="true" focusable="false">
      <rect className={styles.frame} x="7" y="8" width="34" height="34" rx="3" />
      <path className={styles.rail} d="M13 8v34M35 8v34" />
      <path className={styles.holes} d="M7 14h6m-6 8h6m-6 8h6m-6 8h6m22-24h6m-6 8h6m-6 8h6m-6 8h6" />
      <rect className={styles.screen} x="15" y="11" width="18" height="28" rx="1" />
      <path className={styles.road} d="M19 38c13-10-6-11 9-25" />
      <path className={styles.clap} d="M21 5h11v7H21z" />
    </svg>
  );
}

/**
 * @param {{ layout?: 'full'|'mark'|'full-inverse'|'mark-inverse', size?: 'regular'|'small', wordmark?: string,
 *           label?: string, href?: string, className?: string }} props
 * wordmark: the brand text (from the dictionary). label: accessible name when only the mark shows, or of the link.
 */
export default function Logo({ layout = 'full', size = 'regular', wordmark, label, href, className }) {
  const inverse = layout.endsWith('inverse');
  const full = layout.startsWith('full');
  const content = (
    <>
      <Mark />
      {full && wordmark ? <span className={styles.wordmark}>{wordmark}</span> : null}
    </>
  );
  const props = {
    className: cx(styles.logo, styles[size], inverse && styles.inverse, className),
    // A link with an explicit label is named by it, wordmark or not (the header logo: "CINEMATCH — home")
    ...(href && label ? { 'aria-label': label }
      : !full || !wordmark ? { 'aria-label': label || wordmark, role: href ? undefined : 'img' } : {})
  };
  return href ? <a href={href} {...props}>{content}</a> : <span {...props}>{content}</span>;
}
