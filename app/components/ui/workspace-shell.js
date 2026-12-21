// Workspace layout (Figma Workspace Header 85:24891, AdminShell 85:24892): navigation column + content at desktop,
// navigation above the content below 1280 px.
import styles from './workspace-shell.module.css';
import { cx } from './cx.js';

/** @param {{ nav: React.ReactNode, header?: React.ReactNode, children: React.ReactNode, className?: string }} props */
export default function WorkspaceShell({ nav, header, children, className }) {
  return (
    <div className={cx(styles.shell, className)}>
      {header ? <div className={styles.header}>{header}</div> : null}
      <aside className={styles.nav}>{nav}</aside>
      <div className={styles.content}>{children}</div>
    </div>
  );
}
