'use client';
// Select field of a form (SC-02, SC-10). For a compact filter above a list, use FilterDropdown.
import { useId } from 'react';
import styles from './field.module.css';
import { cx } from './cx.js';
import Icon from './icons.js';
import { FieldLabel, FieldMessages, describedBy } from './field-parts.js';

/**
 * @param {{ label: string, name?: string, id?: string, options: {value: string, label: string, disabled?: boolean}[],
 *           placeholder?: string, hint?: string, error?: string, required?: boolean, requiredLabel?: string, className?: string }} props
 * placeholder: the first, empty choice (for example "Chọn …").
 */
export default function Select({ label, name, id, options, placeholder, hint, error, required = false, requiredLabel, className, ...rest }) {
  const autoId = useId();
  const fieldId = id || `select-${autoId}`;
  return (
    <div className={cx(styles.field, className)}>
      <FieldLabel htmlFor={fieldId} label={label} required={required} requiredLabel={requiredLabel} />
      <div className={styles.selectWrap}>
        <select
          id={fieldId}
          name={name}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fieldId, { hint, error })}
          className={styles.control}
          {...rest}
        >
          {placeholder ? <option value="">{placeholder}</option> : null}
          {options.map((o) => <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>)}
        </select>
        <Icon name="chevron" className={styles.selectIcon} />
      </div>
      <FieldMessages id={fieldId} hint={hint} error={error} />
    </div>
  );
}
