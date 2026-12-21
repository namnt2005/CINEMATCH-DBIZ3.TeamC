// Icon (file icons.js: Next.js reserves icon.js in app/ for the favicon route) — Figma "CINEMATCH / Light v4 / Icon" (19:2070): 24 × 24, stroke 1.6 in the text colour (navy by default).
// photo … film come from the library; menu and close are drawn from the mobile header frame (SC-01 390).
import styles from './icons.module.css';
import { cx } from './cx.js';

const PATHS = {
  photo: (<><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="M21 16l-5-5-9 8" /></>),
  search: (<><circle cx="11" cy="11" r="6" /><path d="M15.5 15.5L20 20" /></>),
  chevron: (<path d="M6 9l6 6 6-6" />),
  arrow: (<><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></>),
  lock: (<><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>),
  map: (<><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" /><path d="M9 4v14M15 6v14" /></>),
  check: (<path d="M5 12.5l4.5 4.5L19 7.5" />),
  film: (<><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4" /></>),
  menu: (<path d="M4 7h16M4 12h16M4 17h16" />),
  close: (<path d="M6 6l12 12M18 6L6 18" />)
};

export const ICON_NAMES = Object.keys(PATHS);

// Chevron is drawn pointing down, arrow pointing right; direction turns them
const TURN = {
  chevron: { down: 0, left: 90, up: 180, right: -90 },
  arrow: { right: 0, down: 90, left: 180, up: -90 }
};

/**
 * @param {{ name: keyof PATHS, label?: string, direction?: 'down'|'up'|'left'|'right', size?: 'regular'|'small', className?: string }} props
 * With a label the icon is announced (role="img"); without one it is decoration and hidden from screen readers.
 */
export default function Icon({ name, label, direction, size = 'regular', className }) {
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true, focusable: 'false' };
  const turn = direction ? TURN[name]?.[direction] : 0;
  return (
    <svg viewBox="0 0 24 24" className={cx(styles.icon, styles[size], className)} style={turn ? { transform: `rotate(${turn}deg)` } : undefined} {...a11y}>
      {PATHS[name] || null}
    </svg>
  );
}
