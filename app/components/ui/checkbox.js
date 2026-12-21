'use client';
// Checkbox with label, hint and error (SC-04 accept the terms, SC-28 accept the paid service).
import { useId } from 'react';
import styles from './field.module.css';
import { cx } from './cx.js';
import { FieldMessages, describedBy } from './field-parts.js';

/** @param {{ label: React.ReactNode, name?: string, id?: string, hint?: string, error?: string, disabled?: boolean, className?: string }} props */
export default function Checkbox({ label, name, id, hint, error, disabled = false, className, ...rest }) {
  const autoId = useId();
  const fieldId = id || `check-${autoId}`;
  return (
    <div className={cx(styles.field, className)}>
      <label htmlFor={fieldId} className={cx(styles.choice, disabled && styles.choiceDisabled)}>
        <input
          id={fieldId}
          type="checkbox"
          name={name}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fieldId, { hint, error })}
          {...rest}
        />
        <span>{label}</span>
      </label>
      <FieldMessages id={fieldId} hint={hint} error={error} />
    </div>
  );
}
