// Button — Figma "CINEMATCH / Light v4 / Button" (19:2072). Variant = Primary (gold) | Secondary (sage) | Outline (paper);
// "text" is the plain link-style action of the header frame (Log in). Size = Regular | Small (both 48 high);
// compact (36 high) is only for a button inside a table row (X-15, 22/12/2026).
// Hover and Focus are CSS states (:hover, :focus-visible), not props. With href it renders a link.
import styles from './button.module.css';
import { cx } from './cx.js';
import Icon from './icons.js';

/**
 * @param {{ variant?: 'primary'|'secondary'|'outline'|'text', size?: 'regular'|'small'|'compact', disabled?: boolean,
 *           icon?: string, iconPosition?: 'start'|'end', href?: string, type?: 'button'|'submit'|'reset',
 *           fullWidth?: boolean, busy?: boolean, className?: string, children: React.ReactNode }} props
 */
export default function Button({
  variant = 'primary', size = 'regular', disabled = false, icon, iconPosition = 'end', href, type = 'button',
  fullWidth = false, busy = false, className, children, ...rest
}) {
  const classes = cx(styles.button, styles[variant], styles[size], fullWidth && styles.full, className);
  const body = (
    <>
      {icon && iconPosition === 'start' ? <Icon name={icon} /> : null}
      <span className={styles.label}>{children}</span>
      {icon && iconPosition === 'end' ? <Icon name={icon} /> : null}
    </>
  );
  if (href) {
    // A disabled link is not a link: it is announced as disabled text and cannot be focused
    if (disabled) return <span className={classes} aria-disabled="true" {...rest}>{body}</span>;
    return <a href={href} className={classes} {...rest}>{body}</a>;
  }
  return (
    <button type={type} className={classes} disabled={disabled || busy} aria-busy={busy || undefined} {...rest}>
      {body}
    </button>
  );
}
