'use client';
// Header frame — Figma "CINEMATCH / Light v4 / Header" (19:2082), Responsive Header (21:16976), mobile menus
// (110:24790). Layout only: brand, navigation, tools (language) and actions arrive as props from
// app/components/site-header.js, which keeps the role checks, the session and the sign-out.
//   < 768 px     brand · tools · menu button; navigation and actions fold into a panel under the bar
//   768–1279 px  brand · tools · actions on the first row, navigation on the second
//   >= 1280 px   one row: brand · navigation · tools · actions
//   The links never run onto a second row (specs/010-m10-backoffice, Nguyễn Trần Nam 22/12/2026): from 1280 px
//   a role whose links do not fit the one row gets the 768 px layout (data-layout="stacked"), and from 768 px a
//   role whose links do not fit their own row either gets the folded menu (data-layout="folded").
// Menu: Enter or Space on the button opens and closes it, Esc closes it and returns focus to the button,
// choosing a link closes it, and so does a change of page (closeKey) or a window wide enough for the links.
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import styles from './header.module.css';
import { cx } from './cx.js';
import Icon from './icons.js';

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

// The first layout in which the links take one row. Each is tried on the bar and the attribute is put back
// before the browser paints, so nothing flickers; React then sets the chosen one.
function fittingLayout(bar) {
  const before = bar.dataset.layout;
  const oneRow = (layout) => {
    bar.dataset.layout = layout;
    const items = [...bar.getElementsByTagName('li')]; // only the links are list items in the bar
    return items.length < 2 || items[items.length - 1].getBoundingClientRect().top - items[0].getBoundingClientRect().top <= 1;
  };
  const layout = ['row', 'stacked'].find(oneRow) ?? 'folded';
  bar.dataset.layout = before;
  return layout;
}

/**
 * @param {{ brand: React.ReactNode, nav: React.ReactNode, tools?: React.ReactNode, actions?: React.ReactNode,
 *           menuOpenLabel: string, menuCloseLabel: string, closeKey?: string, className?: string }} props
 */
export default function Header({ brand, nav, tools, actions, menuOpenLabel, menuCloseLabel, closeKey, className }) {
  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(false);
  const [layout, setLayout] = useState('row');
  const barRef = useRef(null);
  const toggleRef = useRef(null);
  const panelId = `menu-${useId().replace(/:/g, '')}`;
  const folded = !wide || layout === 'folded';

  useEffect(() => { setOpen(false); }, [closeKey]);

  // Measure again after each render (a new role or language changes the links) and when the width changes
  const measure = () => {
    const bar = barRef.current;
    if (!bar) return;
    const isWide = window.matchMedia('(min-width: 768px)').matches;
    setWide(isWide);
    setLayout(isWide ? fittingLayout(bar) : 'row');
  };
  useBrowserLayoutEffect(measure);
  useEffect(() => {
    const bar = barRef.current;
    if (!bar || typeof ResizeObserver === 'undefined') return undefined;
    let width = bar.clientWidth;
    const observer = new ResizeObserver(() => {
      if (bar.clientWidth === width) return; // folding changes the height only
      width = bar.clientWidth;
      measure();
    });
    observer.observe(bar);
    // The bar stops growing at the content width, so the 768 and 1280 px layouts are also watched directly
    const layouts = ['(min-width: 768px)', '(min-width: 1280px)'].map((query) => window.matchMedia(query));
    layouts.forEach((media) => media.addEventListener('change', measure));
    document.fonts?.ready.then(measure);
    return () => {
      observer.disconnect();
      layouts.forEach((media) => media.removeEventListener('change', measure));
    };
  }, []);

  useEffect(() => { if (!folded) setOpen(false); }, [folded]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (String(event.key).toLowerCase() !== 'escape') return; // key name, not interface text
      setOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  function onPanelClick(event) {
    if (event.target.closest('a')) setOpen(false);
  }

  return (
    <header className={cx(styles.header, className)}>
      <div ref={barRef} className={styles.bar} data-frame="header" data-layout={layout}>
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
