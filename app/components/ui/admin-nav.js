// Back-office navigation (Figma AdminNav 85:24894). Items by role come from the page (X-06 of integration-plan.md);
// a column at desktop, a scrolling row below.
import styles from './section-nav.module.css';
import { cx } from './cx.js';

/** @param {{ items: {href: string, label: string}[], current?: string, label: string, className?: string }} props */
export default function AdminNav({ items, current, label, className }) {
  return (
    <nav aria-label={label} className={cx(styles.nav, styles.vertical, className)}>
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
