// Error state with a retry (SC-09 Retry, SC-14 Error, SC-16 Error, SC-06 Retry). retry: onRetry (button) or retryHref.
import styles from './states.module.css';
import { cx } from './cx.js';
import Button from './button.js';

/** @param {{ title: string, text?: string, onRetry?: Function, retryHref?: string, retryLabel?: string, className?: string }} props */
export default function ErrorState({ title, text, onRetry, retryHref, retryLabel, className }) {
  return (
    <div role="alert" className={cx(styles.state, styles.error, className)}>
      <p className={styles.title}>{title}</p>
      {text ? <p className={styles.text}>{text}</p> : null}
      {retryLabel && (onRetry || retryHref) ? (
        <div className={styles.action}>
          <Button variant="outline" size="small" onClick={onRetry} href={retryHref}>{retryLabel}</Button>
        </div>
      ) : null}
    </div>
  );
}
