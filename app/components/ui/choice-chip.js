'use client';
// Choice chip — one answer shown as a box (SC-02 segment questions, SC-03 language and quick questions).
// A native radio or checkbox covers the box, invisible but focusable, so arrow keys, Space and screen readers work
// as usual; the focus ring and the selected state show on the box (selected: sage, teal border, check icon).
import styles from './choice-chip.module.css';
import { cx } from './cx.js';
import Icon from './icons.js';

/**
 * @param {{ type?: 'radio'|'checkbox', name?: string, value?: string, checked: boolean, onChange: Function,
 *           label: React.ReactNode, disabled?: boolean, className?: string }} props
 */
export default function ChoiceChip({ type = 'radio', name, value, checked, onChange, label, disabled = false, className }) {
  return (
    <label className={cx(styles.chip, checked && styles.on, disabled && styles.disabled, className)}>
      <input type={type} name={name} value={value} checked={checked} onChange={onChange} disabled={disabled} className={styles.input} />
      {checked ? <Icon name="check" size="small" /> : null}
      <span>{label}</span>
    </label>
  );
}
