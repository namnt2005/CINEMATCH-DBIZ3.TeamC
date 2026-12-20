// Breadcrumb (SC-16, frame 54:2464; SC-31). The last item is the current page and is not a link.
import styles from './breadcrumb.module.css';
import { cx } from './cx.js';
import Icon from './icons.js';

/** @param {{ items: {label: string, href?: string}[], label: string, className?: string }} props */
export default function Breadcrumb({ items, label, className }) {
  return (
    <nav aria-label={label} className={cx(styles.breadcrumb, className)}>
      <ol className={styles.list}>
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${item.label}-${i}`} className={styles.item}>
              {i > 0 ? <Icon name="chevron" direction="right" size="small" className={styles.sep} /> : null}
              {last || !item.href
                ? <span aria-current={last ? 'page' : undefined} className={styles.current}>{item.label}</span>
                : <a href={item.href} className={styles.link}>{item.label}</a>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
