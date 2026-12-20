// Empty state (SC-09 All empty / Unread empty, SC-14 Empty, SC-48 No findings).
import styles from './states.module.css';
import { cx } from './cx.js';
import Icon from './icons.js';

/** @param {{ title: string, text?: string, action?: React.ReactNode, icon?: string, className?: string }} props */
export default function EmptyState({ title, text, action, icon = 'film', className }) {
  return (
    <div className={cx(styles.state, className)}>
      <Icon name={icon} />
      <p className={styles.title}>{title}</p>
      {text ? <p className={styles.text}>{text}</p> : null}
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  );
}
