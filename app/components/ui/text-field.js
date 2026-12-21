'use client';
// Text field with label, hint, error and counter (SC-04 validation, SC-05 e-mail format, SC-07 password length).
// name is the form field name of the page and is passed through unchanged (L2).
import { useId } from 'react';
import styles from './field.module.css';
import { cx } from './cx.js';
import { FieldLabel, FieldMessages, describedBy } from './field-parts.js';

/**
 * @param {{ label: string, name?: string, id?: string, type?: string, value?: string, defaultValue?: string,
 *           onChange?: Function, hint?: string, error?: string, counter?: string, required?: boolean,
 *           requiredLabel?: string, disabled?: boolean, className?: string }} props
 */
export default function TextField({ label, name, id, type = 'text', hint, error, counter, required = false, requiredLabel, className, ...rest }) {
  const autoId = useId();
  const fieldId = id || `field-${autoId}`;
  return (
    <div className={cx(styles.field, className)}>
      <FieldLabel htmlFor={fieldId} label={label} required={required} requiredLabel={requiredLabel} />
      <input
        id={fieldId}
        name={name}
        type={type}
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
