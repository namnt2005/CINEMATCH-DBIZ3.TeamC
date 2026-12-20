'use client';
// Tabs (SC-10 stages, SC-09 all / unread, SC-36). With href on the items they are links that keep the URL
// (aria-current); otherwise a tablist: arrow keys, Home and End move between tabs; the page renders TabPanel.
import { useRef } from 'react';
import styles from './tabs.module.css';
import { cx } from './cx.js';

/**
 * @param {{ items: {id: string, label: string, count?: number, href?: string}[], value: string,
 *           onChange?: (id: string) => void, label: string, idPrefix?: string, className?: string }} props
 */
export default function Tabs({ items, value, onChange, label, idPrefix = 'tabs', className }) {
  const refs = useRef([]);
  const asLinks = items.every((i) => i.href);
  if (asLinks) {
    return (
      <nav aria-label={label} className={cx(styles.tabs, className)}>
        <ul className={styles.list}>
          {items.map((item) => (
            <li key={item.id}>
              <a href={item.href} className={styles.tab} aria-current={item.id === value ? 'page' : undefined}>
                {item.label}{typeof item.count === 'number' ? <span className={styles.count}>{item.count}</span> : null}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    );
  }
  function onKeyDown(event, index) {
    const last = items.length - 1;
    const next = { ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index === 0 ? last : index - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    refs.current[next]?.focus();
    onChange?.(items[next].id);
  }
  return (
    <div role="tablist" aria-label={label} className={cx(styles.tabs, styles.list, className)}>
      {items.map((item, index) => {
        const selected = item.id === value;
        return (
          <button
            key={item.id}
            ref={(el) => { refs.current[index] = el; }}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${item.id}`}
            aria-selected={selected}
            aria-controls={`${idPrefix}-panel-${item.id}`}
            tabIndex={selected ? 0 : -1}
            className={styles.tab}
            onClick={() => onChange?.(item.id)}
            onKeyDown={(e) => onKeyDown(e, index)}
          >
            {item.label}{typeof item.count === 'number' ? <span className={styles.count}>{item.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

/** The panel of one tab; hidden when its tab is not selected. */
export function TabPanel({ id, value, idPrefix = 'tabs', children }) {
  return (
    <div role="tabpanel" id={`${idPrefix}-panel-${id}`} aria-labelledby={`${idPrefix}-tab-${id}`} hidden={id !== value} tabIndex={0}>
      {children}
    </div>
  );
}
