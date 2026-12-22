// Panel — paper box, 1 px border, radius 8; a large panel (padding="large") has radius 16 (X-18).
// Frame 54:2492, "Panel paper + border 1 px"; 20 px padding at desktop.
import styles from './panel.module.css';
import { cx } from './cx.js';

/** @param {{ as?: string, tone?: 'default'|'sage'|'sand', padding?: 'regular'|'large'|'none', elevated?: boolean, className?: string, children: React.ReactNode }} props */
export default function Panel({ as: Tag = 'section', tone = 'default', padding = 'regular', elevated = false, className, children, ...rest }) {
  return (
    <Tag className={cx(styles.panel, styles[tone], styles[`pad-${padding}`], elevated && styles.elevated, className)} {...rest}>
      {children}
    </Tag>
  );
}
