'use client';
// Multi-line text field (SC-03 synopsis, SC-15 scene, SC-28, SC-33), same parts as TextField.
import { useId } from 'react';
import styles from './field.module.css';
import { cx } from './cx.js';
import { FieldLabel, FieldMessages, describedBy } from './field-parts.js';

/** @param {{ label: string, name?: string, id?: string, rows?: number, hint?: string, error?: string, counter?: string, required?: boolean, requiredLabel?: string, className?: string }} props */
export default function TextArea({ label, name, id, rows = 5, hint, error, counter, required = false, requiredLabel, className, ...rest }) {
  const autoId = useId();
  const fieldId = id || `area-${autoId}`;
  return (
    <div className={cx(styles.field, className)}>
      <FieldLabel htmlFor={fieldId} label={label} required={required} requiredLabel={requiredLabel} />
      <textarea
        id={fieldId}
        name={name}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, { hint, error, counter })}
        className={styles.control}
        {...rest}
      />
      <FieldMessages id={fieldId} hint={hint} error={error} counter={counter} />
    </div>
  );
}
