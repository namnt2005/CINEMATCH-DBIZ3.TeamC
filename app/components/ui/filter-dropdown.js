'use client';
// Filter Dropdown — Figma "CINEMATCH / Light v4 / Filter Dropdown" (19:2074): 280 × 48, label sans/bold/14.
// A native <select>, so the keyboard, screen readers and phones work without extra code. The open list of the
// Figma frame (184 px) is drawn by the browser (CẦN XÁC NHẬN, integration-plan.md §2.1).
import { useId } from 'react';
import styles from './filter-dropdown.module.css';
import { cx } from './cx.js';
import Icon from './icons.js';

/**
 * @param {{ label: string, options: {value: string, label: string}[], value?: string, defaultValue?: string,
 *           onChange?: Function, name?: string, disabled?: boolean, error?: string, id?: string, className?: string }} props
 */
export default function FilterDropdown({ label, options, value, defaultValue, onChange, name, disabled = false, error, id, className, ...rest }) {
  const autoId = useId();
  const selectId = id || `filter-${autoId}`;
  const errorId = error ? `${selectId}-error` : undefined;
  return (
    <div className={cx(styles.wrap, className)}>
      <label htmlFor={selectId} className={styles.label}>{label}</label>
      <div className={cx(styles.control, error && styles.invalid, disabled && styles.disabled)}>
        <select
          id={selectId}
          name={name}
          value={value}
          defaultValue={defaultValue}
          onChange={onChange}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          className={styles.select}
          {...rest}
        >
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <Icon name="chevron" className={styles.chevron} />
      </div>
      {error ? <p id={errorId} className={styles.error}>{error}</p> : null}
    </div>
  );
}
