'use client';
// Search Field — Figma "CINEMATCH / Light v4 / Search Field" (19:2073): 640 × 48, padding 0/16, gap 12.
// State Default / Focus / Filled / Disabled: focus is CSS, filled follows the value, disabled is a prop.
import { useId } from 'react';
import styles from './search-field.module.css';
import { cx } from './cx.js';
import Icon from './icons.js';

/**
 * @param {{ label: string, name?: string, value?: string, defaultValue?: string, onChange?: Function,
 *           placeholder?: string, disabled?: boolean, error?: string, id?: string, className?: string }} props
 * label is read by screen readers and hidden on screen (the search icon is the visible cue).
 */
export default function SearchField({ label, name, value, defaultValue, onChange, placeholder, disabled = false, error, id, className, ...rest }) {
  const autoId = useId();
  const inputId = id || `search-${autoId}`;
  const errorId = error ? `${inputId}-error` : undefined;
  return (
    <div className={cx(styles.wrap, className)}>
      <label htmlFor={inputId} className="visually-hidden">{label}</label>
      <div className={cx(styles.field, error && styles.invalid, disabled && styles.disabled)}>
        <Icon name="search" />
        <input
          id={inputId}
          type="search"
          name={name}
          value={value}
          defaultValue={defaultValue}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          className={styles.input}
          {...rest}
        />
      </div>
      {error ? <p id={errorId} className={styles.error}>{error}</p> : null}
    </div>
  );
}
