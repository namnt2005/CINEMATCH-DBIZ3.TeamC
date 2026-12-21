'use client';
// Header frame — Figma "CINEMATCH / Light v4 / Header" (19:2082), Responsive Header (21:16976), mobile menus
// (110:24790). Layout only: brand, navigation, tools (language) and actions arrive as props from
// app/components/site-header.js, which keeps the role checks, the session and the sign-out.
//   < 768 px     brand · tools · menu button; navigation and actions fold into a panel under the bar
//   768–1279 px  brand · tools · actions on the first row, navigation on the second
//   >= 1280 px   one row: brand · navigation · tools · actions
// Menu: Enter or Space on the button opens and closes it, Esc closes it and returns focus to the button,
// choosing a link closes it, and so does a change of page (closeKey) or widening the window to 768 px.
import { useEffect, useId, useRef, useState } from 'react';
import styles from './header.module.css';
import { cx } from './cx.js';
import Icon from './icons.js';

/**
 * @param {{ brand: React.ReactNode, nav: React.ReactNode, tools?: React.ReactNode, actions?: React.ReactNode,
 *           menuOpenLabel: string, menuCloseLabel: string, closeKey?: string, className?: string }} props
 */
export default function Header({ brand, nav, tools, actions, menuOpenLabel, menuCloseLabel, closeKey, className }) {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef(null);
  const panelId = `menu-${useId().replace(/:/g, '')}`;

  useEffect(() => { setOpen(false); }, [closeKey]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (String(event.key).toLowerCase() !== 'escape') return; // key name, not interface text
      setOpen(false);
      toggleRef.current?.focus();
    };
    const wide = window.matchMedia('(min-width: 768px)');
    const onWide = (event) => { if (event.matches) setOpen(false); };
    document.addEventListener('keydown', onKey);
    wide.addEventListener('change', onWide);
    return () => {
      document.removeEventListener('keydown', onKey);
      wide.removeEventListener('change', onWide);
    };
  }, [open]);

  function onPanelClick(event) {
    if (event.target.closest('a')) setOpen(false);
  }

  return (
    <header className={cx(styles.header, className)}>
      <div className={styles.bar} data-frame="header">
        <div className={styles.brand}>{brand}</div>
        {tools ? <div className={styles.tools}>{tools}</div> : null}
        <button
          ref={toggleRef}
          type="button"
          className={styles.toggle}
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={open ? menuCloseLabel : menuOpenLabel}
          onClick={() => setOpen((value) => !value)}
        >
          <Icon name={open ? 'close' : 'menu'} />
        </button>
        <div id={panelId} className={styles.panel} data-open={open} onClick={onPanelClick}>
          <div className={styles.nav}>{nav}</div>
          {actions ? <div className={styles.actions}>{actions}</div> : null}
        </div>
      </div>
    </header>
  );
}

/**
 * Navigation list of the header. The current page is the longest href that starts the path (aria-current).
 * @param {{ label: string, items: {href: string, label: string}[], pathname: string }} props
 */
export function HeaderNav({ label, items, pathname }) {
  const current = items
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <nav aria-label={label}>
      <ul className={styles.navList}>
        {items.map((item) => (
          <li key={item.href}>
            <a href={item.href} className={styles.navLink} aria-current={item.href === current ? 'page' : undefined}>{item.label}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
