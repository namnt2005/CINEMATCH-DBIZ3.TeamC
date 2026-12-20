// Notice — message inside the page (SC-08 Saved / Save failed, SC-12 Readiness unavailable, SC-48 Check unavailable).
// danger is announced at once (role="alert"); the other tones politely (role="status"), unless role is given.
import styles from './notice.module.css';
import { cx } from './cx.js';

/** @param {{ tone?: 'info'|'success'|'warning'|'danger', title?: string, children?: React.ReactNode, action?: React.ReactNode, role?: 'status'|'alert'|'none', className?: string }} props */
export default function Notice({ tone = 'info', title, children, action, role, className }) {
  const ariaRole = role === 'none' ? undefined : role || (tone === 'danger' ? 'alert' : 'status');
  return (
    <div role={ariaRole} className={cx(styles.notice, styles[tone], className)}>
      <div className={styles.text}>
        {title ? <p className={styles.title}>{title}</p> : null}
        {children ? <div className={styles.body}>{children}</div> : null}
      </div>
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  );
}
