// Chip — a suggestion to pick or a chosen filter to remove (SC-03, SC-14, SC-19). Not a Figma library set.
// onClick makes a toggle button (aria-pressed); onRemove adds a remove button named by removeLabel.
import styles from './chip.module.css';
import { cx } from './cx.js';
import Icon from './icons.js';

/**
 * @param {{ label: string, selected?: boolean, onClick?: Function, onRemove?: Function, removeLabel?: string,
 *           href?: string, disabled?: boolean, className?: string }} props
 */
export default function Chip({ label, selected = false, onClick, onRemove, removeLabel, href, disabled = false, className }) {
  const classes = cx(styles.chip, selected && styles.selected, disabled && styles.disabled, className);
  if (onRemove) {
    return (
      <span className={classes}>
        <span>{label}</span>
        <button type="button" className={styles.remove} onClick={onRemove} disabled={disabled} aria-label={removeLabel}>
          <Icon name="close" size="small" />
        </button>
      </span>
    );
  }
  if (href) return <a href={href} className={classes} aria-current={selected ? 'true' : undefined}>{label}</a>;
  if (onClick) {
    return (
      <button type="button" className={classes} aria-pressed={selected} onClick={onClick} disabled={disabled}>
        {selected ? <Icon name="check" size="small" /> : null}
        {label}
      </button>
    );
  }
  return <span className={classes}>{label}</span>;
}
