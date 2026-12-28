// Chip — a suggestion to pick or a chosen filter to remove (SC-03, SC-14, SC-19). Not a Figma library set.
// onClick makes a toggle button (aria-pressed); onRemove adds a remove button named by removeLabel.
// onRemove with onEdit (SC-15 interaction 3): the label itself is a button that opens a choice, named by editLabel.
import styles from './chip.module.css';
import { cx } from './cx.js';
import Icon from './icons.js';

/**
 * @param {{ label: string, selected?: boolean, onClick?: Function, onRemove?: Function, removeLabel?: string,
 *           onEdit?: Function, editLabel?: string, href?: string, disabled?: boolean, className?: string }} props
 */
export default function Chip({ label, selected = false, onClick, onRemove, removeLabel, onEdit, editLabel, href, disabled = false, className }) {
  const classes = cx(styles.chip, selected && styles.selected, disabled && styles.disabled, className);
  if (onRemove) {
    return (
      <span className={classes}>
        {onEdit ? (
          <button type="button" className={styles.edit} onClick={onEdit} disabled={disabled} aria-haspopup="dialog" aria-label={editLabel}>
            {label}
          </button>
        ) : <span>{label}</span>}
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
