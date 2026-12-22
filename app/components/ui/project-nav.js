// Project navigation (Figma ProjectNav 85:24893; code app/projects/[id]/project-nav.js). The page passes the
// items with their existing hrefs (L2); which items exist is X-05 of integration-plan.md. `vertical`: a column at
// desktop inside WorkspaceShell (the project sidebar), the scrolling row below 1280 px.
import styles from './section-nav.module.css';
import { cx } from './cx.js';

/** @param {{ items: {href: string, label: string}[], current?: string, label: string, vertical?: boolean, className?: string }} props */
export default function ProjectNav({ items, current, label, vertical = false, className }) {
  return (
    <nav aria-label={label} className={cx(styles.nav, vertical && styles.vertical, className)}>
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.href}>
            <a href={item.href} className={styles.link} aria-current={item.href === current ? 'page' : undefined}>{item.label}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
